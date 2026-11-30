import { afterEach, beforeEach, describe, it } from 'node:test';
import { expect } from 'expect';
import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { MockProvider } from './mock-provider.js';
import { OAuthController } from './oauth.controller.js';
import { OAuthService, ReauthRequired } from './oauth.service.js';

const CALLBACK = 'http://localhost:3000/oauth/mock/callback';
let p: MockProvider;
let svc: OAuthService;

const mk = () => new OAuthService({
  appRedirect: 'area://oauth',
  providers: { mock: { issuer: p.url, clientId: 'area', clientSecret: 's3cret', scope: 'mail.read', callbackUrl: CALLBACK, insecure: true } },
});
/** Plays the browser: follow /authorize (auto-consent) and hand the callback query to the server. */
async function connect(s = svc, user = 1) {
  const url = await s.startAuthorization(user, 'mock');
  const r = await fetch(url, { redirect: 'manual' });
  expect(r.status).toBe(302);
  return s.handleCallback('mock', new URL(r.headers.get('location')).search);
}
const hoursLater = (h: number) => { const t0 = Date.now(); svc.now = () => t0 + h * 3600_000; };

beforeEach(async () => { p = await new MockProvider().start(); svc = mk(); });
afterEach(async () => { await p.stop(); });

describe('authorization code flow', () => {
  it('sends PKCE S256 + state, exchanges the code, stores a refreshable connection', async () => {
    const url = new URL(await svc.startAuthorization(1, 'mock'));
    expect(url.searchParams.get('code_challenge_method')).toBe('S256');
    expect(url.searchParams.get('code_challenge')).toBeTruthy();
    expect(url.searchParams.get('state')).toBeTruthy();
    expect(url.searchParams.get('access_type')).toBe('offline');
    const conn = await connect();
    expect(conn.status).toBe('active');
    expect(conn.refreshToken).toBeTruthy();
    expect(p.stats.codeGrants).toBe(1); // provider verified SHA256(verifier) == challenge, else it would reject
  });

  it('rejects a callback with an unknown state (CSRF) and a replayed callback', async () => {
    await expect(svc.handleCallback('mock', '?code=x&state=forged')).rejects.toMatchObject({ code: 'invalid_state' });
    const url = await svc.startAuthorization(1, 'mock');
    const cb = new URL((await fetch(url, { redirect: 'manual' })).headers.get('location')).search;
    await svc.handleCallback('mock', cb);
    await expect(svc.handleCallback('mock', cb)).rejects.toMatchObject({ code: 'invalid_state' }); // state is single use
    expect(svc._conn(1, 'mock').status).toBe('active');
  });
});

describe('headless refresh (what hooks do)', () => {
  it('returns the cached token while fresh, no provider call', async () => {
    await connect();
    const a = await svc.getAccessToken(1, 'mock');
    expect(await svc.getAccessToken(1, 'mock')).toBe(a);
    expect(p.stats.refreshAttempts).toBe(0);
  });

  it('refreshes an expired token with no browser and stores the rotated refresh token', async () => {
    const c = await connect();
    const oldAt = c.accessToken, oldRt = c.refreshToken;
    hoursLater(2);
    const fresh = await svc.getAccessToken(1, 'mock');
    expect(fresh).not.toBe(oldAt);
    expect(svc._conn(1, 'mock').refreshToken).not.toBe(oldRt);
    expect(p.stats.refreshGrants).toBe(1);
  });

  it('keeps the old refresh token when the provider does not rotate (Google-style)', async () => {
    p.rotate = false;
    const c = await connect();
    const rt = c.refreshToken;
    hoursLater(2);
    await svc.getAccessToken(1, 'mock');
    expect(svc._conn(1, 'mock').refreshToken).toBe(rt);
  });

  it('10 concurrent callers trigger exactly ONE refresh (single-flight)', async () => {
    await connect();
    hoursLater(2);
    const tokens = await Promise.all(Array.from({ length: 10 }, () => svc.getAccessToken(1, 'mock')));
    expect(new Set(tokens).size).toBe(1);
    expect(p.stats.refreshAttempts).toBe(1);
    expect(svc._conn(1, 'mock').status).toBe('active');
  });

  it('WITHOUT single-flight, rotation turns the race into a false "revoked" (why the lock exists)', async () => {
    svc.singleFlight = false;
    await connect();
    hoursLater(2);
    const r = await Promise.allSettled(Array.from({ length: 5 }, () => svc.getAccessToken(1, 'mock')));
    expect(r.filter((x) => x.status === 'rejected').length).toBeGreaterThan(0);
    expect(svc._conn(1, 'mock').status).toBe('needs_reconnect'); // user would be told to reconnect for no reason
  });
});

describe('failure handling', () => {
  it('transient provider error (503) does not disconnect the user; next call succeeds', async () => {
    await connect();
    hoursLater(2);
    p.failNextTokenCalls(1);
    await expect(svc.getAccessToken(1, 'mock')).rejects.toBeDefined();
    expect(svc._conn(1, 'mock').status).toBe('active');
    await expect(svc.getAccessToken(1, 'mock')).resolves.toBeTruthy();
  });

  it('revoked access -> needs_reconnect, then fails fast with no more provider calls', async () => {
    await connect();
    p.revokeAll();
    hoursLater(2);
    await expect(svc.getAccessToken(1, 'mock')).rejects.toBeInstanceOf(ReauthRequired);
    expect(svc._conn(1, 'mock')).toMatchObject({ status: 'needs_reconnect', lastError: 'invalid_grant' });
    const attempts = p.stats.refreshAttempts;
    await expect(svc.getAccessToken(1, 'mock')).rejects.toBeInstanceOf(ReauthRequired);
    await expect(svc.getAccessToken(1, 'mock')).rejects.toBeInstanceOf(ReauthRequired);
    expect(p.stats.refreshAttempts).toBe(attempts); // no retry storm
  });

  it('reconnecting restores the connection', async () => {
    await connect();
    p.revokeAll();
    hoursLater(2);
    await expect(svc.getAccessToken(1, 'mock')).rejects.toBeInstanceOf(ReauthRequired);
    svc.now = () => Date.now();
    await connect();
    expect(svc._conn(1, 'mock').status).toBe('active');
    await expect(svc.getAccessToken(1, 'mock')).resolves.toBeTruthy();
  });

  it('no refresh token returned (missing offline access) -> flagged as needs_reconnect at expiry', async () => {
    p.omitRefreshToken = true;
    await connect();
    expect(svc.list(1)[0].hasRefreshToken).toBe(false);
    hoursLater(2);
    await expect(svc.getAccessToken(1, 'mock')).rejects.toBeInstanceOf(ReauthRequired);
    expect(svc._conn(1, 'mock').lastError).toBe('no_refresh_token');
  });
});

describe('HTTP + mobile deep link', () => {
  let app: INestApplication, base: string;
  beforeEach(async () => {
    const mod = await Test.createTestingModule({ controllers: [OAuthController], providers: [{ provide: OAuthService, useValue: svc }] }).compile();
    app = mod.createNestApplication();
    await app.listen(0);
    base = `http://127.0.0.1:${(app.getHttpServer().address() as any).port}`;
  });
  afterEach(async () => { await app.close(); });

  it('start -> provider -> callback -> deep link, and /connections never leaks tokens', async () => {
    const start = await fetch(`${base}/oauth/mock/start?user=1`, { redirect: 'manual' });
    expect(start.status).toBe(302);
    const authz = await fetch(start.headers.get('location'), { redirect: 'manual' });
    const q = new URL(authz.headers.get('location')).search;
    const cb = await fetch(`${base}/oauth/mock/callback${q}`, { redirect: 'manual' });
    expect(cb.status).toBe(302);
    expect(cb.headers.get('location')).toBe('area://oauth?status=ok&provider=mock');
    const list = await (await fetch(`${base}/oauth/connections?user=1`)).text();
    expect(JSON.parse(list)[0]).toMatchObject({ provider: 'mock', status: 'active', hasRefreshToken: true });
    expect(list).not.toMatch(/at_|rt_/);
  });

  it('bad state -> deep link with an error reason, nothing stored', async () => {
    const cb = await fetch(`${base}/oauth/mock/callback?code=x&state=forged`, { redirect: 'manual' });
    expect(cb.headers.get('location')).toBe('area://oauth?status=error&provider=mock&reason=invalid_state');
    expect(svc.list(1)).toHaveLength(0);
  });
});
