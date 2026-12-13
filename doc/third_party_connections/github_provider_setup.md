# Setting up the GitHub provider

How to get the `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` that enable the `github` provider, so workflows can act on a user's GitHub account.

Table of contents:
1. **[Before you start](#before-you-start)**
2. **[Step by step](#step-by-step)**
    1. **[Register an OAuth app](#1-register-an-oauth-app)**
    2. **[Generate a client secret](#2-generate-a-client-secret)**
    3. **[Put the values in the .env](#3-put-the-values-in-the-env)**
    4. **[Try it](#4-try-it)**
3. **[Scopes](#scopes)**
4. **[Tokens: expiring or not](#tokens-expiring-or-not)**
5. **[Organizations](#organizations)**
6. **[Limits](#limits)**
7. **[Troubleshooting](#troubleshooting)**
8. **[All the links](#all-the-links)**

> [!IMPORTANT]
> Register an **OAuth app**, not a *GitHub App*. They are different things in GitHub's settings, with different menus. The provider is written for OAuth apps (it asks for classic scopes like `repo`), and a GitHub App would not work with it.


## Before you start

- You need a GitHub account. The app is owned by the account (or organization) that registers it.
- Decide the backend's public address: it is `OAUTH_REDIRECT_BASE_URL` in `back/.env` (default `http://localhost:8080`). The callback address you give GitHub is that address followed by `/oauth/github/callback`:

  ```
  http://localhost:8080/oauth/github/callback
  ```

  GitHub compares it with what the backend sends: by default it must match **exactly**. `localhost` and `127.0.0.1` are different, as are ports.
- The provider is `back/src/oauth/providers/github.provider.ts`.


## Step by step

### 1. Register an OAuth app

Open **[Register a new OAuth application](https://github.com/settings/applications/new)**. The same page through the menus: your profile picture > **Settings** > **Developer settings** > **OAuth apps** > **New OAuth App** (the button says **Register a new application** if you have never created one). The list of your apps is at **[github.com/settings/developers](https://github.com/settings/developers)**.

Fill in:

| Field | Value |
|---|---|
| **Application name** | `AREA` (users see it when they accept). Only use public information: no internal URLs |
| **Homepage URL** | The frontend's address, for example `http://localhost:5173`. It is only informative |
| **Application description** | Optional, shown to users |
| **Authorization callback URL** | `http://localhost:8080/oauth/github/callback`. Up to 10 callback URLs can be registered (**Add callback URL**): add one per environment |
| **Enable Device Flow** | Leave **unchecked**, we don't use it |
| **Expire user access tokens** | Shown only on some apps. See [Tokens](#tokens-expiring-or-not). Leave it as it is |

Click **Register application**.

GitHub's guide: [Creating an OAuth app](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/creating-an-oauth-app).

### 2. Generate a client secret

You land on the app's page, which shows the **Client ID** (about 20 characters). Click **Generate a new client secret** and copy it.

### 3. Put the values in the .env

In `back/.env`:

```
GITHUB_CLIENT_ID=<the client id>
GITHUB_CLIENT_SECRET=<the client secret>
```

### 4. Try it

1. `GET /oauth/providers` (with a user's token): `github` must be listed with `"enabled": true`.
2. `POST /oauth/github/start` returns `{ "authorizationUrl": "https://github.com/login/oauth/authorize?..." }`. Open it in a browser.
3. GitHub asks you to authorize the app with the requested permissions. Accept.
4. The browser lands on `OAUTH_RESULT_REDIRECT_URL?provider=github&status=ok`. `GET /oauth/providers` now shows the connection, with your GitHub login as its name.

On `status=error`, read the backend log: `docker compose logs back | grep -iE "oauth"`. See [adding_a_provider.md](./adding_a_provider.md#debugging).


## Scopes

The provider asks for:

| Scope | What GitHub says it grants |
|---|---|
| `read:user` | "access to read a user's profile data" (used to show which account is connected) |
| `repo` | "full access to public and private repositories including read and write access to code, commit statuses, repository invitations, collaborators, deployment statuses, and repository webhooks", and to manage organization-owned resources |

`repo` is broad. GitHub's OAuth apps have no smaller scope for issues and pull requests: those need `repo` too. Other scopes that workflows may need later (add them to `scopes` in `github.provider.ts`; connected users must then connect again):

- `workflow`: add and update GitHub Actions workflow files
- `notifications`: read notifications, mark them as read
- `user:email`: read the user's email addresses

Users can **edit the scopes** on the authorization page, so a connection may get less than requested. The `scopes` column of the connection stores what GitHub actually granted.

Reference: [Scopes for OAuth apps](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/scopes-for-oauth-apps).


## Tokens: expiring or not

GitHub has two kinds of OAuth app tokens, and **both work with our code**:

| | Expiring | Not expiring |
|---|---|---|
| Access token lasts | 8 hours | no expiry |
| Refresh token | yes, valid 6 months **without use**, replaced at every refresh | none |
| Where it comes from | an app with **Expire user access tokens** enabled | an older app, or one with that option unchecked |


What the backend does:
- **Expiring:** before using a token that is about to expire, `getAccessToken` refreshes it, safely even when several workflows ask at once. The new refresh token replaces the old one (the old one stops working at first use).
- **Refresh refused:** GitHub answers `bad_refresh_token` when the refresh token is expired or already used. The connection then becomes `needs_reconnect` and workflows using it pause until the user connects again. (Before this was handled, such a connection would have stayed `active` and retried forever.)
- A refresh token unused for 6 months expires: a user whose workflows never run must connect again.


## Organizations

If the user's repositories belong to an **organization**, the organization may restrict third-party OAuth apps (this is **enabled by default for newly created organizations**). Then:

- an organization member can't authorize AREA for the organization's resources until an **organization owner approves it**; members can request approval and owners are notified;
- the connection can succeed (the user's own repositories work) while the organization's repositories stay out of reach.


## Limits

- **Rate limit:** 5,000 API requests per hour **per user**, shared by all of that user's tokens (OAuth, personal access tokens...). All workflows of one user share it.
- **Tokens:** at most 10 tokens per user, app and scope combination (older ones are revoked when exceeded), and at most 10 tokens created per hour: reconnecting many times in a row triggers a new authorization prompt.
- **Authorization code:** valid 10 minutes, single use.
- **Cost:** none of the pages we read mention a fee for OAuth apps or for calling the API within these limits.

References: [Authorizing OAuth apps](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/authorizing-oauth-apps), [Rate limits](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api).


## Troubleshooting

| Symptom | Likely cause |
|---|---|
| `github` shown as disabled | The values aren't in `back/.env`: not saved, put in `.env.example` by mistake, or the container wasn't recreated. Use the check in [step 3](#3-put-the-values-in-the-env) |
| GitHub page: *The redirect_uri is not associated with this application* (`redirect_uri_mismatch`) | The callback URL registered in the app doesn't match `OAUTH_REDIRECT_BASE_URL` + `/oauth/github/callback`. Check `localhost` vs `127.0.0.1`, the port, `http` vs `https`, a trailing slash |
| Log: `incorrect_client_credentials` | Wrong client id or secret, a secret from another app, or the `.env` change not applied |
| Log: `Not Found` from the token endpoint | The client id doesn't exist: a typo in `GITHUB_CLIENT_ID` |
| Log: `bad_verification_code` | The code was used twice (page reloaded) or is older than 10 minutes. Start again with a new `POST /oauth/github/start` |
| Log: `unexpected "iss" (issuer) response parameter value` | The issuer in `github.provider.ts` isn't `https://github.com/login/oauth`. GitHub adds this `iss` parameter to the callback (not mentioned in the pages we read, but we saw it) |
| `reason=invalid_state` | The attempt expired (10 minutes), was already used, or the database was reset in between (`docker compose down -v` deletes the pending attempts) |
| Connection `needs_reconnect` | GitHub refused the refresh token ([Tokens](#tokens-expiring-or-not)), or the user revoked the app. The user connects again |
| Repository of an organization not reachable | The organization restricts OAuth apps: an owner must approve AREA ([Organizations](#organizations)) |

To stop an app from having access (as a user): [github.com/settings/applications](https://github.com/settings/applications) lists the authorized OAuth apps, each with a *Revoke* option.


## All the links

GitHub settings:
- [Register a new OAuth application](https://github.com/settings/applications/new)
- [Developer settings](https://github.com/settings/developers) (your OAuth apps, client secrets)
- [Authorized OAuth apps](https://github.com/settings/applications) (as a user, to revoke)

GitHub's documentation:
- [Creating an OAuth app](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/creating-an-oauth-app)
- [Authorizing OAuth apps](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/authorizing-oauth-apps) (flow, parameters, token expiry, limits)
- [Scopes for OAuth apps](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/scopes-for-oauth-apps)
- [Differences between GitHub Apps and OAuth apps](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/differences-between-github-apps-and-oauth-apps)
- [About OAuth app access restrictions](https://docs.github.com/en/organizations/managing-oauth-access-to-your-organizations-data/about-oauth-app-access-restrictions)
- [Rate limits for the REST API](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api)
- [GitHub's authorization server metadata](https://github.com/login/oauth/.well-known/openid-configuration) (where the provider's issuer comes from)

