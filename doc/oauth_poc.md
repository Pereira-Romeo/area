# Technical Choices: OAuth2 on NestJS

Table of contents:
1. **[Choice](#choice)**
2. **[Results](#results)**
3. **[Design decisions](#design-decisions)**
4. **[Limits](#limits)**


Proof of concept that the OAuth2 part of AREA can be built on NestJS, not a comparison with another stack. \
Every result maps to a test in `src/oauth/oauth.test.ts`, run against a mock provider (`src/oauth/mock-provider.ts`).


## Choice

**Choice: NestJS with `openid-client` (v6).** Authorization code + PKCE and token refresh fit NestJS's usual building blocks, in the same TypeScript / ESM codebase as the engine, the hooks and the Drizzle layer.

- **Structure**: `OAuthService` has no NestJS import, so hooks and workers call `getAccessToken(userId, provider)` directly. The controller only turns HTTP (redirects, query string) into service calls.
- **Testing**: `@nestjs/testing` replaces the service in HTTP tests, so the whole flow runs without a database.
- **Scope of the evidence**: the OAuth logic itself is framework-independent. This shows that NestJS does not get in the way, not that it is better for OAuth.
- **ESM**: NestJS 12 and `openid-client` 6 are ESM-only, so the project is native ESM (`"type": "module"`, `nodenext`). The migration cost is `.js` extensions in relative imports, `with { type: 'json' }` on JSON imports, and a `tsc` build instead of `ts-node` (esbuild-based runners do not emit the decorator metadata that NestJS injection needs). Jest was dropped: all tests use `node:test` with `expect`, run on the compiled output.


## Results

13 tests, about 3 seconds, no network (`npm test`).

| Need | Result | Evidence |
|---|---|---|
| Code flow with PKCE (S256) and `state` | Proven | Provider accepts the code only if the verifier matches the challenge |
| CSRF and replay protection | Proven | Forged and replayed `state` are rejected (single use) |
| Refresh with no browser (hooks) | Proven | Expired token refreshed through an injectable clock |
| Refresh-token rotation | Proven | Rotated token stored; kept as is if the provider does not rotate |
| Concurrent refresh | Proven in-process | 10 callers cause 1 provider call; without the lock, rotation falsely flags the connection as revoked |
| Transient vs permanent errors | Proven | 503 keeps it active; `invalid_grant` sets `needs_reconnect` |
| No retry storm after revocation | Proven | Later calls fail fast, 0 provider calls |
| Missing refresh token | Proven | Flagged at expiry |
| App hand-off | Proven server-side | Callback redirects to `area://oauth?status=ok` or `status=error&reason=...`; tokens are never returned by `/oauth/connections` |


## Design decisions

- **Server-side callback, then deep link**: the redirect URI registered at the provider is fixed, whatever server address a mobile user configures.
- **`/start` needs a one-time token**: the system browser cannot send an `Authorization` header (the spike uses `?user=`).
- **One connection per (user, provider)**: planned `oauth_connections` table (encrypted refresh token, `expires_at`, `status`, `last_error`), separate from OIDC identity links.
- **Refresh lock across replicas**: in-process today. Workers are stateless processes (see `ENGINE.md`), so several can refresh the same connection: use a PostgreSQL row or advisory lock. Planned, not tested.
- **`needs_reconnect` pauses the workflow** and notifies the user.


## Limits

- **Not run against a real provider.** Google config is in `oauth.module.ts` (`OAUTH_GOOGLE_*`). It needs `access_type=offline` and `prompt=consent` to return a refresh token, and apps in "Testing" status get refresh tokens that expire after about 7 days.
- **Not tested on a device**: only the server's 302 to the deep link.
- **OIDC login** (ID token, identity linking) is a separate flow, not covered.
- **Tokens are in memory**: no table, no encryption at rest, no cross-replica lock yet.
- **Routes are not in `AppModule`**, so they are not in the OpenAPI description or the contract test.