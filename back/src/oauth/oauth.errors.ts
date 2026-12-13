//errors for code that needs a token without an HTTP request (workflow engine, workers): not tied to HTTP status codes.

export class ConnectionNotFoundError extends Error {
  constructor(userId: number, provider: string) {
    super(`User ${userId} has no ${provider} connection`);
    this.name = "ConnectionNotFoundError";
  }
}

//the connection exists but holds no token (identity-only, ex: steam): use getConnection() to read the user's id instead
export class ConnectionHasNoTokenError extends Error {
  constructor(userId: number, provider: string) {
    super(`The ${provider} connection of user ${userId} has no access token`);
    this.name = "ConnectionHasNoTokenError";
  }
}

//the provider exists but the server has no credentials for it (ex: GITHUB_CLIENT_ID removed from the .env after users connected)
export class ProviderDisabledError extends Error {
  constructor(provider: string) {
    super(`The ${provider} provider is not configured on this server`);
    this.name = "ProviderDisabledError";
  }
}

//permanent: the user must go through the connection flow again. Workflows using this connection should be paused.
export class ReconnectRequiredError extends Error {
  constructor(userId: number, provider: string, reason: string) {
    super(`User ${userId} must reconnect ${provider}: ${reason}`);
    this.name = "ReconnectRequiredError";
  }
}

//the connection is fine but the user didn't grant everything a service needs (ex: connected before the service existed).
//same remedy as a revoked connection: connect again. Extends ReconnectRequiredError so every caller already handles it.
export class MissingScopesError extends ReconnectRequiredError {
  constructor(userId: number, provider: string, missing: string[]) {
    super(userId, provider, `missing permissions: ${missing.join(", ")}`);
    this.name = "MissingScopesError";
  }
}
