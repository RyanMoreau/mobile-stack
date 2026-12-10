import { describe, expect, it } from "vitest";
import { createJsonLogger, formatLine, redact, scrubString } from "#src/platform/logging/logger";

const verificationUrl =
  // Fake, deliberately JWT-shaped fixture used to prove redaction works.
  "http://localhost:3000/api/auth/verify-email?token=eyJhbGciOiJIUzI1NiJ9.eyJlbWFpbCI6ImFAYi5jIn0.c2lnbmF0dXJlLXNpZw&callbackURL=mobilestack%3A%2F%2F"; // pragma: allowlist secret

const leaks = (text: string) =>
  ["eyJhbGciOiJIUzI1NiJ9", "s3cr3t", "abc.def", "hunter2", "c2lnbmF0dXJl"].filter((s) =>
    text.includes(s),
  );

describe("finding 4: redaction", () => {
  it("masks sensitive keys at any depth", () => {
    expect(
      redact({ email: "a@b.c", password: "x", nested: { Authorization: "Bearer y", cookie: "z" } }),
    ).toEqual({
      email: "a@b.c",
      password: "[redacted]",
      nested: { Authorization: "[redacted]", cookie: "[redacted]" },
    });
  });

  it("scrubs verification URLs, bearer tokens, cookies and URL credentials inside strings", () => {
    const text = scrubString(
      `open ${verificationUrl} | Authorization: Bearer s3cr3t | Cookie: better-auth.session_token=abc.def; Path=/ | postgres://app:hunter2@db:5432/x`,
    );
    expect(leaks(text)).toEqual([]);
    expect(text).toContain("verify-email?token=[redacted]");
  });

  it("redacts free-text fields such as an email job body", () => {
    const line = formatLine("info", "email", {
      payload: { to: "a@example.test", text: `Verify: ${verificationUrl}` },
    });
    expect(leaks(line)).toEqual([]);
  });

  it("scrubs Error messages, stacks and causes", () => {
    const cause = new Error(`upstream rejected ${verificationUrl}`);
    const error = new Error("send failed: Bearer s3cr3t", { cause });
    const line = formatLine("error", "boom", { error });
    expect(leaks(line)).toEqual([]);
    expect(JSON.parse(line).error.cause.message).toContain("token=[redacted]");
  });

  it("handles circular references without throwing", () => {
    const a: Record<string, unknown> = { name: "a" };
    a.self = a;
    expect(() => formatLine("info", "x", { a })).not.toThrow();
    expect(JSON.parse(formatLine("info", "x", { a })).a.self).toBe("[circular]");
  });

  it("fails closed beyond the depth limit (never returns raw nested data)", () => {
    let deep: Record<string, unknown> = { password: "hunter2", note: `see ${verificationUrl}` };
    for (let i = 0; i < 20; i++) deep = { level: deep };
    const line = formatLine("info", "deep", { deep });
    expect(leaks(line)).toEqual([]);
    expect(line).toContain("[truncated]");
  });

  it("survives hostile objects (throwing getters, BigInt, functions)", () => {
    const hostile = Object.defineProperty({}, "boom", {
      enumerable: true,
      get() {
        throw new Error("getter exploded");
      },
    });
    const line = formatLine("info", "x", { hostile, big: 10n, fn: () => 1 });
    expect(JSON.parse(line)).toMatchObject({
      hostile: { boom: "[unreadable]" },
      big: "10",
      fn: "[function]",
    });
  });

  it("scrubs the log message itself", () => {
    expect(leaks(formatLine("info", `visiting ${verificationUrl}`, {}))).toEqual([]);
  });
});

describe("createJsonLogger", () => {
  it("writes structured lines with inherited fields and respects level", () => {
    const lines: string[] = [];
    const logger = createJsonLogger({ level: "info", write: (l) => lines.push(l) }).child({
      requestId: "r1",
    });
    logger.debug("hidden");
    logger.info("hello", { token: "secret" });
    expect(lines).toHaveLength(1);
    expect(JSON.parse(lines[0] ?? "")).toMatchObject({
      level: "info",
      msg: "hello",
      requestId: "r1",
      token: "[redacted]",
    });
  });

  it("never throws even if the sink throws", () => {
    const logger = createJsonLogger({
      write: () => {
        throw new Error("disk full");
      },
    });
    expect(() => logger.error("x")).not.toThrow();
  });
});
