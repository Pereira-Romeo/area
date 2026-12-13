import type { OidcProvider } from "./oauth-provider.js";

//setup at https://console.cloud.google.com :
//  1. create a project and enable the "Gmail API" (APIs & Services > Library)
//  2. OAuth consent screen: user type External, add the scope gmail.send, add your Google accounts as test users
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
    scopes: ["email", "https://www.googleapis.com/auth/gmail.send"],
    extraAuthorizationParams: {
      access_type: "offline", //without it google gives no refresh token
      prompt: "consent", //google only gives the refresh token at the first consent, this asks again every time
      include_granted_scopes: "true" //scopes added later (calendar, drive...) accumulate instead of replacing the earlier ones
    },
    accountFromClaims: (claims) => ({
      id: String(claims.sub),
      name: String(claims.email ?? claims.sub)
    })
  };
}
