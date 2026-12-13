import type { OAuth2Provider } from "./oauth-provider.js";

//setup, once, in the Microsoft Entra admin center (see doc/third_party_connections/outlook_provider_setup.md):
//  App registrations > New registration, supported account types "Any Entra ID Tenant + Personal Microsoft accounts",
//  Redirect URI (platform Web): <OAUTH_REDIRECT_BASE_URL>/oauth/outlook/callback   (ex: http://localhost:8080/oauth/outlook/callback)
//  Certificates & secrets > New client secret, then put the secret's *Value* in OUTLOOK_CLIENT_SECRET and the Application (client) ID in OUTLOOK_CLIENT_ID.
//
//kind oauth2 and not oidc on purpose: with the "common" tenant the ID token's issuer contains the tenant of whoever signs in
//(https://login.microsoftonline.com/<tenant id>/v2.0), so it can't be checked against a fixed value. The account is read from Microsoft Graph instead.
//scopes: offline_access is what makes Microsoft return a refresh token; User.Read is needed to read the account.
//the permission to send mail (Mail.Send) is asked by the outlook service, see back/src/connectors/outlook/index.ts
export function outlookProvider(config: {
  clientId?: string;
  clientSecret?: string;
  tenant?: string;
}): OAuth2Provider {
  const base = `https://login.microsoftonline.com/${encodeURIComponent(config.tenant ?? "common")}/oauth2/v2.0`;
  return {
    kind: "oauth2",
    enabled: Boolean(config.clientId && config.clientSecret),
    id: "outlook",
    displayName: "Outlook",
    authorizationEndpoint: `${base}/authorize`,
    tokenEndpoint: `${base}/token`,
    clientId: config.clientId ?? "",
    clientSecret: config.clientSecret ?? "",
    scopes: ["offline_access", "User.Read"],
    async fetchAccount(accessToken) {
      const response = await fetch(
        "https://graph.microsoft.com/v1.0/me?$select=id,displayName,mail,userPrincipalName",
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (!response.ok)
        throw new Error(`graph /me answered ${response.status}`);
      const user = (await response.json()) as {
        id: string;
        displayName?: string | null;
        mail?: string | null;
        userPrincipalName?: string | null;
      };
      //"mail" is empty for some accounts, the sign-in name always exists
      return {
        id: user.id,
        name: user.mail ?? user.userPrincipalName ?? user.displayName ?? user.id
      };
    }
  };
}
