import { describe, expect, it } from "vitest";
import { ApiError, ClientInfo, CursorPageQuery, SignUpInput, toClientHeaders } from "#src/index";

describe("ApiError", () => {
  it("discriminates update_required and requires minimumSupportedBuild", () => {
    const parsed = ApiError.parse({
      code: "update_required",
      message: "m",
      minimumSupportedBuild: 3,
    });
    expect(parsed.code === "update_required" && parsed.minimumSupportedBuild).toBe(3);
    expect(ApiError.safeParse({ code: "update_required", message: "m" }).success).toBe(false);
  });

  it("rejects unknown codes", () => {
    expect(ApiError.safeParse({ code: "teapot", message: "m" }).success).toBe(false);
  });
});

describe("ClientInfo", () => {
  it("round-trips through headers", () => {
    const info = { appVersion: "1.2.3", build: 7, platform: "ios" } as const;
    const headers = toClientHeaders(info);
    expect(
      ClientInfo.parse({
        appVersion: headers["x-app-version"],
        build: headers["x-app-build"],
        platform: headers["x-app-platform"],
      }),
    ).toEqual(info);
  });

  it("rejects unknown platforms", () => {
    expect(ClientInfo.safeParse({ appVersion: "1", build: 1, platform: "tv" }).success).toBe(false);
  });
});

describe("CursorPageQuery", () => {
  it("defaults and bounds limit", () => {
    expect(CursorPageQuery.parse({}).limit).toBe(20);
    expect(CursorPageQuery.safeParse({ limit: 500 }).success).toBe(false);
  });
});

describe("SignUpInput", () => {
  it("enforces the shared password policy", () => {
    expect(
      SignUpInput.safeParse({ name: "A", email: "a@example.test", password: "short" }).success,
    ).toBe(false);
    expect(
      SignUpInput.safeParse({ name: "A", email: "a@example.test", password: "long-enough-pass" })
        .success,
    ).toBe(true);
  });
});
