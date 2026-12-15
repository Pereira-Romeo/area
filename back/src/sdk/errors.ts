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

// Map errors to exceptions that are executor readable
export async function assertOk(res: Response): Promise<Response> {
  if (res.ok) return res;
  const body = (await res.text()).slice(0, 300);
  if (res.status === 429)
    throw new RateLimited(
      `429: ${body}`,
      Number(res.headers.get("retry-after")) || undefined
    );
  if (res.status >= 500) throw new Transient(`${res.status}: ${body}`);
  throw new Permanent(`${res.status}: ${body}`); // 400, 403 (scopes), 404, ...
}
