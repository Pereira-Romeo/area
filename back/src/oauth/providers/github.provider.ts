import type { OAuth2Provider } from "./oauth-provider.js";

//setup, once, at https://github.com/settings/developers -> "OAuth Apps" -> "New OAuth App":
//  Homepage URL:               the front address
//  Authorization callback URL: <OAUTH_REDIRECT_BASE_URL>/oauth/github/callback   (ex: http://localhost:8080/oauth/github/callback)
//then put the Client ID and a generated Client secret in GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET.
//github OAuth app tokens don't expire and have no refresh token.
export function githubProvider(config: {
  clientId?: string;
  clientSecret?: string;
}): OAuth2Provider {
  return {
    //without both values github is still listed, but can't be connected
    kind: "oauth2",
    issuer: "https://github.com/login/oauth", //sent back as the "iss" parameter of the callback, see https://github.com/login/oauth/.well-known/openid-configuration
    enabled: Boolean(config.clientId && config.clientSecret),
    id: "github",
    displayName: "GitHub",
    authorizationEndpoint: "https://github.com/login/oauth/authorize",
    tokenEndpoint: "https://github.com/login/oauth/access_token",
    clientId: config.clientId ?? "",
    clientSecret: config.clientSecret ?? "",
    scopes: ["read:user", "repo"],
    async fetchAccount(accessToken) {
      const response = await fetch("https://api.github.com/user", {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: "application/vnd.github+json",
          "X-GitHub-Api-Version": "2022-11-28",
          "User-Agent": "area-backend" //github rejects requests without one
        }
      });
      if (!response.ok)
        throw new Error(`github /user answered ${response.status}`);
      const user = (await response.json()) as { id: number; login: string };
      return { id: String(user.id), name: user.login };
    }
  };
}
