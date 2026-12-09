import type { MiddlewareHandler } from "hono";
import type { AppEnv } from "../../platform/http/app-env";
import { errorBody } from "../../platform/http/errors";
import { evaluateClient, type VersionPolicy } from "./version-policy";

/**
 * Reject requests from native builds below the supported minimum with a structured 426.
 * Requests without client headers pass: headers are not a security boundary (ADR-015).
 */
export function enforceClientVersion(policy: VersionPolicy): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const client = c.get("clientInfo");
    if (client) {
      const decision = evaluateClient(policy, client);
      if (decision.status === "update_required") {
        return c.json(
          errorBody(c, {
            code: "update_required",
            message: "This app version is no longer supported. Please update.",
            minimumSupportedBuild: decision.minimumSupportedBuild,
          }),
          426,
        );
      }
    }
    await next();
  };
}
