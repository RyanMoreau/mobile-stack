import { describe, expect, it } from "vitest";
import { evaluateClient } from "../../src/modules/system/version-policy";

const policy = { minimumSupportedBuild: { ios: 10, android: 5, web: 0 } };

describe("evaluateClient", () => {
  it("requires an update below the platform minimum", () => {
    expect(evaluateClient(policy, { platform: "ios", build: 9 })).toEqual({
      status: "update_required",
      minimumSupportedBuild: 10,
    });
  });

  it("supports builds at or above the minimum", () => {
    expect(evaluateClient(policy, { platform: "ios", build: 10 }).status).toBe("supported");
    expect(evaluateClient(policy, { platform: "android", build: 6 }).status).toBe("supported");
  });
});
