import { Hono } from "hono";
import { cors } from "hono/cors";
import type { AppConfig } from "./config/env";
import { accountRoutes } from "./modules/account/routes";
import type { Auth } from "./modules/auth/auth";
import { loadSession } from "./modules/auth/session";
import { enforceClientVersion } from "./modules/system/enforce-client-version";
import { type HealthProbe, healthRoutes, versionCheckRoutes } from "./modules/system/routes";
import type { AppEnv } from "./platform/http/app-env";
import { clientInfo, notFound, onError, requestContext } from "./platform/http/middleware";
import type { Logger } from "./platform/logging/logger";

export interface AppDeps {
  config: Pick<AppConfig, "auth" | "versionPolicy">;
  logger: Logger;
  auth: Auth;
  health: HealthProbe;
}

/**
 * HTTP composition (ADR-008, ADR-009). Pure wiring over injected dependencies: no env
 * reads, no runtime-specific APIs. Entrypoints build deps; tests inject their own.
 */
export function createApp({ config, logger, auth, health }: AppDeps) {
  const policy = config.versionPolicy;
  const webOrigins = config.auth.trustedOrigins.filter((o) => /^https?:\/\//.test(o));

  const app = new Hono<AppEnv>();
  app.use(requestContext(logger));
  app.use(clientInfo());
  app.notFound(notFound);
  app.onError(onError);

  if (webOrigins.length > 0) {
    app.use("/api/auth/*", cors({ origin: webOrigins, credentials: true }));
  }
  app.on(["GET", "POST"], "/api/auth/*", (c) => auth.handler(c.req.raw));

  const routes = app
    .route("/", healthRoutes(health))
    // Registered before enforcement so outdated clients can always learn they must update.
    .route("/v1", versionCheckRoutes(policy))
    .use("/v1/*", enforceClientVersion(policy))
    .use("/v1/*", loadSession(auth))
    .route("/v1", accountRoutes());

  return routes;
}

/** The only API export clients may consume, and only as a type (ADR-008). */
export type AppType = ReturnType<typeof createApp>;
