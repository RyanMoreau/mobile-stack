import { describe, expect, it } from "vitest";
import { loadConfig } from "#src/config/env";

const base = {
  DATABASE_URL: "postgres://u:p@localhost:5432/db",
  BETTER_AUTH_SECRET: "x".repeat(32),
  BETTER_AUTH_URL: "http://localhost:3000",
};

describe("loadConfig", () => {
  it("applies defaults", () => {
    const config = loadConfig(base);
    expect(config.port).toBe(3000);
    expect(config.auth.appScheme).toBe("mobilestack");
    expect(config.versionPolicy.minimumSupportedBuild).toEqual({ ios: 0, android: 0, web: 0 });
  });

  it("fails fast with readable errors", () => {
    expect(() => loadConfig({ ...base, BETTER_AUTH_SECRET: "short" })).toThrow(
      /BETTER_AUTH_SECRET/,
    );
  });

  it("refuses development secrets in production", () => {
    expect(() =>
      loadConfig({
        ...base,
        NODE_ENV: "production",
        BETTER_AUTH_SECRET: `dev-only-${"x".repeat(32)}`,
      }),
    ).toThrow(/production/);
  });

  it("enables LISTEN/NOTIFY job wake-ups by default and allows turning them off", () => {
    expect(loadConfig(base).jobs.listenNotify).toBe(true);
    expect(loadConfig({ ...base, JOBS_LISTEN_NOTIFY: "false" }).jobs.listenNotify).toBe(false);
  });

  it("parses trusted origins lists", () => {
    expect(
      loadConfig({ ...base, TRUSTED_ORIGINS: "http://a.test, http://b.test," }).auth.trustedOrigins,
    ).toEqual(["http://a.test", "http://b.test"]);
  });
});
