import { Inject, Injectable, Logger, NotFoundException, ServiceUnavailableException } from "@nestjs/common";
import { and, eq, lt } from "drizzle-orm";
import * as client from "openid-client";
import { env } from "../config/env.js";
import { DRIZZLE } from "../db/db.module.js";
import type { Database } from "../db/db.module.js";
import { connections, connectionStates } from "../db/schema.js";
import { ConnectionHasNoTokenError, ConnectionNotFoundError, MissingScopesError, ProviderDisabledError, ReconnectRequiredError } from "./oauth.errors.js";
import { mergeScopes, missingScopes } from "./scopes.js";
import { OAuthProviderRegistry } from "./oauth-provider.registry.js";
import { TokenCipher } from "./token-cipher.js";
import type { OAuthProvider } from "./providers/oauth-provider.js";

type TokenResponse = Awaited<ReturnType<typeof client.authorizationCodeGrant>>;

const tokenLogger = new Logger("OAuthTokenEndpoint");

const STATE_LIFETIME_MS = 10 * 60 * 1000;
//refresh a bit before the real expiry so a token isn't handed out just before it dies
const EXPIRY_MARGIN_MS = 60 * 1000;

//provider errors meaning it will never accept this refresh token again (revoked, expired...). invalid_grant is the standard one,
//github answers bad_refresh_token.
const PERMANENT_REFRESH_ERRORS = new Set([
  "invalid_grant",
  "bad_refresh_token"
]);

export type CallbackResult =
  { status: "ok" } | { status: "error"; reason: string };

//everything about connecting a user to a third party service with OAuth 2.0 / OpenID Connect and keeping that connection usable.
//
//connect flow (authorization code + PKCE):
//  1. startConnection()    the logged in user asks to connect -> we store a one-time state + PKCE secret, return the provider's url
//  2. (the user accepts on the provider's website)
//  3. completeConnection() the provider sends the browser back with ?code&state -> we find who it was from the state,
//                          swap the code for tokens, and store them encrypted
//
//for workflows (no HTTP request, user may be offline): getAccessToken(userId, provider) always returns a usable token.
@Injectable()
export class OAuthService {
  private readonly logger = new Logger(OAuthService.name);

  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    private readonly providers: OAuthProviderRegistry,
    private readonly cipher: TokenCipher
  ) {}

  // ---------- connect flow ----------

  //extraScopes: what the services the user wants active need (the services' auth.scopes), added to the provider's own scopes.
  //it is the COMPLETE wanted set, not an addition: connecting again with fewer services asks for fewer scopes (that is how a service is
  //deactivated). Whether the provider then narrows the token or keeps the earlier grants is up to the provider, we store what it answers.
  async startConnection(
    userId: number,
    providerId: string,
    extraScopes: string[] = []
  ): Promise<{ authorizationUrl: string }> {
    const provider = this.providers.get(providerId);
    if (!provider.enabled)
      throw new ServiceUnavailableException(
        `${provider.displayName} is not configured on this server`
      );

    //housekeeping: forget attempts nobody finished
    await this.db
      .delete(connectionStates)
      .where(lt(connectionStates.expiresAt, new Date()));

    const state = client.randomState();
    const codeVerifier = client.randomPKCECodeVerifier();
    const nonce = provider.kind === "oidc" ? client.randomNonce() : undefined;
    await this.db.insert(connectionStates).values({
      state,
      purpose: "link",
      userId,
      provider: provider.id,
      codeVerifier,
      nonce,
      expiresAt: new Date(Date.now() + STATE_LIFETIME_MS)
    });

    const params: Record<string, string> = {
      redirect_uri: this.redirectUri(provider),
      state,
      code_challenge: await client.calculatePKCECodeChallenge(codeVerifier),
      code_challenge_method: "S256"
    };
    //services without scopes: the parameter is left out of the request
    const scopes = mergeScopes(requestedScopes(provider), extraScopes);
    if (scopes.length > 0) params.scope = scopes.join(" ");
    if (nonce) params.nonce = nonce;
    //last, so a provider can override anything above (ex: a different scope separator)
    Object.assign(params, provider.extraAuthorizationParams);

    const url = client.buildAuthorizationUrl(
      this.clientConfig(provider),
      params
    );
    return { authorizationUrl: url.href };
  }

  //never throws for a failed attempt: the caller is a browser being redirected, so it gets a reason to show instead
  async completeConnection(
    providerId: string,
    query: Record<string, unknown>
  ): Promise<CallbackResult> {
    const provider = this.providers.get(providerId);
    if (!provider.enabled)
      return { status: "error", reason: "provider_disabled" };
    const param = (name: string) =>
      typeof query[name] === "string" ? query[name] : undefined;

    const state = param("state");
    if (!state) return { status: "error", reason: "invalid_state" };

    //single use: the row is deleted as it is read, so a replayed callback finds nothing
    const [pending] = await this.db
      .delete(connectionStates)
      .where(
        and(
          eq(connectionStates.state, state),
          eq(connectionStates.provider, provider.id)
        )
      )
      .returning();
    if (!pending || pending.expiresAt.getTime() < Date.now())
      return { status: "error", reason: "invalid_state" };

    if (pending.purpose !== "link" || pending.userId === null)
      return { status: "error", reason: "unsupported_purpose" };
    const userId = pending.userId;

    if (param("error")) {
      return {
        status: "error",
        reason: param("error") === "access_denied" ? "denied" : "provider_error"
      };
    }

    //the library checks the state, the PKCE verifier and the provider's answer. It wants the full callback url.
    const callbackUrl = new URL(this.redirectUri(provider));
    for (const [name, value] of Object.entries(query)) {
      if (typeof value === "string") callbackUrl.searchParams.set(name, value);
    }

    const config = this.clientConfig(provider);
    let tokens: TokenResponse;
    try {
      tokens = await client.authorizationCodeGrant(
        config,
        callbackUrl,
        {
          pkceCodeVerifier: pending.codeVerifier,
          expectedState: state,
          //oidc: the library then also checks the ID token (issuer, audience, expiry, and that its nonce is the one we stored)
          expectedNonce: pending.nonce ?? undefined,
          idTokenExpected: provider.kind === "oidc"
        },
        provider.extraTokenParams
      );
    } catch (error) {
      this.logger.warn(
        `${provider.id} code exchange failed: ${describe(error)}`
      );
      return { status: "error", reason: "exchange_failed" };
    }

    let account: { id: string; name: string };
    try {
      account = await this.resolveAccount(provider, config, tokens);
    } catch (error) {
      this.logger.warn(
        `${provider.id} account lookup failed: ${describe(error)}`
      );
      return { status: "error", reason: "account_failed" };
    }

    //an outside account can only belong to one AREA user
    const [owner] = await this.db
      .select({ userId: connections.userId })
      .from(connections)
      .where(
        and(
          eq(connections.provider, provider.id),
          eq(connections.externalId, account.id)
        )
      )
      .limit(1);
    if (owner && owner.userId !== userId)
      return { status: "error", reason: "account_already_linked" };

    const context = this.context(userId, provider.id);
    const expiresIn = tokens.expiresIn();
    const values = {
      kind: provider.kind,
      externalId: account.id,
      displayName: account.name,
      accessToken: this.cipher.encrypt(tokens.access_token, context),
      refreshToken: tokens.refresh_token
        ? this.cipher.encrypt(tokens.refresh_token, context)
        : null,
      expiresAt:
        expiresIn === undefined
          ? null
          : new Date(Date.now() + expiresIn * 1000),
      //empty when the provider doesn't say: the scopes of a service are then not checked (see missingScopes)
      scopes: tokens.scope ?? "",
      status: "active" as const,
      lastError: null,
      updatedAt: new Date()
    };
    //connecting again (ex: after needs_reconnect) replaces the old connection
    try {
      await this.db
        .insert(connections)
        .values({ userId, provider: provider.id, ...values })
        .onConflictDoUpdate({
          target: [connections.userId, connections.provider],
          set: values
        });
    } catch (error) {
      //two users linking the same outside account at the very same moment: the database constraint decides
      if (isUniqueViolation(error))
        return { status: "error", reason: "account_already_linked" };
      throw error;
    }

    return { status: "ok" };
  }

  //where the browser goes once the attempt is over
  resultRedirectUrl(providerId: string, result: CallbackResult): string {
    const url = new URL(env.OAUTH_RESULT_REDIRECT_URL);
    url.searchParams.set("provider", providerId);
    url.searchParams.set("status", result.status);
    if (result.status === "error")
      url.searchParams.set("reason", result.reason);
    return url.href;
  }

  // ---------- using connections ----------

  //for workflows. Returns a token that is valid now, refreshing it first if needed.
  //throws ConnectionNotFoundError, ReconnectRequiredError (permanent), or the network error (transient: safe to retry).
  //requiredScopes: what the calling service needs. Throws MissingScopesError (a ReconnectRequiredError) when the user never granted them.
  async getAccessToken(
    userId: number,
    providerId: string,
    requiredScopes: string[] = []
  ): Promise<string> {
    const connection = await this.findConnection(userId, providerId);
    if (!connection) throw new ConnectionNotFoundError(userId, providerId);
    if (connection.status === "needs_reconnect") {
      throw new ReconnectRequiredError(
        userId,
        providerId,
        connection.lastError ?? "connection was revoked"
      );
    }
    const missing = missingScopes(connection.scopes, requiredScopes);
    if (missing.length > 0)
      throw new MissingScopesError(userId, providerId, missing);
    if (connection.accessToken === null)
      throw new ConnectionHasNoTokenError(userId, providerId);
    if (!isExpired(connection.expiresAt))
      return this.cipher.decrypt(
        connection.accessToken,
        this.context(userId, providerId)
      );

    return this.refresh(userId, providerId);
  }

  //for services built on an identity instead of a token (ex: steam: public API + the user's steam id).
  //works for every kind of connection.
  async getConnection(userId: number, providerId: string) {
    const connection = await this.findConnection(userId, providerId);
    if (!connection) throw new ConnectionNotFoundError(userId, providerId);
    if (connection.status === "needs_reconnect") {
      throw new ReconnectRequiredError(
        userId,
        providerId,
        connection.lastError ?? "connection was revoked"
      );
    }
    return {
      kind: connection.kind,
      externalId: connection.externalId,
      displayName: connection.displayName
    };
  }

  async listProviders(userId: number) {
    const userConnections = await this.db
      .select()
      .from(connections)
      .where(eq(connections.userId, userId));
    return this.providers.list().map((provider) => {
      const connection = userConnections.find(
        (c) => c.provider === provider.id
      );
      return {
        id: provider.id,
        displayName: provider.displayName,
        kind: provider.kind,
        enabled: provider.enabled,
        scopes: requestedScopes(provider),
        connection: connection
          ? {
              accountName: connection.displayName,
              status: connection.status,
              scopes: connection.scopes,
              connectedAt: connection.createdAt.toISOString()
            }
          : null
      };
    });
  }

  //forgets the connection on our side. (the user can also revoke the app from the provider's settings)
  async disconnect(userId: number, providerId: string): Promise<void> {
    const deleted = await this.db
      .delete(connections)
      .where(
        and(
          eq(connections.userId, userId),
          eq(connections.provider, providerId)
        )
      )
      .returning({ id: connections.id });
    if (deleted.length === 0)
      throw new NotFoundException(`No ${providerId} connection`);
  }

  async markNeedsReconnect(
    userId: number,
    providerId: string,
    reason: string
  ): Promise<void> {
    await this.db
      .update(connections)
      .set({
        status: "needs_reconnect",
        lastError: reason,
        updatedAt: new Date()
      })
      .where(
        and(
          eq(connections.userId, userId),
          eq(connections.provider, providerId)
        )
      );
  }

  // ---------- internals ----------

  //the row is locked (SELECT ... FOR UPDATE) while refreshing: when several callers (or several backend instances) need a new token
  //at the same moment, the first refreshes and the others wait, then see the fresh token and reuse it.
  //this matters because providers that rotate refresh tokens invalidate the old one at the first use.
  private async refresh(userId: number, providerId: string): Promise<string> {
    const provider = this.providers.get(providerId);
    if (!provider.enabled) throw new ProviderDisabledError(providerId);
    const context = this.context(userId, providerId);

    const outcome = await this.db.transaction(async (tx) => {
      const [connection] = await tx
        .select()
        .from(connections)
        .where(
          and(
            eq(connections.userId, userId),
            eq(connections.provider, providerId)
          )
        )
        .for("update")
        .limit(1);
      if (!connection) throw new ConnectionNotFoundError(userId, providerId);
      if (connection.status === "needs_reconnect")
        return {
          ok: false as const,
          reason: connection.lastError ?? "connection was revoked"
        };
      if (connection.accessToken === null)
        throw new ConnectionHasNoTokenError(userId, providerId);
      if (!isExpired(connection.expiresAt))
        return {
          ok: true as const,
          token: this.cipher.decrypt(connection.accessToken, context)
        }; //refreshed while we waited

      const markReconnect = async (reason: string) => {
        await tx
          .update(connections)
          .set({
            status: "needs_reconnect",
            lastError: reason,
            updatedAt: new Date()
          })
          .where(eq(connections.id, connection.id));
        return { ok: false as const, reason };
      };

      if (!connection.refreshToken)
        return markReconnect(
          "access token expired and the provider gave no refresh token"
        );

      let tokens: Awaited<ReturnType<typeof client.refreshTokenGrant>>;
      try {
        tokens = await client.refreshTokenGrant(
          this.clientConfig(provider),
          this.cipher.decrypt(connection.refreshToken, context),
          provider.extraTokenParams
        );
      } catch (error) {
        //the errors in PERMANENT_REFRESH_ERRORS: the provider will never accept this refresh token again: permanent.
        //anything else (network, provider down) is transient: keep the connection active and let the caller retry.
        if (
          error instanceof client.ResponseBodyError &&
          PERMANENT_REFRESH_ERRORS.has(error.error)
        ) {
          return markReconnect(
            `the provider refused the refresh token (${error.error})`
          );
        }
        throw error;
      }

      const expiresIn = tokens.expiresIn();
      await tx
        .update(connections)
        .set({
          accessToken: this.cipher.encrypt(tokens.access_token, context),
          //providers may rotate the refresh token. If none is returned, the old one stays valid.
          refreshToken: tokens.refresh_token
            ? this.cipher.encrypt(tokens.refresh_token, context)
            : connection.refreshToken,
          expiresAt:
            expiresIn === undefined
              ? null
              : new Date(Date.now() + expiresIn * 1000),
          scopes: tokens.scope ?? connection.scopes,
          lastError: null,
          updatedAt: new Date()
        })
        .where(eq(connections.id, connection.id));
      return { ok: true as const, token: tokens.access_token };
    });

    //thrown after the transaction: throwing inside would roll back the needs_reconnect update
    if (!outcome.ok)
      throw new ReconnectRequiredError(userId, providerId, outcome.reason);
    return outcome.token;
  }

  private async findConnection(userId: number, providerId: string) {
    const [connection] = await this.db
      .select()
      .from(connections)
      .where(
        and(
          eq(connections.userId, userId),
          eq(connections.provider, providerId)
        )
      )
      .limit(1);
    return connection ?? null;
  }

  private clientConfig(provider: OAuthProvider): client.Configuration {
    const config = new client.Configuration(
      {
        issuer:
          provider.issuer ?? new URL(provider.authorizationEndpoint).origin,
        authorization_endpoint: provider.authorizationEndpoint,
        token_endpoint: provider.tokenEndpoint,
        ...(provider.kind === "oidc" && provider.userinfoEndpoint
          ? { userinfo_endpoint: provider.userinfoEndpoint }
          : {})
      },
      provider.clientId,
      provider.clientSecret,
      clientAuthentication(provider)
    );
    //allowInsecureRequests isn't actually deprecated, but is only used for testing.
    //only the token requests are inspected, see asOAuthError
    config[client.customFetch] = async (url, options) => {
      //the library's body type is wider than fetch's typings, at runtime it is a string or URLSearchParams
      const response = await fetch(url, {
        ...options,
        body: options.body as BodyInit | undefined
      });
      return url === provider.tokenEndpoint ? asOAuthError(response) : response;
    };
    if (provider.allowInsecureHttp) client.allowInsecureRequests(config);
    return config;
  }

  //who is the connected account. oauth2: ask the service's API. oidc: read the ID token (+ userinfo) the token response came with.
  private async resolveAccount(
    provider: OAuthProvider,
    config: client.Configuration,
    tokens: TokenResponse
  ): Promise<{ id: string; name: string }> {
    if (provider.kind === "oauth2")
      return provider.fetchAccount(tokens.access_token);

    const idToken = tokens.claims();
    if (!idToken) throw new Error("the provider returned no ID token");
    let claims: Record<string, unknown> = { ...idToken };
    if (provider.userinfoEndpoint) {
      //the library checks that the userinfo's "sub" is the ID token's
      claims = {
        ...claims,
        ...(await client.fetchUserInfo(
          config,
          tokens.access_token,
          idToken.sub
        ))
      };
    }
    return provider.accountFromClaims
      ? provider.accountFromClaims(claims)
      : accountFromStandardClaims(claims);
  }

  private redirectUri(provider: OAuthProvider): string {
    return `${env.OAUTH_REDIRECT_BASE_URL.replace(/\/$/, "")}/oauth/${provider.id}/callback`;
  }

  private context(userId: number, providerId: string): string {
    return `${userId}:${providerId}`;
  }
}

function isExpired(expiresAt: Date | null): boolean {
  return (
    expiresAt !== null && expiresAt.getTime() - EXPIRY_MARGIN_MS <= Date.now()
  );
}

//oidc providers always need the openid scope, whatever the provider's own list says
function requestedScopes(provider: OAuthProvider): string[] {
  if (provider.kind === "oidc" && !provider.scopes.includes("openid"))
    return ["openid", ...provider.scopes];
  return provider.scopes;
}

function clientAuthentication(
  provider: OAuthProvider
): client.ClientAuth | undefined {
  if (provider.clientAuth === "basic")
    return client.ClientSecretBasic(provider.clientSecret);
  if (provider.clientAuth === "basic_raw") {
    return (_server, clientMetadata, _body, headers) => {
      const credentials = `${clientMetadata.client_id}:${clientMetadata.client_secret}`;
      headers.set(
        "authorization",
        `Basic ${Buffer.from(credentials).toString("base64")}`
      );
    };
  }
  return undefined; //library default: credentials in the body
}

function accountFromStandardClaims(claims: Record<string, unknown>): {
  id: string;
  name: string;
} {
  const id = String(claims.sub);
  const name = ["preferred_username", "display_name", "name", "email"]
    .map((claim) => claims[claim])
    .find(
      (value): value is string => typeof value === "string" && value.length > 0
    );
  return { id, name: name ?? id };
}

//postgres error 23505. drizzle wraps the driver error, the code is on the cause
function isUniqueViolation(error: unknown): boolean {
  const cause = (error as { cause?: { code?: string } }).cause;
  return (cause?.code ?? (error as { code?: string }).code) === "23505";
}

//github (and a few others) answer a failed token request with HTTP 200 and { "error": "bad_verification_code", ... } in the body.
//the library only understands errors sent with a 4xx status, and would report them as a vague "invalid response encountered".
//so such an answer is turned into a 400 with the same body: the library then raises a proper error carrying the provider's reason.
async function asOAuthError(response: Response): Promise<Response> {
  const body: unknown = await response
    .clone()
    .json()
    .catch(() => null);
  const fields = typeof body === "object" && body !== null ? body : null;

  //nothing that looks like a token: say what came back, without its values (they could be secrets). Names only.
  if (!fields || !("access_token" in fields)) {
    const type = response.headers.get("content-type") ?? "no content-type";
    const shape = fields
      ? `fields: ${Object.keys(fields).join(", ") || "none"}`
      : "body is not JSON";
    tokenLogger.warn(
      `token endpoint answered ${response.status} (${type}), ${shape}`
    );
  }

  if (
    response.ok &&
    fields &&
    "error" in fields &&
    typeof fields.error === "string" &&
    !("access_token" in fields)
  ) {
    return new Response(JSON.stringify(fields), {
      status: 400,
      headers: { "content-type": "application/json" }
    });
  }
  return response;
}

//only the message, never the full error: some libraries put request/response details (possibly tokens) in them
//an error sent by the provider is described by its own reason (ex: "bad_verification_code (The code passed is incorrect or expired.)").
//the library's own errors carry the precise reason in their cause (ex: which part of the provider's answer was invalid).
function describe(error: unknown): string {
  if (error instanceof client.ResponseBodyError) {
    return error.error_description
      ? `${error.error} (${error.error_description})`
      : error.error;
  }
  if (!(error instanceof Error)) return "unknown error";
  const cause = error.cause instanceof Error ? `: ${error.cause.message}` : "";
  return `${error.message}${cause}`;
}
