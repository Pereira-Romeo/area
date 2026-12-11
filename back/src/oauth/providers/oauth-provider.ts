//everything the generic OAuth code needs to know about one third party service.
//to add a service: create <name>.provider.ts returning one of these, then add it in oauth-provider.registry.ts.
//two kinds are supported, both are the OAuth 2.0 authorization code flow with PKCE:
//  oauth2: the service only gives access tokens. The connected account is looked up with a call to its API (fetchAccount).
//  oidc:   OpenID Connect = the same flow + an ID token. The account comes from the ID token claims (and optionally the userinfo endpoint).
//          tokens are stored too, so the connection can serve both as an identity and as API access.
interface OAuthProviderBase {
  //false when the server has no credentials for this service (see the .env). It is still listed, so the front can show it greyed out.
  //a disabled provider can't start a connection, and its credential fields are empty.
  enabled: boolean;
  id: string; //used in the routes (/oauth/<id>/start) and stored in the database, never change it afterwards
  displayName: string;
  authorizationEndpoint: string;
  tokenEndpoint: string;
  clientId: string;
  clientSecret: string;
  scopes: string[]; //can be empty for services without scopes: the scope parameter is then left out of the request
  //how we authenticate to the token endpoint. Default "post" (credentials in the request body).
  //  basic:     HTTP Basic header, credentials url-encoded as RFC 6749 asks
  //  basic_raw: HTTP Basic header, credentials NOT url-encoded. For services that reject the encoded form when the secret has special characters.
  clientAuth?: "post" | "basic" | "basic_raw";
  //added to the authorization url, ex: google needs { access_type: "offline", prompt: "consent" } to give a refresh token
  extraAuthorizationParams?: Record<string, string>;
  //added to every token request (code exchange and refresh), ex: some services need { audience: "..." } or { deployment_id: "..." }
  extraTokenParams?: Record<string, string>;
  //only for tests against a local mock provider: allows http endpoints
  allowInsecureHttp?: boolean;
}

export interface OAuth2Provider extends OAuthProviderBase {
  kind: "oauth2";
  //the authorization server's issuer identifier. Some services add it to the callback as an "iss" parameter (RFC 9207, github does),
  //and it is checked against this value to refuse answers coming from another server. Default: the origin of authorizationEndpoint,
  //which is wrong when the issuer has a path (ex: https://github.com/login/oauth).
  issuer?: string;
  //asks the service who owns the access token, so the user can see which account is connected
  fetchAccount(accessToken: string): Promise<{ id: string; name: string }>;
}

export interface OidcProvider extends OAuthProviderBase {
  kind: "oidc";
  //must be exactly the "iss" claim of the ID tokens the provider issues (it is checked)
  issuer: string;
  //when set, the userinfo endpoint is called and its claims are merged into the ID token's (for names that aren't in the ID token)
  userinfoEndpoint?: string;
  //picks the account out of the claims. Default: id = sub, name = first of preferred_username, display_name, name, email, sub
  accountFromClaims?(claims: Record<string, unknown>): {
    id: string;
    name: string;
  };
}

export type OAuthProvider = OAuth2Provider | OidcProvider;
