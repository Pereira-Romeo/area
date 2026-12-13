import type { OidcProvider } from "./oauth-provider.js";

//setup at https://console.cloud.google.com :
//  1. create a project and enable the "Gmail API" and the "Google Calendar API" (APIs & Services > Library)
//  2. OAuth consent screen: user type External, add the scopes gmail.send and calendar.events, add your Google accounts as test users
//  3. Credentials > Create credentials > OAuth client ID > "Web application"
//       Authorized redirect URI: <OAUTH_REDIRECT_BASE_URL>/oauth/google/callback   (ex: http://localhost:8080/oauth/google/callback)
//  4. put the Client ID and Client secret in GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET.
//
//endpoints and issuer come from https://accounts.google.com/.well-known/openid-configuration
export function googleProvider(config: {
  clientId?: string;
  clientSecret?: string;
}): OidcProvider {
  return {
    kind: "oidc",
    enabled: Boolean(config.clientId && config.clientSecret),
    id: "google",
    displayName: "Google",
    issuer: "https://accounts.google.com",
    authorizationEndpoint: "https://accounts.google.com/o/oauth2/v2/auth",
    tokenEndpoint: "https://oauth2.googleapis.com/token",
    userinfoEndpoint: "https://openidconnect.googleapis.com/v1/userinfo",
    clientId: config.clientId ?? "",
    clientSecret: config.clientSecret ?? "",
    //only what identifies the account. The permissions to act (gmail.send, calendar.events...) are asked by the services that need them:
    //the front passes the services to POST /oauth/google/start, see the scopes in back/src/connectors/google/index.ts
    scopes: ["email"],
    //no include_granted_scopes: every request lists the complete wanted scopes, so a service can be deactivated by asking for fewer
    extraAuthorizationParams: {
      access_type: "offline", //without it google gives no refresh token
      prompt: "consent" //google only gives the refresh token at the first consent, this asks again every time
    },
    accountFromClaims: (claims) => ({
      id: String(claims.sub),
      name: String(claims.email ?? claims.sub)
    })
  };
}
