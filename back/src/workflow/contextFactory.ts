import type { ConnectorContext, ServiceDef } from "../sdk/types.js";
import { ConnectorError, Permanent, ReauthRequired, Transient } from "../sdk/errors.js";
import type { OAuthService } from "../oauth/oauth.service.js";
import { ConnectionHasNoTokenError, ConnectionNotFoundError, ReconnectRequiredError } from "../oauth/oauth.errors.js";

/** Maps the OAuth module's errors onto the connector error classes the executor understands. */
function toConnectorError(e: unknown): Error {
  if (e instanceof ConnectorError) return e;
  // user never connected, or the connection was revoked: needs the user to act
  if (
    e instanceof ConnectionNotFoundError ||
    e instanceof ReconnectRequiredError
  )
    return new ReauthRequired((e as Error).message);
  // identity-only connection used for a service that needs a token: a service definition bug
  if (e instanceof ConnectionHasNoTokenError)
    return new Permanent((e as Error).message);
  // anything else (network error during refresh, DB hiccup): safe to retry per OAuth module docs
  return new Transient(`token retrieval failed: ${(e as Error).message}`);
}

export function makeContextFactory(oauth: OAuthService) {
  return async (
    userId: number,
    auth: ServiceDef["auth"],
    signal: AbortSignal
  ): Promise<ConnectorContext> => {
    // network failures become Transient so withRetry can retry them; aborts pass through untouched
    const send = async (url: string, init: RequestInit): Promise<Response> => {
      try {
        return await fetch(url, { ...init, signal });
      } catch (e) {
        if (signal.aborted) throw e;
        throw new Transient(`network error: ${(e as Error).message}`);
      }
    };

    if (auth.type === "none")
      return {
        userId,
        signal,
        http: { fetch: (url, init) => send(url, init ?? {}) }
      };

    const { provider } = auth; // auth.scopes: checked against what the user granted
    return {
      userId,
      signal,
      http: {
        // The token is fetched per request, not once per run: a long run may outlive the token,
        // and getAccessToken refreshes it when needed.
        async fetch(url, init) {
          let token: string;
          try {
            token = await oauth.getAccessToken(userId, provider, auth.scopes);
          } catch (e) {
            throw toConnectorError(e);
          }
          const headers = new Headers(init?.headers);
          headers.set("Authorization", `Bearer ${token}`);
          const res = await send(url, { ...init, headers });

          if (res.status === 401) {
            // Token looked valid to us but the provider refuses it: revoked on their side.
            await oauth.markNeedsReconnect(
              userId,
              provider,
              `${provider} rejected the access token (401)`
            );
            throw new ReauthRequired(`${provider} rejected the access token`);
          }
          return res; // 403/404/429/5xx are mapped by assertOk() inside the connector
        }
      }
    };
  };
}
