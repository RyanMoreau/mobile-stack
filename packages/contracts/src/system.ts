import { z } from "zod";
import { ClientPlatform } from "./client-info";

export const HealthResponse = z.object({
  status: z.enum(["ok", "degraded"]),
  checks: z.object({ database: z.enum(["ok", "error"]) }),
});
export type HealthResponse = z.infer<typeof HealthResponse>;

export const VersionCheckQuery = z.object({
  platform: ClientPlatform,
  build: z.coerce.number().int().nonnegative(),
});
export type VersionCheckQuery = z.infer<typeof VersionCheckQuery>;

export const VersionCheckResponse = z.object({
  apiVersion: z.string(),
  status: z.enum(["supported", "update_required"]),
  minimumSupportedBuild: z.number().int().nonnegative(),
});
export type VersionCheckResponse = z.infer<typeof VersionCheckResponse>;
