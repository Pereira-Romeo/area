# Setting up the Outlook provider (Microsoft)

How to get the `OUTLOOK_CLIENT_ID` and `OUTLOOK_CLIENT_SECRET` that enable the `outlook` provider, so workflows can send emails from an Outlook / Microsoft 365 account.

Table of contents:
1. **[Before you start](#before-you-start)**
2. **[Step by step](#step-by-step)**
    1. **[Register the application](#1-register-the-application)**
    2. **[Add the redirect URI](#2-add-the-redirect-uri)**
    3. **[Create a client secret](#3-create-a-client-secret)**
    4. **[Put the values in the .env](#4-put-the-values-in-the-env)**
    5. **[Try it](#5-try-it)**
3. **[Who can connect: the tenant](#who-can-connect-the-tenant)**
4. **[Limits you will run into](#limits-you-will-run-into)**
5. **[Is it free?](#is-it-free)**
6. **[Troubleshooting](#troubleshooting)**
7. **[All the links](#all-the-links)**


## Before you start

- You need a Microsoft account that can open the [Microsoft Entra admin center](https://entra.microsoft.com) (Azure's identity service, where applications are registered). A work or school account works. For a personal account, see [Is it free?](#is-it-free).
- Decide the backend's public address: it is `OAUTH_REDIRECT_BASE_URL` in `back/.env` (default `http://localhost:8080`). The redirect URI you give Microsoft is that address followed by `/oauth/outlook/callback`:

  ```
  http://localhost:8080/oauth/outlook/callback
  ```

  Microsoft compares it **exactly**, case included.
- The provider is written in `back/src/oauth/providers/outlook.provider.ts`. By itself it requests `offline_access` (without it Microsoft gives no refresh token) and `User.Read` (to read who connected). The `outlook` service (`back/src/connectors/outlook/index.ts`) adds `Mail.Send`; it is asked when the front starts the connection with `{ "services": ["outlook"] }` (the complete list of ticked services).
- The provider is `oauth2`, not `oidc`, even though the planned services list says OpenID Connect: with the `common` tenant the ID token's issuer contains the tenant of whoever signs in, so it can't be checked against one fixed value. The account is read from Microsoft Graph (`/me`) instead *(this reasoning comes from how the v2.0 endpoint is built, not from a page we read)*.


## Step by step

### 1. Register the application

1. Open **[App registrations](https://entra.microsoft.com/#view/Microsoft_AAD_RegisteredApps/ApplicationsListBlade)** and click **New registration**.
2. **Name**: for example `area` (shown to users on the consent screen).
3. **Supported account types**: choose **Any Entra ID Tenant + Personal Microsoft accounts** ("for multitenant apps that support both organizational and personal Microsoft accounts"). The other options are *Single tenant only*, *Multiple Entra ID tenants* and *Personal accounts only*. Whatever you choose must match `OUTLOOK_TENANT`, see [the tenant](#who-can-connect-the-tenant).
4. **Redirect URI**: platform **Web**, and the address from above. You can also add it in the next step.
5. Click **Register**. On the overview page, copy the **Application (client) ID**: it is `OUTLOOK_CLIENT_ID`.

Microsoft's guide: [Register an application](https://learn.microsoft.com/en-us/entra/identity-platform/quickstart-register-app). Once registered, the app already has the `User.Read` permission, so there is nothing to add under *API permissions*. `Mail.Send` is asked at connection time.

### 2. Add the redirect URI

(Skip if you did it at registration.) **Manage > Authentication > Add a platform > Web**, and enter the redirect URI. Add one per environment (local, deployed...).

Microsoft's rules ([Redirect URI restrictions](https://learn.microsoft.com/en-us/entra/identity-platform/reply-url)):
- they must start with `https`, except for `localhost` where `http` is supported *for local development only*;
- they are case sensitive and limited to 256 characters;
- query parameters and wildcards are not allowed for apps that accept personal accounts;
- Microsoft recommends `127.0.0.1` over `localhost`, but we send exactly what `OAUTH_REDIRECT_BASE_URL` says, so register that same host.

If the portal refuses an `http://localhost` address typed in the text box, that page says to edit the app's **Manifest** instead (the `replyUrlsWithType` list) *(reported by the page, not tried)*.

### 3. Create a client secret

1. **Manage > Certificates & secrets > Client secrets > New client secret**. Give it a description and an expiry.
2. Copy the secret's **Value** right away, not its *Secret ID*. The portal only shows the value once.
3. Note the expiry date: when it passes, every token request fails with `invalid_client` until a new secret is put in the `.env`. Microsoft recommends certificates over secrets for best security, which the backend doesn't support.

### 4. Put the values in the .env

In `back/.env`:

```
OUTLOOK_CLIENT_ID=<the application (client) id>
OUTLOOK_CLIENT_SECRET=<the secret's value>
OUTLOOK_TENANT=            #optional, default common
```

### 5. Try it

1. `GET /oauth/providers` (with a user's token): `outlook` must be listed with `"enabled": true`.
2. `POST /oauth/outlook/start` with the body `{ "services": ["outlook"] }` returns `{ "authorizationUrl": "https://login.microsoftonline.com/common/oauth2/v2.0/authorize?..." }`. Open it in a browser.
3. Sign in and accept the permissions: keep access to your data (that is `offline_access`), read your profile, and send mail as you.
4. The browser lands on `OAUTH_RESULT_REDIRECT_URL?provider=outlook&status=ok`. `GET /oauth/providers` now shows the connection with the account's email as its name, and `scopes` listing what was granted.

If the browser lands on `status=error`, read the backend log: `docker compose logs back | grep -iE "oauth"`. See [adding a provider](./adding_an_oauth_or_oidc_provider.md#debugging).


## Who can connect: the tenant

`OUTLOOK_TENANT` is the part of Microsoft's address after `login.microsoftonline.com/`. Microsoft lists `common`, `organizations`, `consumers` and a directory (tenant) id as the possible values. What each one allows is **not stated** on the page we read; from memory:

| Value | Who can sign in | Matching "Supported account types" |
|---|---|---|
| `common` (default) | work/school **and** personal accounts | Any Entra ID Tenant + Personal Microsoft accounts |
| `organizations` | work/school accounts only | Multiple Entra ID tenants |
| `consumers` | personal accounts only | Personal accounts only |
| a tenant id | accounts of that one directory | Single tenant only |

A mismatch between this value and the registration shows up as an error on Microsoft's sign-in page (see [Troubleshooting](#troubleshooting)).


## Limits you will run into

| Limit | What happens | Source |
|---|---|---|
| **Refresh tokens last 90 days** for a confidential client and member users, and Microsoft may revoke them at any time | Microsoft refuses the refresh token, the connection becomes `needs_reconnect` and workflows pause until the user connects again | [Refresh tokens](https://learn.microsoft.com/en-us/entra/identity-platform/refresh-tokens) |
| **Refresh tokens rotate**: each use returns a new one | Handled: the backend refreshes under a row lock and stores the new token | same page |
| `sendMail` answers **202 Accepted** without a body | It only says Microsoft accepted the message, not that it was delivered. The reaction therefore has no outputs | [user: sendMail](https://learn.microsoft.com/en-us/graph/api/user-sendmail?view=graph-rest-1.0) |
| **Sending limits of the mailbox** | Sends fail once reached. The sendMail page gives no numbers and points to the Exchange Online limits | [Exchange Online limits](https://learn.microsoft.com/en-us/office365/servicedescriptions/exchange-online-service-description/exchange-online-limits) |
| **Throttling** by Microsoft Graph | Answers `429`, mapped to `RateLimited` (the executor waits `Retry-After`) | [Graph throttling](https://learn.microsoft.com/en-us/graph/throttling-limits) |
| **Admin consent in some organizations** | A work account whose directory restricts user consent can't accept `Mail.Send` until an admin approves the app. Whether it applies by default is *not stated* | [Scopes and permissions](https://learn.microsoft.com/en-us/entra/identity-platform/scopes-oidc) |


## Is it free?

We did **not find a price** on the pages we read: registering an app, the secret and the Graph calls above are not billed there. What we can't say from them:
- whether a **personal** Microsoft account (no organization) can open the Entra admin center without creating a directory first;
- whether sending needs a licence: Graph's `sendMail` acts on the connected user's mailbox, which exists because of their own Outlook account or Microsoft 365 licence.

Check [Microsoft Entra pricing](https://www.microsoft.com/security/business/microsoft-entra-pricing) before the demo if this matters.


## Troubleshooting

| Symptom | Likely cause |
|---|---|
| Microsoft page: `AADSTS50011` "reply URL does not match" | The redirect URI in the registration doesn't match what the backend sends (`OAUTH_REDIRECT_BASE_URL` + `/oauth/outlook/callback`): host, port, scheme |
| Microsoft page: the account type isn't allowed for this app | `OUTLOOK_TENANT` or the *Supported account types* don't match the account that signs in, see [the tenant](#who-can-connect-the-tenant) |
| Microsoft page asks for admin approval | The organization restricts user consent, see [Limits](#limits-you-will-run-into) |
| Redirect with `reason=exchange_failed` | The log has Microsoft's reason. `invalid_client`: wrong id, the secret's *Secret ID* used instead of its *Value*, an expired secret, or `.env` not reloaded ([step 4](#4-put-the-values-in-the-env)) |
| Redirect with `reason=account_failed` | The call to Graph `/me` failed: the `User.Read` permission was refused |
| Connected, but `needs_reconnect` after a while | The refresh token expired or was revoked, see [Limits](#limits-you-will-run-into) |
| No refresh token (connection dies after an hour) | `offline_access` wasn't granted. It is in the provider's scopes: check the granted `scopes` in `GET /oauth/providers` |
| Run fails as `ReauthRequired`, "missing permissions: Mail.Send" | The user connected without the `outlook` service selected. Connect again with `{ "services": ["outlook"] }` |
| Sending fails with `403` | The account can't send (no mailbox, a restricted organization) or `Mail.Send` isn't granted |


## All the links

- [Entra admin center, App registrations](https://entra.microsoft.com/#view/Microsoft_AAD_RegisteredApps/ApplicationsListBlade)
- [Register an application](https://learn.microsoft.com/en-us/entra/identity-platform/quickstart-register-app)
- [Redirect URI restrictions](https://learn.microsoft.com/en-us/entra/identity-platform/reply-url)
- [OAuth 2.0 authorization code flow](https://learn.microsoft.com/en-us/entra/identity-platform/v2-oauth2-auth-code-flow) (endpoints, PKCE, client secret)
- [Scopes and permissions](https://learn.microsoft.com/en-us/entra/identity-platform/scopes-oidc), [Refresh tokens](https://learn.microsoft.com/en-us/entra/identity-platform/refresh-tokens)
- [user: sendMail](https://learn.microsoft.com/en-us/graph/api/user-sendmail?view=graph-rest-1.0), [Graph throttling](https://learn.microsoft.com/en-us/graph/throttling-limits), [Exchange Online limits](https://learn.microsoft.com/en-us/office365/servicedescriptions/exchange-online-service-description/exchange-online-limits)
