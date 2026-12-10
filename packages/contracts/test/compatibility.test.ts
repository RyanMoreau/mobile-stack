import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { z } from "zod";
import {
  ApiErrorResponse,
  CurrentUserResponse,
  HealthResponse,
  VersionCheckResponse,
} from "#src/index";

/**
 * Compatibility fixtures (ADR-007): payloads that shipped clients understand.
 * If one of these stops parsing, the change is breaking and needs a new API version.
 */
const fixtures: Array<[string, z.ZodType]> = [
  ["error-update-required.json", ApiErrorResponse],
  ["error-validation.json", ApiErrorResponse],
  ["version-check.json", VersionCheckResponse],
  ["current-user.json", CurrentUserResponse],
  ["health.json", HealthResponse],
];

describe("v1 compatibility fixtures", () => {
  it.each(fixtures)("%s still parses", (file, schema) => {
    const raw: unknown = JSON.parse(
      readFileSync(join(import.meta.dirname, "../fixtures/v1", file), "utf8"),
    );
    expect(schema.safeParse(raw).success).toBe(true);
  });
});
