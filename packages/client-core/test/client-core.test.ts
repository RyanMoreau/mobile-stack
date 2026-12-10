import { snapshot } from "valtio/vanilla";
import { describe, expect, it } from "vitest";
import { ApiRequestError, createClientCore, queryKeys, shouldRetry } from "#src/index";
import { FakeAuthGateway, fakeFetch, platform, user } from "./fakes";

function setup(routes: Parameters<typeof fakeFetch>[0]) {
  const auth = new FakeAuthGateway();
  const net = fakeFetch(routes);
  const core = createClientCore({
    apiBaseUrl: "http://api.test",
    auth,
    platform,
    fetch: net.fetch,
  });
  return { core, auth, net };
}

const meRoute = (req: Request) =>
  req.headers.get("cookie")
    ? Response.json({ user })
    : Response.json({ error: { code: "unauthorized", message: "no" } }, { status: 401 });

describe("SessionViewModel", () => {
  it("restores to signedOut on 401", async () => {
    const { core } = setup({ "GET /v1/me": meRoute });
    await core.session.restore();
    expect(snapshot(core.session.state).status).toBe("signedOut");
  });

  it("signs in, sends client + auth headers, and caches the user in Query only", async () => {
    const { core, net } = setup({ "GET /v1/me": meRoute });
    expect(await core.session.signIn({ email: user.email, password: "anything" })).toBe(true);
    expect(core.session.state.status).toBe("signedIn");
    expect(core.queryClient.getQueryData(queryKeys.currentUser())).toEqual(user);
    expect(Object.keys(core.session.state)).not.toContain("user");

    const req = net.requests.at(-1);
    expect(req?.headers.get("x-app-platform")).toBe("ios");
    expect(req?.headers.get("x-app-build")).toBe("5");
    expect(req?.headers.get("cookie")).toBe("session=fake");
  });

  it("validates input before calling the gateway", async () => {
    const { core, auth } = setup({});
    expect(await core.session.signIn({ email: "nope", password: "" })).toBe(false);
    expect(core.session.state.error?.code).toBe("invalid_input");
    expect(auth.calls).toEqual([]);
  });

  it("surfaces gateway failures", async () => {
    const { core, auth } = setup({});
    auth.nextResult = { ok: false, code: "email_not_verified", message: "Verify first" };
    await core.session.signIn({ email: user.email, password: "x" });
    expect(core.session.state).toMatchObject({
      pending: false,
      error: { code: "email_not_verified" },
    });
  });

  it("signals verification after sign-up", async () => {
    const { core } = setup({});
    await core.session.signUp({ name: "P", email: user.email, password: "long-enough-password" });
    expect(core.session.state.notice).toBe("verification_sent");
  });

  it("clears cached account data on sign-out", async () => {
    const { core } = setup({ "GET /v1/me": meRoute });
    await core.session.signIn({ email: user.email, password: "x" });
    await core.session.signOut();
    expect(core.queryClient.getQueryData(queryKeys.currentUser())).toBeUndefined();
    expect(core.session.state.status).toBe("signedOut");
  });
});

describe("AppUpdateViewModel", () => {
  it("flips to update_required when any request returns 426", async () => {
    const { core } = setup({
      "GET /v1/me": () =>
        Response.json(
          { error: { code: "update_required", message: "update", minimumSupportedBuild: 9 } },
          { status: 426 },
        ),
    });
    await expect(core.session.restore()).rejects.toBeInstanceOf(ApiRequestError);
    expect(snapshot(core.appUpdate.state)).toEqual({
      status: "update_required",
      minimumSupportedBuild: 9,
    });
  });

  it("runs explicit version checks", async () => {
    const { core, net } = setup({
      "GET /v1/version-check": () =>
        Response.json({ apiVersion: "v1", status: "supported", minimumSupportedBuild: 1 }),
    });
    await core.appUpdate.check();
    expect(core.appUpdate.state.status).toBe("supported");
    expect(new URL(net.requests[0]?.url ?? "").searchParams.get("build")).toBe("5");
  });
});

describe("shouldRetry", () => {
  it("never retries client errors and caps transient retries", () => {
    const clientError = new ApiRequestError(404, { code: "not_found", message: "x" });
    expect(shouldRetry(0, clientError)).toBe(false);
    expect(shouldRetry(0, new TypeError("network"))).toBe(true);
    expect(shouldRetry(3, new TypeError("network"))).toBe(false);
    expect(shouldRetry(0, new ApiRequestError(503, { code: "internal", message: "x" }))).toBe(true);
    expect(shouldRetry(0, new Error("contract violation"))).toBe(false);
  });
});

describe("response validation", () => {
  it("rejects success bodies that violate the contract", async () => {
    const { core } = setup({ "GET /v1/me": () => Response.json({ user: { id: 1 } }) });
    await expect(core.session.restore()).rejects.toThrow();
  });
});
