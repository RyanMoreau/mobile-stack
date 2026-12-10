import { ApiErrorResponse, HealthResponse, VersionCheckResponse } from "@mobile-stack/contracts";
import { afterAll, describe, expect, it } from "vitest";
import { createTestApp } from "#test/helpers/test-app";

const t = createTestApp();
afterAll(() => t.close());

describe("system routes", () => {
  it("reports database health", async () => {
    const res = await t.app.request("/health");
    expect(res.status).toBe(200);
    expect(HealthResponse.parse(await res.json()).checks.database).toBe("ok");
  });

  it("propagates a request id", async () => {
    const res = await t.app.request("/health", {
      headers: { "x-request-id": "test-request-0001" },
    });
    expect(res.headers.get("x-request-id")).toBe("test-request-0001");
  });

  it("answers version checks", async () => {
    const res = await t.app.request("/v1/version-check?platform=ios&build=9");
    expect(VersionCheckResponse.parse(await res.json())).toEqual({
      apiVersion: "v1",
      status: "update_required",
      minimumSupportedBuild: 10,
    });
  });

  it("returns validation_failed for bad queries", async () => {
    const res = await t.app.request("/v1/version-check?platform=tv&build=x");
    expect(res.status).toBe(400);
    const body = ApiErrorResponse.parse(await res.json());
    expect(body.error.code).toBe("validation_failed");
  });

  it("blocks outdated builds with 426 but keeps version-check reachable", async () => {
    const headers = { "x-app-version": "0.1.0", "x-app-build": "3", "x-app-platform": "ios" };
    const blocked = await t.app.request("/v1/me", { headers });
    expect(blocked.status).toBe(426);
    const body = ApiErrorResponse.parse(await blocked.json());
    expect(body.error).toMatchObject({ code: "update_required", minimumSupportedBuild: 10 });

    const check = await t.app.request("/v1/version-check?platform=ios&build=3", { headers });
    expect(check.status).toBe(200);
  });

  it("returns a structured 404", async () => {
    const res = await t.app.request("/nope");
    expect(res.status).toBe(404);
    expect(ApiErrorResponse.parse(await res.json()).error.code).toBe("not_found");
  });
});
