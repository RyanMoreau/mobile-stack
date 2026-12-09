import { z } from "zod";

/**
 * Headers every first-party client sends (ADR-015). Headers are informational for
 * compatibility policy only — they are NOT a security boundary.
 */
export const ClientHeaders = {
  appVersion: "x-app-version",
  appBuild: "x-app-build",
  platform: "x-app-platform",
} as const;

export const ClientPlatform = z.enum(["ios", "android", "web"]);
export type ClientPlatform = z.infer<typeof ClientPlatform>;

export const ClientInfo = z.object({
  appVersion: z.string().min(1).max(32),
  build: z.coerce.number().int().nonnegative(),
  platform: ClientPlatform,
});
export type ClientInfo = z.infer<typeof ClientInfo>;

export function toClientHeaders(info: ClientInfo): Record<string, string> {
  return {
    [ClientHeaders.appVersion]: info.appVersion,
    [ClientHeaders.appBuild]: String(info.build),
    [ClientHeaders.platform]: info.platform,
  };
}
