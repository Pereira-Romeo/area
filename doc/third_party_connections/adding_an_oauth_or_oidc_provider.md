# Adding a provider

How to let users connect a new third party service to AREA.

Table of contents:
1. **[What a provider is](#what-a-provider-is)**
2. **[Step by step](#step-by-step)**
    1. **[Register AREA at the service](#1-register-area-at-the-service)**
    2. **[Add the environment variables](#2-add-the-environment-variables)**
    3. **[Write the provider file](#3-write-the-provider-file)**
    4. **[Register it](#4-register-it)**
    5. **[Try it](#5-try-it)**
3. **[Provider fields](#provider-fields)**
4. **[Services that behave differently](#services-that-behave-differently)**
5. **[Using a connection from a workflow](#using-a-connection-from-a-workflow)**
6. **[What the front receives](#what-the-front-receives)**
7. **[Debugging](#debugging)**


## What a provider is

A provider is a small config object describing one service: where to send the user, how to ask for tokens, and how to find out which account was connected. The generic code in `back/src/oauth/` does everything else (state, PKCE, token exchange, encryption, refresh, storage). **Adding a service never requires touching it.**

Two kinds exist, both use the OAuth 2.0 authorization code flow with PKCE:

| Kind | When to use it | Account is found by |
|---|---|---|
| `oauth2` | the service only gives access tokens (GitHub) | calling the service's API (`fetchAccount`) |
| `oidc` | the service is OpenID Connect and gives an ID token (Epic Games) | the ID token claims, optionally the userinfo endpoint |

A new provider needs **no database migration**: the provider's id is just a string stored in the `connections` table.


## Step by step

The examples use a made-up service called `acme`. `back/src/oauth/providers/github.provider.ts` is the real reference.

### 1. Register AREA at the service

In the service's developer portal, create an OAuth application and set its redirect (callback) URL to:

```
<OAUTH_REDIRECT_BASE_URL>/oauth/<provider id>/callback
e.g. http://localhost:8080/oauth/acme/callback
```

It must match exactly, including `localhost` versus `127.0.0.1` and the port. You get a **client id** and a **client secret**.

### 2. Add the environment variables

Three places, using the provider's name as prefix:

- `back/src/config/env.ts`, in the `Providers` section:
  ```ts
  ACME_CLIENT_ID: optionalString,
  ACME_CLIENT_SECRET: optionalString
  ```
  `optionalString` makes them optional: without both values the provider is listed but disabled.
- `back/.env.example`, in the providers section:
  ```
  ################### Acme ###########################################
  ACME_CLIENT_ID=
  ACME_CLIENT_SECRET=
  ```
- `back/README.md`, with a one line description of each value.

Put the real values in your own `back/.env`, then rebuild the container.

### 3. Write the provider file

Create `back/src/oauth/providers/acme.provider.ts`.

**For an `oauth2` service:**

```ts
import type { OAuth2Provider } from "./oauth-provider.js";

//where the app is registered, the callback to give, quirks of the service...
export function acmeProvider(config: { clientId?: string; clientSecret?: string }): OAuth2Provider {
  return {
    kind: "oauth2",
    enabled: Boolean(config.clientId && config.clientSecret),
    id: "acme", //used in the routes and stored in the database: never change it afterwards
    displayName: "Acme",
    authorizationEndpoint: "https://acme.example/oauth/authorize",
    tokenEndpoint: "https://acme.example/oauth/token",
    clientId: config.clientId ?? "",
    clientSecret: config.clientSecret ?? "",
    scopes: ["profile", "files.read"],
    //asks the service who owns the token, so the user can see which account is connected
    async fetchAccount(accessToken) {
      const response = await fetch("https://api.acme.example/me", {
        headers: { Authorization: `Bearer ${accessToken}` }
      });
      if (!response.ok) throw new Error(`acme /me answered ${response.status}`);
      const me = (await response.json()) as { id: string; username: string };
      return { id: me.id, name: me.username };
    }
  };
}
```

**For an `oidc` service:** replace `kind`, drop `fetchAccount`, and add the issuer:

```ts
import type { OidcProvider } from "./oauth-provider.js";

export function acmeProvider(config: { clientId?: string; clientSecret?: string }): OidcProvider {
  return {
    kind: "oidc",
    issuer: "https://acme.example", //must be exactly the "iss" claim of its ID tokens
    userinfoEndpoint: "https://acme.example/userinfo", //optional: use it when the name isn't in the ID token
    // ...same fields as above, without fetchAccount
    scopes: ["profile"] //"openid" is added automatically
  };
}
```

By default the account id is the ID token's `sub` and the name is the first of `preferred_username`, `display_name`, `name`, `email`. Provide `accountFromClaims(claims)` to choose differently.

### 4. Register it

In `back/src/oauth/oauth-provider.registry.ts`, add one entry to the list (and the import):

```ts
const all: OAuthProvider[] = [
  githubProvider({ clientId: env.GITHUB_CLIENT_ID, clientSecret: env.GITHUB_CLIENT_SECRET }),
  acmeProvider({ clientId: env.ACME_CLIENT_ID, clientSecret: env.ACME_CLIENT_SECRET })
];
```

### 5. Try it

1. Start the backend and call `GET /oauth/providers` with a user's token: `acme` must be listed, with `enabled: true`.
2. `POST /oauth/acme/start` returns `{ "authorizationUrl": "..." }`. Open it in a browser and accept.
3. The browser lands on `OAUTH_RESULT_REDIRECT_URL` with `?provider=acme&status=ok`.
4. `GET /oauth/providers` now shows the connection, and a `connections` row exists with `status = active`.


## Provider fields

| Field | Applies to | Required | Description |
|---|---|---|---|
| `kind` | both | yes | `"oauth2"` or `"oidc"` |
| `enabled` | both | yes | `false` when the credentials are missing: the provider is still listed (the front greys it out) but can't be connected |
| `id` | both | yes | lowercase name used in `/oauth/<id>/...` and stored in the database |
| `displayName` | both | yes | shown to the user |
| `authorizationEndpoint`, `tokenEndpoint` | both | yes | the service's URLs |
| `clientId`, `clientSecret` | both | yes | from the env, `""` when missing |
| `scopes` | both | yes | requested permissions. **Can be empty**: the `scope` parameter is then left out of the request |
| `fetchAccount(accessToken)` | `oauth2` only | yes | returns `{ id, name }` of the connected account |
| `issuer` | `oidc` | yes | the service's issuer identifier, must be exactly the `iss` claim of its ID tokens |
| `issuer` | `oauth2` | no | only needed when the service adds an `iss` parameter to the callback. See the notes below |
| `userinfoEndpoint` | `oidc` only | no | its claims are merged into the ID token's |
| `accountFromClaims(claims)` | `oidc` only | no | picks `{ id, name }` out of the claims |
| `clientAuth` | both | no | how we log in at the token endpoint: `"post"` (default), `"basic"`, `"basic_raw"` |
| `extraAuthorizationParams` | both | no | added to the authorization url |
| `extraTokenParams` | both | no | added to every token request (code exchange and refresh) |
| `allowInsecureHttp` | both | no | tests only: allows `http://` endpoints. Never set it for a real service |

## Services that behave differently

Most differences are covered by a field, no code needed:

| The service... | Do this |
|---|---|
| has no scopes | `scopes: []` |
| only gives a refresh token if asked (Google) | `extraAuthorizationParams: { access_type: "offline", prompt: "consent" }` |
| wants an extra value on token requests (`audience`, `resource`, `deployment_id`) | `extraTokenParams: { ... }` |
| wants the client id and secret in an HTTP Basic header | `clientAuth: "basic"` |
| rejects a Basic header whose secret has special characters (`+ / =`) when it is URL-encoded | `clientAuth: "basic_raw"` (sends it as is) |
| uses a different separator for scopes | put `scope` in `extraAuthorizationParams`: it overrides the default |
| adds an `iss` parameter to the callback (RFC 9207) | set `issuer` to the exact value it sends. A wrong value gives `unexpected "iss" (issuer) response parameter value` |
| gives tokens that never expire (GitHub OAuth apps) | nothing: no expiry means no refresh |
| answers errors with HTTP 200 and `{ "error": ... }` | nothing: handled for every provider |

> [!IMPORTANT]
> Find the issuer in the service's discovery document, usually `<base>/.well-known/openid-configuration`, not by guessing from the authorization url.


## Using a connection from a workflow

Inject `OAuthService` (exported by `OAuthModule`) and use the provider id:

```ts
const token = await this.oauth.getAccessToken(userId, "acme"); //always a token valid right now
const account = await this.oauth.getConnection(userId, "acme"); //{ kind, externalId, displayName }
```

`getAccessToken` refreshes an expiring token by itself, safely when several callers ask at once. It throws:

| Error | Meaning | What to do |
|---|---|---|
| `ConnectionNotFoundError` | the user never connected it | ask the user to connect |
| `ReconnectRequiredError` | permanent: the service refused the refresh token, or no refresh was possible | pause the workflow, tell the user to reconnect |
| `ConnectionHasNoTokenError` | identity only connection | use `getConnection` instead |
| `ProviderDisabledError` | credentials removed from the env | fix the configuration |
| a network error | transient | safe to retry |

In the SDK, the service's `auth` must name the provider id: `auth: { type: "oauth2", provider: "acme", scopes: [...] }`.


## What the front receives

- `GET /oauth/providers` returns every provider, including disabled ones:
  ```json
  {
    "id": "acme",
    "displayName": "Acme",
    "kind": "oauth2",
    "enabled": true,
    "scopes": ["profile", "files.read"],
    "connection": {
      "accountName": "octo",
      "status": "active",
      "scopes": "profile files.read",
      "connectedAt": "..."
    }
  }
  ```
  `connection` is `null` when the user hasn't connected it. `status: "needs_reconnect"` means the user must connect again. A disabled provider answers `503` on `start`.
- After the user comes back from the service, the browser is sent to `OAUTH_RESULT_REDIRECT_URL?provider=<id>&status=ok|error[&reason=...]`:

| `reason` | Meaning |
|---|---|
| `denied` | the user refused |
| `invalid_state` | the attempt expired (10 minutes), was already used, or is unknown |
| `provider_error` | the service reported an error |
| `exchange_failed` | the token exchange failed, see the backend log |
| `account_failed` | the token worked but the account lookup failed |
| `provider_disabled` | the provider has no credentials |
| `account_already_linked` | that outside account belongs to another AREA user |
| `unsupported_purpose` | not used yet (login through a provider) |


## Debugging

The URL only carries a short `reason`. The details are in the backend log:

```sh
docker compose logs back | grep -iE "oauth"
```

- `OAuthService ... code exchange failed: <reason>` gives the service's own error (`incorrect_client_credentials`, `redirect_uri_mismatch`, `bad_verification_code`...) or the part of its answer that was invalid.
- `OAuthTokenEndpoint ... token endpoint answered 200 (...), fields: ...` appears when the token answer doesn't look like a token. It lists the **names** of the fields, never their values.

Common causes: a wrong client id or secret, a `.env` change not applied (rebuild the container), a redirect url that doesn't match the one registered, a `code` used twice, or a wrong `issuer`.

