import { type ApiError, ApiErrorResponse } from "@mobile-stack/contracts";
import type { z } from "zod";

/** A non-2xx API response, parsed into the shared error contract (ADR-007). */
export class ApiRequestError extends Error {
  constructor(
    readonly status: number,
    readonly error: ApiError,
  ) {
    super(`${status} ${error.code}: ${error.message}`);
    this.name = "ApiRequestError";
  }

  get isUpdateRequired(): boolean {
    return this.error.code === "update_required";
  }
}

interface ResponseLike {
  ok: boolean;
  status: number;
  json(): Promise<unknown>;
}

/**
 * Validate a response at the trust boundary: success bodies against `schema`, failures
 * into `ApiRequestError`. Old clients thereby fail loudly instead of misreading data.
 */
export async function unwrap<S extends z.ZodType>(
  response: ResponseLike,
  schema: S,
): Promise<z.infer<S>> {
  const body = await response.json().catch(() => undefined);
  if (response.ok) return schema.parse(body);
  const parsed = ApiErrorResponse.safeParse(body);
  throw new ApiRequestError(
    response.status,
    parsed.success
      ? parsed.data.error
      : {
          code: response.status >= 500 ? "internal" : "bad_request",
          message: `HTTP ${response.status}`,
        },
  );
}
