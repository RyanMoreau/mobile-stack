import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { apiPackageVersion } from "../../src/version";

describe("apiPackageVersion", () => {
  it("is read from apps/api/package.json", () => {
    const pkg = JSON.parse(
      readFileSync(new URL("../../package.json", import.meta.url), "utf8"),
    ) as { version: string };
    expect(apiPackageVersion).toBe(pkg.version);
    expect(apiPackageVersion).toMatch(/^\d+\.\d+\.\d+(-[\w.]+)?$/);
  });
});
