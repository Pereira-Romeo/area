// Error classes to be used for connector logic

export class ConnectorError extends Error {
  retryable = false;
}
// Requires user intervention
export class Permanent extends ConnectorError {}
// Will retry if failed (perhaps unreachable api when called, so it can retry after)
export class Transient extends ConnectorError {
  retryable = true;
}
// Will retry after delay
export class RateLimited extends Transient {
  constructor(
    msg: string,
    public retryAfterSec?: number
  ) {
    super(msg);
  }
}
// Expired OAuth2.0 tokens
export class ReauthRequired extends ConnectorError {}
