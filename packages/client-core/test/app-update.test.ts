import { MutationObserver } from "@tanstack/query-core";
import { describe, expect, it } from "vitest";
import { ApiRequestError, createClientCore } from "#src/index";
import { deferred, FakeAuthGateway, fakeFetch, platform, updateRequired } from "./fakes";

const supported = () =>
  Response.json({ apiVersion: "v1", status: "supported", minimumSupportedBuild: 1 });

function setup(routes: Parameters<typeof fakeFetch>[0]) {
  const net = fakeFetch(routes);
  const core = createClientCore({
    apiBaseUrl: "http://api.test",
    auth: new FakeAuthGateway(),
    platform,
    fetch: net.fetch,
  });
  return { core, net };
}

describe("finding 7: update-required state cannot be cleared by stale results", () => {
  it("an in-flight check that started earlier does not overwrite a newer 426", async () => {
    const gate = deferred<void>();
    const { core } = setup({
      "GET /v1/version-check": async () => {
        await gate.promise;
        return supported();
      },
      "GET /v1/me": () => updateRequired(9),
    });
    const checking = core.appUpdate.check();
    await core.session.restore().catch(() => undefined); // 426 arrives meanwhile
    expect(core.appUpdate.state.status).toBe("update_required");
    gate.resolve();
    await checking;
    expect(core.appUpdate.state).toEqual({ status: "update_required", minimumSupportedBuild: 9 });
  });

  it("a cached 'supported' result never clears update_required", async () => {
    const { core } = setup({
      "GET /v1/version-check": supported,
      "GET /v1/me": () => updateRequired(9),
    });
    await core.appUpdate.check(); // caches 'supported'
    await core.session.restore().catch(() => undefined);
    await core.appUpdate.check(); // served from cache
    expect(core.appUpdate.state.status).toBe("update_required");
  });

  it("only an explicit fresh revalidation clears update_required", async () => {
    let minimum = 9;
    const { core, net } = setup({
      "GET /v1/version-check": () =>
        minimum > 5
          ? Response.json({
              apiVersion: "v1",
              status: "update_required",
              minimumSupportedBuild: minimum,
            })
          : supported(),
    });
    await core.appUpdate.check();
    expect(core.appUpdate.state.status).toBe("update_required");
    minimum = 1; // server policy rolled back
    const before = net.requests.length;
    await core.appUpdate.revalidate();
    expect(net.requests.length).toBe(before + 1); // bypassed the cache
    expect(core.appUpdate.state.status).toBe("supported");
  });

  it("a revalidation overtaken by a newer 426 keeps update_required", async () => {
    const gate = deferred<void>();
    const { core } = setup({
      "GET /v1/version-check": async () => {
        await gate.promise;
        return supported();
      },
      "GET /v1/me": () => updateRequired(12),
    });
    core.appUpdate.markUpdateRequired(9);
    const revalidating = core.appUpdate.revalidate();
    await core.session.restore().catch(() => undefined);
    gate.resolve();
    await revalidating;
    expect(core.appUpdate.state).toEqual({ status: "update_required", minimumSupportedBuild: 12 });
  });

  it("revalidate issues a new request instead of reusing an in-flight one (review 2)", async () => {
    const gate = deferred<void>();
    let calls = 0;
    const { core } = setup({
      "GET /v1/version-check": async () => {
        calls += 1;
        if (calls === 1) {
          await gate.promise; // old request, started before the 426: would say "supported"
          return supported();
        }
        return Response.json({
          apiVersion: "v1",
          status: "update_required",
          minimumSupportedBuild: 12,
        });
      },
      "GET /v1/me": () => updateRequired(12),
    });
    const oldCheck = core.appUpdate.check();
    await core.session.restore().catch(() => undefined); // 426 arrives while the old check is in flight
    const revalidating = core.appUpdate.revalidate();
    gate.resolve();
    await Promise.all([oldCheck, revalidating]);
    expect(calls).toBe(2);
    expect(core.appUpdate.state).toEqual({ status: "update_required", minimumSupportedBuild: 12 });
  });

  it("426 from a mutation activates the gate", async () => {
    const { core } = setup({});
    const observer = new MutationObserver(core.queryClient, {
      mutationFn: async () => {
        throw new ApiRequestError(426, {
          code: "update_required",
          message: "update",
          minimumSupportedBuild: 7,
        });
      },
    });
    await observer.mutate().catch(() => undefined);
    expect(core.appUpdate.state).toEqual({ status: "update_required", minimumSupportedBuild: 7 });
  });
});
