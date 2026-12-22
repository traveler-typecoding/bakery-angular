import { HttpErrorResponse } from '@angular/common/http';

/**
 * Turns a failed API call into a message for the user. The backend answers
 * errors with {"error": "...", "request_id": "..."}: 4xx messages are meant to
 * be shown as they are; for 5xx the request ID is added so it can be quoted.
 */
export function apiErrorMessage(
  err: unknown,
  fallback = 'Something went wrong. Please try again.',
): string {
  if (!(err instanceof HttpErrorResponse)) {
    return fallback;
  }
  if (err.status === 0) {
    return 'Cannot reach the server. Please try again.';
  }
  const body = (err.error ?? {}) as { error?: unknown; request_id?: unknown };
  if (err.status >= 500) {
    const id = typeof body.request_id === 'string' ? ` (request ID ${body.request_id})` : '';
    return `Server error. Please try again${id}.`;
  }
  return typeof body.error === 'string' && body.error ? sentence(body.error) : fallback;
}

function sentence(text: string): string {
  const s = text.charAt(0).toUpperCase() + text.slice(1);
  return /[.!?]$/.test(s) ? s : `${s}.`;
}
