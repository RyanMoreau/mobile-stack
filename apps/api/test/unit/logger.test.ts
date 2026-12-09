import { describe, expect, it } from "vitest";
import { createJsonLogger, redact } from "../../src/platform/logging/logger";

describe("redact", () => {
  it("masks sensitive keys at any depth", () => {
    expect(
      redact({ email: "a@b.c", password: "x", nested: { Authorization: "Bearer y", cookie: "z" } }),
    ).toEqual({
      email: "a@b.c",
      password: "[redacted]",
      nested: { Authorization: "[redacted]", cookie: "[redacted]" },
    });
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
    const first = lines[0];
    expect(first).toBeDefined();
    expect(JSON.parse(first ?? "")).toMatchObject({
      level: "info",
      msg: "hello",
      requestId: "r1",
      token: "[redacted]",
    });
  });
});
