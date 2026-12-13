# Setting up the Google provider (Gmail)

How to get the `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` that enable the `google` provider, so workflows can send emails with Gmail (the `gmail` service) and create Google Calendar events (the `google_calendar` service).

Table of contents:
1. **[Before you start](#before-you-start)**
2. **[Step by step](#step-by-step)**
    1. **[Create a Google Cloud project](#1-create-a-google-cloud-project)**
    2. **[Enable the Gmail and Calendar APIs](#2-enable-the-gmail-and-calendar-apis)**
    3. **[Configure the consent screen](#3-configure-the-consent-screen)**
    4. **[Add yourself as a test user](#4-add-yourself-as-a-test-user)**
    5. **[Add the Gmail and Calendar scopes](#5-add-the-gmail-and-calendar-scopes)**
    6. **[Create the OAuth client](#6-create-the-oauth-client)**
    7. **[Put the values in the .env](#7-put-the-values-in-the-env)**
    8. **[Try it](#8-try-it)**
3. **[Limits you will run into](#limits-you-will-run-into)**
4. **[Is it free?](#is-it-free)**
5. **[Troubleshooting](#troubleshooting)**
6. **[All the links](#all-the-links)**

> [!NOTE]
> All Google services live on the same provider. The provider only asks for the basic `email` scope: each service (`back/src/connectors/google/`) lists the permissions it needs and they are asked when the front starts the connection with the ticked services, ex: `{ "services": ["gmail"] }` (see [adding a provider](./adding_an_oauth_or_oidc_provider.md#scopes-provider-and-services)). A new Google service therefore needs its API enabled here and its scope added to the consent screen, nothing else on the provider.


## Before you start

- You need a Google account. Create the project with the account that should own it.
- Decide the backend's public address: it is `OAUTH_REDIRECT_BASE_URL` in `back/.env` (default `http://localhost:8080`). The redirect URI you give Google is that address followed by `/oauth/google/callback`:

  ```
  http://localhost:8080/oauth/google/callback
  ```

  It must match **exactly** what the backend sends, character for character.
- The provider is written in `back/src/oauth/providers/google.provider.ts`. By itself it requests `openid` and `email`. The `gmail` service adds `https://www.googleapis.com/auth/gmail.send` (send email), the `google_calendar` service adds `https://www.googleapis.com/auth/calendar.events` (create events). A user can use one without granting the other.


## Step by step

### 1. Create a Google Cloud project

Open **[Create a project](https://console.cloud.google.com/projectcreate)**, give it a name (for example `area`), and create it. Make sure it is selected in the project picker at the top of the console afterwards.

Google's guide: [Create a Cloud project](https://developers.google.com/workspace/guides/create-project).

### 2. Enable the Gmail and Calendar APIs

Open **[Enable Gmail API](https://console.cloud.google.com/apis/enableflow;apiid=gmail.googleapis.com)** and click **Enable**. (The same thing through the menu: **APIs & Services > Library > Google Workspace > Gmail API > Enable**.)

Do the same for the **[Google Calendar API](https://console.cloud.google.com/apis/enableflow;apiid=calendar-json.googleapis.com)** *(link built from the API's name, not checked)*: **APIs & Services > Library > Google Calendar API > Enable**.

Without this step, the OAuth login works but every email or event fails (see [Troubleshooting](#troubleshooting)).

Google's guide: [Enable Google Workspace APIs](https://developers.google.com/workspace/guides/enable-apis).

### 3. Configure the consent screen

Open **[Google Auth platform > Branding](https://console.developers.google.com/auth/branding)**. If it says *Google Auth platform not configured yet*, click **Get Started** and fill in the wizard:

1. **App information**: an app name (the name users see when they accept) and a support email.
2. **Audience**: choose **External**. (Internal only works inside a Google Workspace organization.)
3. **Contact information**: an email address for notifications from Google.
4. **Finish**: accept the *Google API Services: User Data Policy* and click **Create**.

Google's guide: [Configure the OAuth consent screen](https://developers.google.com/workspace/guides/configure-oauth-consent).

### 4. Add yourself as a test user

While the app is in **Testing** status, only listed accounts can connect.

1. Open **[Audience](https://console.developers.google.com/auth/audience)**.
2. Under **Test users**, click **Add users**, enter the Google account(s) that will connect Gmail (yours, your teammates', the demo account), and **Save**.

### 5. Add the Gmail and Calendar scopes

1. Open **[Data Access](https://console.developers.google.com/auth/scopes)**.
2. Click **Add or Remove Scopes**, find `https://www.googleapis.com/auth/gmail.send` ("Send email on your behalf") and `https://www.googleapis.com/auth/calendar.events` ("View and edit events on all your calendars") and tick both. Paste the scope into the filter or the *manually add scopes* box if it is not in the list. `openid` and `email` are already covered by the basic ones.
3. **Save**.

`gmail.send` is a **sensitive** scope in Google's classification. `calendar.events` is probably sensitive too *(not checked in Google's scope list)*. See [Limits](#limits-you-will-run-into).

### 6. Create the OAuth client

1. Open **[Clients](https://console.developers.google.com/auth/clients)** and click **Create Client**.
2. **Application type**: **Web application**. Give it a name (only shown in the console).
3. Under **Authorized redirect URIs**, click **Add URI** and enter the callback address:

   ```
   http://localhost:8080/oauth/google/callback
   ```

   Add one URI per environment (local, deployed...). Do **not** add *Authorized JavaScript origins*: they are for browser-only apps.
4. Click **Create**.
5. Open the client's details and copy the **Client ID** and the **Client secret**. Google shows the secret on the client's details page.

Google allows `http://` redirect URIs for `localhost`, and requires `https://` for every other address.

Google's guide: [Create access credentials](https://developers.google.com/workspace/guides/create-credentials).

### 7. Put the values in the .env

In `back/.env`:

```
GOOGLE_CLIENT_ID=<the client id>
GOOGLE_CLIENT_SECRET=<the client secret>
```

### 8. Try it

1. `GET /oauth/providers` (with a user's token): `google` must be listed with `"enabled": true`.
2. `POST /oauth/google/start` with the body `{ "services": ["gmail", "google_calendar"] }` returns `{ "authorizationUrl": "https://accounts.google.com/o/oauth2/v2/auth?..." }`. Open it in a browser.
3. Sign in with a **test user**. Google shows a warning that the app isn't verified, because it is in Testing: continue (usually through *Advanced*). Accept the permissions to send email and manage calendar events.
4. The browser lands on `OAUTH_RESULT_REDIRECT_URL?provider=google&status=ok`. `GET /oauth/providers` now shows the connection with the account's email as its name.

If the browser lands on `status=error`, read the backend log: `docker compose logs back | grep -iE "oauth"`. See [adding_a_provider.md](./adding_a_provider.md#debugging).


## Limits you will run into

| Limit | What happens | Source |
|---|---|---|
| **Refresh tokens last 7 days in Testing.** Any scope beyond the basic identity ones (so `gmail.send`) is affected | After 7 days Google refuses the refresh token, the connection becomes `needs_reconnect` and workflows pause until the user connects again | [Manage App Audience](https://support.google.com/cloud/answer/15549945) |
| **100 test users** while in Testing | Others can't connect | same page |
| **Publishing removes the 7 day limit but needs verification.** Apps asking for sensitive or restricted scopes must complete Google's OAuth app verification | Until verified, users see an "unverified app" warning, and the app is capped at **100 new users in total over its lifetime** (can't be reset) | [OAuth app verification](https://support.google.com/cloud/answer/13463073), [Manage App Audience](https://support.google.com/cloud/answer/15549945) |
| `gmail.send` is **sensitive**, not restricted | The *security assessment* Google requires is described for **restricted** scopes (like `gmail.readonly`). The pages we read don't say it is needed for sensitive ones | [Gmail API scopes](https://developers.google.com/workspace/gmail/api/auth/scopes) |
| 500 recipients per email | Sending fails | [Gmail API quotas](https://developers.google.com/workspace/gmail/api/reference/quota) |
| Daily sending limits of the Gmail account | Sends fail once reached | [Workspace limits](https://knowledge.workspace.google.com/admin/gmail/gmail-sending-limits-in-google-workspace), [Gmail help](https://support.google.com/mail/answer/22839) |


## Is it free?

**Yes, at our usage.** As of Google's quota page (dated May 2026, read on the 13th dec 2026):

- The Gmail API is on the **Standard Tier**, which is "enabled by default at no cost for all new and existing Cloud projects" and "never produces charges on a Google Cloud bill".
- Creating a Cloud project, the OAuth consent screen and the OAuth client cost nothing.
- Limits on the free tier: **1,200,000 quota units per minute per project** and **6,000 per minute per user**. Sending an email (`users.messages.send`) costs **100 units**, so about **60 sends per minute per user** (our arithmetic). Exceeding it answers `403: User rate limit exceeded` (the Gmail service maps it to `RateLimited`).
- A **Scaled Tier** exists, with usage above daily allowances becoming billable **from April 1, 2027**. It is a separate, paid tier: we don't use it. A summary of Google's billing guide (we didn't read the guide itself) puts `messages.send` in the "Medium" bucket, at $0.20 per 1,000 requests beyond the allowance. Google's pricing may change: check the [quota page](https://developers.google.com/workspace/gmail/api/reference/quota) and the [pricing guide](https://developers.google.com/workspace/guides/quota-pricing).
- The app verification pages we read mention no fee.

Sending is also limited by the **Gmail account itself**, not by the API: Google Workspace accounts are limited to about 2,000 messages a day per user according to Google's Workspace page, and a regular Gmail account is stopped after roughly 500 emails a day according to its help page. Note that Google says sending limits "can change without notice". Whether API sends count toward them is not stated.


## Troubleshooting

| Symptom | Likely cause |
|---|---|
| Google page: `Error 400: redirect_uri_mismatch` | The redirect URI in the client doesn't match what the backend sends (`OAUTH_REDIRECT_BASE_URL` + `/oauth/google/callback`). Check `localhost` vs `127.0.0.1`, the port, `http` vs `https`, a trailing slash |
| Google page: `Error 403: access_denied` or "has not completed the verification process" | The Google account isn't in the **Test users** list ([step 4](#4-add-yourself-as-a-test-user)) |
| Redirect with `reason=exchange_failed` | The log has Google's reason. `invalid_client` / `unauthorized_client`: wrong id or secret, or `.env` not reloaded ([step 7](#7-put-the-values-in-the-env)). `unexpected "iss"...` or a JWT claim error: the issuer in `google.provider.ts` (`https://accounts.google.com`). Google's docs say its ID tokens use either that or `accounts.google.com` |
| Connected, but `needs_reconnect` a week later | The 7 day limit of the Testing status. Reconnect, or publish the app |
| No refresh token | The provider sends `access_type=offline` and `prompt=consent` to get one. If it still fails, remove the app at [myaccount.google.com/permissions](https://myaccount.google.com/permissions) and connect again |
| Sending fails with `403`, "Gmail API has not been used in project..." | The Gmail API isn't enabled in the project ([step 2](#2-enable-the-gmail-and-calendar-apis)) |
| Sending fails with `401` or "insufficient permission" | The user unticked a permission on the consent screen: they must reconnect and accept it |
| Run fails as `ReauthRequired`, "missing permissions: ...calendar.events" | The user connected without the `google_calendar` service ticked. Connect again with it in `services` (and the other ticked services too: the list is the complete wanted set) |
| Calendar fails with `403`, "Google Calendar API has not been used in project..." | The Calendar API isn't enabled in the project ([step 2](#2-enable-the-gmail-and-calendar-apis)) |


## All the links

Console:
- [Create a project](https://console.cloud.google.com/projectcreate)
- [Enable Gmail API](https://console.cloud.google.com/apis/enableflow;apiid=gmail.googleapis.com), [Enable Google Calendar API](https://console.cloud.google.com/apis/enableflow;apiid=calendar-json.googleapis.com)
- [Branding](https://console.developers.google.com/auth/branding), [Audience](https://console.developers.google.com/auth/audience), [Data Access](https://console.developers.google.com/auth/scopes), [Clients](https://console.developers.google.com/auth/clients)
- [Third-party access to your Google account](https://myaccount.google.com/permissions) (to remove the app and consent again)

Google's documentation:
- [Create a Cloud project](https://developers.google.com/workspace/guides/create-project), [Enable APIs](https://developers.google.com/workspace/guides/enable-apis), [Configure the OAuth consent screen](https://developers.google.com/workspace/guides/configure-oauth-consent), [Create access credentials](https://developers.google.com/workspace/guides/create-credentials)
- [Manage App Audience](https://support.google.com/cloud/answer/15549945), [OAuth app verification](https://support.google.com/cloud/answer/13463073)
- [Gmail API scopes](https://developers.google.com/workspace/gmail/api/auth/scopes), [Sending email](https://developers.google.com/workspace/gmail/api/guides/sending), [Gmail API quotas](https://developers.google.com/workspace/gmail/api/reference/quota), [pricing tiers](https://developers.google.com/workspace/guides/quota-pricing)
- [Google's OpenID configuration](https://accounts.google.com/.well-known/openid-configuration) (where the provider's endpoints and issuer come from)

