import * as oc from 'openid-client';

export interface ProviderConfig { issuer: string; clientId: string; clientSecret: string; scope: string; callbackUrl: string; insecure?: boolean }
export interface OAuthConfig { providers: Record<string, ProviderConfig>; appRedirect: string }
export class OAuthError extends Error { constructor(public code: string, msg?: string) { super(msg ?? code); } }
export class ReauthRequired extends OAuthError { constructor(provider: string) { super('reauth_required', `${provider}: user must reconnect`); } }

// PoC storage is in memory. Target: one row per (user_id, provider) in `oauth_connections`
// (access_token, refresh_token [encrypted: SEC-CRYPTO], expires_at, scope, status, last_error, updated_at).
export interface Connection {
  userId: number; provider: string; accessToken: string; refreshToken?: string;
  expiresAt: number; scope: string; status: 'active' | 'needs_reconnect'; lastError?: string;
}
const SKEW_MS = 30_000;       // refresh slightly early
const PENDING_TTL_MS = 10 * 60_000;

export class OAuthService {
  now = () => Date.now();     // injectable clock (tests)
  singleFlight = true;        // false only to demonstrate the race
  private discovered = new Map<string, Promise<oc.Configuration>>();
  private pending = new Map<string, { verifier: string; userId: number; provider: string; at: number }>();
  private conns = new Map<string, Connection>();
  private inflight = new Map<string, Promise<Connection>>();

  constructor(private cfg: OAuthConfig) {}

  private async config(provider: string) {
    const p = this.cfg.providers[provider];
    if (!p) throw new OAuthError('unknown_provider', provider);
    if (!this.discovered.has(provider)) {
      const d = oc.discovery(new URL(p.issuer), p.clientId, p.clientSecret, undefined, p.insecure ? { execute: [oc.allowInsecureRequests] } : undefined);
      d.catch(() => this.discovered.delete(provider)); // do not cache a failed discovery
      this.discovered.set(provider, d);
    }
    return this.discovered.get(provider);
  }

  /** Step 1: build the provider URL (PKCE S256 + random single-use state). */
  async startAuthorization(userId: number, provider: string): Promise<string> {
    const config = await this.config(provider);
    const verifier = oc.randomPKCECodeVerifier();
    const state = oc.randomState();
    this.pending.set(state, { verifier, userId, provider, at: this.now() });
    return oc.buildAuthorizationUrl(config, {
      redirect_uri: this.cfg.providers[provider].callbackUrl,
      scope: this.cfg.providers[provider].scope,
      code_challenge: await oc.calculatePKCECodeChallenge(verifier),
      code_challenge_method: 'S256',
      state,
      access_type: 'offline', prompt: 'consent', // Google only returns a refresh token with both
    }).href;
  }

  /** Step 2: the provider redirected back with ?code&state. `rawQuery` is the query string only. */
  async handleCallback(provider: string, rawQuery: string): Promise<Connection> {
    const config = await this.config(provider);
    const redirect = new URL(this.cfg.providers[provider].callbackUrl); // never trust the Host header
    redirect.search = rawQuery;
    const state = redirect.searchParams.get('state');
    const entry = state ? this.pending.get(state) : undefined;
    if (state) this.pending.delete(state); // single use: a replayed callback fails
    if (!entry || entry.provider !== provider || this.now() - entry.at > PENDING_TTL_MS) throw new OAuthError('invalid_state');
    let tokens: oc.TokenEndpointResponse;
    try {
      tokens = await oc.authorizationCodeGrant(config, redirect, { pkceCodeVerifier: entry.verifier, expectedState: state });
    } catch (e: any) {
      throw new OAuthError(e instanceof oc.AuthorizationResponseError ? e.error : 'exchange_failed', e.message);
    }
    const conn: Connection = {
      userId: entry.userId, provider, accessToken: tokens.access_token, refreshToken: tokens.refresh_token,
      expiresAt: this.now() + (tokens.expires_in ?? 3600) * 1000, scope: tokens.scope ?? '', status: 'active',
    };
    this.conns.set(`${entry.userId}:${provider}`, conn);
    return conn;
  }

  /** What hooks/workers call, with no browser involved. */
  async getAccessToken(userId: number, provider: string): Promise<string> {
    const key = `${userId}:${provider}`;
    const conn = this.conns.get(key);
    if (!conn) throw new OAuthError('not_connected');
    if (conn.status === 'needs_reconnect') throw new ReauthRequired(provider); // fail fast: no provider call, no retry loop
    if (conn.expiresAt - SKEW_MS > this.now()) return conn.accessToken;
    if (!this.singleFlight) return (await this.refresh(conn)).accessToken;
    let p = this.inflight.get(key);          // single-flight: concurrent callers share ONE refresh
    if (!p) { p = this.refresh(conn).finally(() => this.inflight.delete(key)); this.inflight.set(key, p); }
    return (await p).accessToken;
  }

  private async refresh(conn: Connection): Promise<Connection> {
    if (!conn.refreshToken) return this.fail(conn, 'no_refresh_token');
    const config = await this.config(conn.provider);
    try {
      const t = await oc.refreshTokenGrant(config, conn.refreshToken);
      conn.accessToken = t.access_token;
      conn.refreshToken = t.refresh_token ?? conn.refreshToken; // rotated -> replace; not returned -> keep the old one
      conn.expiresAt = this.now() + (t.expires_in ?? 3600) * 1000;
      return conn;
    } catch (e: any) {
      if (e instanceof oc.ResponseBodyError && e.error === 'invalid_grant') return this.fail(conn, 'invalid_grant'); // revoked/expired: permanent
      throw e; // network / 5xx: transient, keep the connection active, caller may retry
    }
  }
  private fail(conn: Connection, reason: string): never {
    conn.status = 'needs_reconnect'; conn.lastError = reason;
    throw new ReauthRequired(conn.provider);
  }

  appRedirect(params: Record<string, string>) { return `${this.cfg.appRedirect}?${new URLSearchParams(params)}`; }
  list(userId: number) { // never expose tokens
    return [...this.conns.values()].filter((c) => c.userId === userId).map((c) => ({
      provider: c.provider, status: c.status, expiresAt: c.expiresAt, hasRefreshToken: !!c.refreshToken, scope: c.scope, lastError: c.lastError,
    }));
  }
  _conn(userId: number, provider: string) { return this.conns.get(`${userId}:${provider}`); } // tests only
}
