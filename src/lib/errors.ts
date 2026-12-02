/** One way to read and show API errors. */

export type FieldError = { field: string; message: string };

/** Thrown for any failed API call. */
export class ApiError extends Error {
  status: number;
  fieldErrors: FieldError[];

  constructor(status: number, message: string, fieldErrors: FieldError[] = []) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

/** Builds an ApiError from a status and an error body (or nothing). */
export function toApiError(status: number, body: unknown): ApiError {
  if (body && typeof body === "object") {
    const b = body as { message?: unknown; errors?: unknown };
    const message = typeof b.message === "string" && b.message ? b.message : defaultMessage(status);
    const fields = Array.isArray(b.errors)
      ? b.errors.filter(
          (e): e is FieldError =>
            !!e && typeof e === "object" && typeof (e as FieldError).field === "string",
        )
      : [];
    return new ApiError(status, message, fields);
  }
  return new ApiError(status, defaultMessage(status));
}

function defaultMessage(status: number): string {
  if (status === 0) return "Connection lost. Please check that the server is running.";
  if (status === 401) return "Please log in.";
  if (status === 403) return "You are not allowed to do this.";
  if (status === 404) return "Not found.";
  if (status >= 500) return "Something went wrong on the server.";
  return `Request failed (${status}).`;
}

/** A message for a toast or an error box, from any thrown value. */
export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof TypeError) return defaultMessage(0); // fetch could not reach the server
  if (err instanceof Error) return err.message;
  return "Something went wrong.";
}

/**
 * Puts backend field errors on a react-hook-form form.
 * Returns true if at least one field error was set.
 */
export function applyFieldErrors(
  err: unknown,
  setError: (name: never, error: { type: string; message: string }) => void,
  knownFields: readonly string[],
): boolean {
  if (!(err instanceof ApiError)) return false;
  let any = false;
  for (const fe of err.fieldErrors) {
    if (knownFields.includes(fe.field)) {
      setError(fe.field as never, { type: "server", message: fe.message });
      any = true;
    }
  }
  return any;
}
