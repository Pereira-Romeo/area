// Minimal OAuth2 authorization server for tests: PKCE(S256), single-use codes, refresh rotation, revocation, injectable faults.
import { createServer, IncomingMessage, Server, ServerResponse } from 'http';
import { createHash, randomBytes } from 'crypto';
import { AddressInfo } from 'net';

const sha256b64url = (s: string) => createHash('sha256').update(s).digest('base64url');
const rand = () => randomBytes(12).toString('hex');
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const readBody = (req: IncomingMessage) =>
  new Promise<string>((ok) => { let d = ''; req.on('data', (c) => (d += c)); req.on('end', () => ok(d)); });

export class MockProvider {
  accessTtl = 3600;          // seconds
  rotate = true;             // rotate refresh tokens on every refresh (Microsoft-style); false = Google-style
  omitRefreshToken = false;  // simulate "forgot access_type=offline / prompt=consent"
  delayMs = 40;
  stats = { authorize: 0, codeGrants: 0, refreshAttempts: 0, refreshGrants: 0, rejected: 0 };
  url = '';
  private codes = new Map<string, { challenge: string; redirectUri: string }>();
  private refreshTokens = new Map<string, boolean>(); // token -> still valid
  private failNext = 0;
  private seq = 0;
  private server: Server;

  async start() {
    this.server = createServer((q, s) => this.handle(q, s).catch((e) => { s.statusCode = 500; s.end(String(e)); }));
    await new Promise<void>((r) => this.server.listen(0, '127.0.0.1', r));
    this.url = `http://127.0.0.1:${(this.server.address() as AddressInfo).port}`;
    return this;
  }
  stop() { this.server.closeAllConnections(); return new Promise((r) => this.server.close(() => r(null))); }
  revokeAll() { for (const k of this.refreshTokens.keys()) this.refreshTokens.set(k, false); } // user removed access in provider settings
  failNextTokenCalls(n: number) { this.failNext = n; }

  private json(res: ServerResponse, status: number, body: any) {
    res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    res.end(JSON.stringify(body));
  }
  private issue(res: ServerResponse, isRefresh: boolean) {
    const body: any = { access_token: `at_${++this.seq}_${rand()}`, token_type: 'Bearer', expires_in: this.accessTtl, scope: 'mail.read' };
    if (!this.omitRefreshToken && (!isRefresh || this.rotate)) {
      body.refresh_token = `rt_${++this.seq}_${rand()}`;
      this.refreshTokens.set(body.refresh_token, true);
    }
    this.json(res, 200, body);
  }

  private async handle(req: IncomingMessage, res: ServerResponse) {
    const u = new URL(req.url, this.url);
    if (u.pathname === '/.well-known/openid-configuration') {
      return this.json(res, 200, {
        issuer: this.url, authorization_endpoint: `${this.url}/authorize`, token_endpoint: `${this.url}/token`,
        jwks_uri: `${this.url}/jwks`, response_types_supported: ['code'], subject_types_supported: ['public'],
        id_token_signing_alg_values_supported: ['RS256'], grant_types_supported: ['authorization_code', 'refresh_token'],
        code_challenge_methods_supported: ['S256'], token_endpoint_auth_methods_supported: ['client_secret_post'],
      });
    }
    if (u.pathname === '/authorize') { // the user "clicks Allow" automatically
      this.stats.authorize++;
      const q = u.searchParams;
      if (q.get('code_challenge_method') !== 'S256' || !q.get('code_challenge')) { res.statusCode = 400; return res.end('PKCE (S256) required'); }
      const code = rand();
      this.codes.set(code, { challenge: q.get('code_challenge'), redirectUri: q.get('redirect_uri') });
      const back = new URL(q.get('redirect_uri'));
      back.searchParams.set('code', code);
      if (q.get('state')) back.searchParams.set('state', q.get('state'));
      res.writeHead(302, { location: back.href });
      return res.end();
    }
    if (u.pathname === '/token' && req.method === 'POST') {
      await sleep(this.delayMs);
      const b = new URLSearchParams(await readBody(req));
      const grant = b.get('grant_type');
      if (grant === 'refresh_token') this.stats.refreshAttempts++;
      if (this.failNext > 0) { this.failNext--; return this.json(res, 503, { error: 'temporarily_unavailable' }); }
      if (grant === 'authorization_code') {
        const c = this.codes.get(b.get('code') ?? '');
        this.codes.delete(b.get('code') ?? ''); // single use
        if (!c || c.redirectUri !== b.get('redirect_uri') || sha256b64url(b.get('code_verifier') ?? '') !== c.challenge) {
          this.stats.rejected++; return this.json(res, 400, { error: 'invalid_grant' });
        }
        this.stats.codeGrants++;
        return this.issue(res, false);
      }
      if (grant === 'refresh_token') {
        const rt = b.get('refresh_token') ?? '';
        if (!this.refreshTokens.get(rt)) { this.stats.rejected++; return this.json(res, 400, { error: 'invalid_grant' }); }
        this.stats.refreshGrants++;
        if (this.rotate) this.refreshTokens.set(rt, false);
        return this.issue(res, true);
      }
      return this.json(res, 400, { error: 'unsupported_grant_type' });
    }
    res.statusCode = 404; res.end();
  }
}
