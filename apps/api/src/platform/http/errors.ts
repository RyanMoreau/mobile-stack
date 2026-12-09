import type { ApiError, GenericErrorCode, ValidationIssue } from "@mobile-stack/contracts";
import type { Context } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import type { AppEnv } from "./app-env";

const STATUS: Record<GenericErrorCode, ContentfulStatusCode> = {
  bad_request: 400,
  validation_failed: 400,
  unauthorized: 401,
  forbidden: 403,
  not_found: 404,
  conflict: 409,
  rate_limited: 429,
  internal: 500,
};

/** Throw from use cases/routes to produce a structured error envelope. */
export class HttpError extends Error {
  constructor(
    readonly code: GenericErrorCode,
    message: string,
    readonly issues?: ValidationIssue[],
  ) {
    super(message);
    this.name = "HttpError";
  }

  get status(): ContentfulStatusCode {
    return STATUS[this.code];
  }
}

export function errorBody(c: Context<AppEnv>, error: ApiError): { error: ApiError } {
  return { error: { ...error, requestId: c.get("requestId") } };
}

export function jsonError(
  c: Context<AppEnv>,
  code: GenericErrorCode,
  message: string,
  issues?: ValidationIssue[],
) {
  return c.json(errorBody(c, { code, message, ...(issues ? { issues } : {}) }), STATUS[code]);
}
