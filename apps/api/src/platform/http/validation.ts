import { zValidator } from "@hono/zod-validator";
import type { ValidationTargets } from "hono";
import type { ZodType } from "zod";
import type { AppEnv } from "./app-env";
import { jsonError } from "./errors";

/** zValidator with the shared `validation_failed` envelope (ADR-007). */
export function validate<Target extends keyof ValidationTargets, Schema extends ZodType>(
  target: Target,
  schema: Schema,
) {
  return zValidator(target, schema, (result, c) => {
    if (!result.success) {
      const issues = result.error.issues.map((i) => ({
        path: i.path.filter((p): p is string | number => typeof p !== "symbol"),
        message: i.message,
      }));
      // biome-ignore lint/suspicious/noExplicitAny: hook context env is not generic over AppEnv
      return jsonError(c as any, "validation_failed", "Invalid request", issues);
    }
  });
}

export type { AppEnv };
