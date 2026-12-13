import { HttpErrorResponse } from '@angular/common/http';

/**
 * Every failed API call reaches callers as an ApiError (the error interceptor converts
 * HttpErrorResponse). Fields mirror the backend's error body
 * `{ success: false, message, code?, errors?, traceId? }`; `message` is the server's message.
 */
export class ApiError extends Error {
  constructor(
    /** HTTP status; 0 when the server could not be reached. */
    readonly status: number,
    /** Human-readable message from the server, safe to show to the user. */
    message: string,
    /** Machine-readable error code, e.g. "TodoItem.AlreadyCompleted". */
    readonly code: string | undefined,
    /** Correlates with the server log. Show it to the user for 5xx so they can report it. */
    readonly traceId: string | undefined,
    /** Validation errors per field (400), keyed by the server's field name. */
    readonly fieldErrors: Readonly<Record<string, readonly string[]>>,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  static fromHttp(response: HttpErrorResponse): ApiError {
    const body: unknown = response.error;
    const wrapper = isRecord(body) ? body : {};
    const text = (key: string): string | undefined =>
      typeof wrapper[key] === 'string' ? wrapper[key] : undefined;
    const message =
      text('message') ??
      (response.status === 0
        ? 'The server could not be reached.'
        : response.statusText || 'Request failed.');
    return new ApiError(
      response.status,
      message,
      text('code'),
      text('traceId'),
      fieldErrorsOf(wrapper),
    );
  }
}

function fieldErrorsOf(wrapper: Record<string, unknown>): Record<string, string[]> {
  const errors = wrapper['errors'];
  if (!isRecord(errors)) return {};
  const result: Record<string, string[]> = {};
  for (const [field, messages] of Object.entries(errors)) {
    if (Array.isArray(messages)) result[field] = messages.filter((m) => typeof m === 'string');
  }
  return result;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
