/**
 * Thrown when a Constructor agent request returns a non-2xx response.
 *
 * `status` is the HTTP status code, so callers can act on the kind of failure instead of
 * parsing the message. A 422 means the request itself was rejected as unsuitable, a 429
 * means rate limiting, and anything 500 or above means the service failed and a retry may
 * succeed. This is the error that arrives in `CioPiaRenderProps.error` when a request fails.
 */
export class AgentRequestError extends Error {
  readonly status: number;

  /** The API's id for the failed request. Send it to Constructor support when reporting it. */
  readonly traceId?: string;

  constructor(status: number, traceId?: string) {
    super(`Request failed with status ${status}`);
    this.name = 'AgentRequestError';
    this.status = status;
    if (traceId) this.traceId = traceId;
  }
}

/** The JS client rejects a non-2xx reply with a plain Error carrying `status`: give it this class. */
export function toRequestError(err: unknown, fallbackMessage: string): Error {
  const { status, trace_id: traceId } = (err ?? {}) as { status?: unknown; trace_id?: unknown };
  if (typeof status === 'number') {
    return new AgentRequestError(status, typeof traceId === 'string' ? traceId : undefined);
  }
  return err instanceof Error ? err : new Error(fallbackMessage);
}
