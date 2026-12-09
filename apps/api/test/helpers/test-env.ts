import { loadConfig } from "../../src/config/env";

export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? "postgres://app:app@localhost:54329/app_test";

/** Guard rail (ADR-016): integration tests must never point at a non-test database. */
export function assertTestDatabase(url: string): void {
  const name = new URL(url).pathname.slice(1);
  if (!/(^|_)test$/.test(name)) {
    throw new Error(
      `Refusing to run integration tests against database "${name}" (must end in _test)`,
    );
  }
}

export function testConfig() {
  return loadConfig({
    NODE_ENV: "test",
    DATABASE_URL: TEST_DATABASE_URL,
    BETTER_AUTH_SECRET: "test-secret-test-secret-test-secret-test",
    BETTER_AUTH_URL: "http://localhost:3000",
    AUTH_RATE_LIMIT_ENABLED: "false",
    MIN_SUPPORTED_BUILD_IOS: "10",
    MIN_SUPPORTED_BUILD_ANDROID: "0",
  });
}
