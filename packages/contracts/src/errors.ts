import { z } from "zod";

/**
 * Structured error envelope returned by every non-2xx API response (ADR-007).
 * `code` is the stable, machine-readable discriminator; `message` is for logs/debugging
 * and must never contain secrets or internal identifiers.
 */
export const GenericErrorCode = z.enum([
  "bad_request",
  "validation_failed",
  "unauthorized",
  "forbidden",
  "not_found",
  "conflict",
  "rate_limited",
  "internal",
]);
export type GenericErrorCode = z.infer<typeof GenericErrorCode>;

export const ValidationIssue = z.object({
  path: z.array(z.union([z.string(), z.number()])),
  message: z.string(),
});
export type ValidationIssue = z.infer<typeof ValidationIssue>;

const errorBase = {
  message: z.string(),
  requestId: z.string().optional(),
};

export const GenericError = z.object({
  ...errorBase,
  code: GenericErrorCode,
  issues: z.array(ValidationIssue).optional(),
});

/** Returned with HTTP 426 when the calling native build is below the supported minimum (ADR-015). */
export const UpdateRequiredError = z.object({
  ...errorBase,
  code: z.literal("update_required"),
  minimumSupportedBuild: z.number().int().nonnegative(),
});

export const ApiError = z.discriminatedUnion("code", [GenericError, UpdateRequiredError]);
export type ApiError = z.infer<typeof ApiError>;
export type ApiErrorCode = ApiError["code"];

export const ApiErrorResponse = z.object({ error: ApiError });
export type ApiErrorResponse = z.infer<typeof ApiErrorResponse>;
