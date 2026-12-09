import {
  API_VERSION,
  type HealthResponse,
  VersionCheckQuery,
  type VersionCheckResponse,
} from "@mobile-stack/contracts";
import { Hono } from "hono";
import type { AppEnv } from "../../platform/http/app-env";
import { validate } from "../../platform/http/validation";
import { evaluateClient, type VersionPolicy } from "./version-policy";

export interface HealthProbe {
  database(): Promise<boolean>;
}

export function healthRoutes(probe: HealthProbe) {
  return new Hono<AppEnv>().get("/health", async (c) => {
    const dbOk = await probe.database().catch(() => false);
    const body: HealthResponse = {
      status: dbOk ? "ok" : "degraded",
      checks: { database: dbOk ? "ok" : "error" },
    };
    return c.json(body, dbOk ? 200 : 503);
  });
}

/** Always reachable, even for unsupported builds (ADR-015). */
export function versionCheckRoutes(policy: VersionPolicy) {
  return new Hono<AppEnv>().get("/version-check", validate("query", VersionCheckQuery), (c) => {
    const query = c.req.valid("query");
    const decision = evaluateClient(policy, query);
    return c.json({ apiVersion: API_VERSION, ...decision } satisfies VersionCheckResponse, 200);
  });
}
