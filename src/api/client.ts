/**
 * The only way to call the backend. Same origin, so the HttpOnly session cookie
 * goes with every call. There is never a token in JavaScript.
 */
import createClient from "openapi-fetch";
import { toApiError } from "@/lib/errors";
import type { paths } from "./schema.gen";

export const api = createClient<paths>({
  baseUrl: "",
  credentials: "same-origin",
  // The backend refuses writes without this header (CSRF guard).
  headers: { "X-Requested-With": "logsheet" },
});

/**
 * Returns `data` from an openapi-fetch result, or throws an ApiError.
 * Use it in every react-query hook.
 */
export async function unwrap<T>(
  call: Promise<{ data?: T; error?: unknown; response: Response }>,
): Promise<T> {
  const { data, error, response } = await call;
  if (!response.ok) throw toApiError(response.status, error);
  return data as T;
}
