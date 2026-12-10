import { ClientHeaders, ClientInfo } from "@mobile-stack/contracts";
import type { ErrorHandler, MiddlewareHandler, NotFoundHandler } from "hono";
import type { Logger } from "#src/platform/logging/logger";
import type { AppEnv } from "./app-env";
import { HttpError, jsonError } from "./errors";

const REQUEST_ID = /^[A-Za-z0-9._-]{8,128}$/;

/** Correlation id: accept a well-formed inbound x-request-id, otherwise mint one. */
export function requestContext(logger: Logger): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const inbound = c.req.header("x-request-id");
    const requestId = inbound && REQUEST_ID.test(inbound) ? inbound : crypto.randomUUID();
    c.set("requestId", requestId);
    c.set("logger", logger.child({ requestId }));
    c.header("x-request-id", requestId);
    const started = performance.now();
    await next();
    c.get("logger").info("request", {
      method: c.req.method,
      path: c.req.path,
      status: c.res.status,
      durationMs: Math.round(performance.now() - started),
    });
  };
}

/** Parse optional client headers (ADR-015). Malformed headers are ignored, not rejected. */
export function clientInfo(): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const parsed = ClientInfo.safeParse({
      appVersion: c.req.header(ClientHeaders.appVersion),
      build: c.req.header(ClientHeaders.appBuild),
      platform: c.req.header(ClientHeaders.platform),
    });
    c.set("clientInfo", parsed.success ? parsed.data : undefined);
    await next();
  };
}

export const notFound: NotFoundHandler<AppEnv> = (c) =>
  jsonError(c, "not_found", "Route not found");

export const onError: ErrorHandler<AppEnv> = (err, c) => {
  if (err instanceof HttpError) return jsonError(c, err.code, err.message, err.issues);
  c.get("logger")?.error("unhandled error", { error: err });
  return jsonError(c, "internal", "Internal server error");
};
