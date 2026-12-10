import { MutationObserver } from "@tanstack/query-core";
import { describe, expect, it } from "vitest";
import { createClientCore, currentUserQuery, queryKeys } from "#src/index";
import { deferred, FakeAuthGateway, fakeFetch, platform, unauthorized, user } from "./fakes";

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

const meWhenCookie = (req: Request) =>
  req.headers.get("cookie") ? Response.json({ user }) : unauthorized();
const settle = () => new Promise((r) => setTimeout(r, 0));

describe("finding 2: session restore validates against the server", () => {
  it("ignores fresh cached user data and asks the server", async () => {
    const { core, net } = setup({ "GET /v1/me": unauthorized });
    core.queryClient.setQueryData(queryKeys.currentUser(), user); // fresh cache says "signed in"
    await core.session.restore();
    expect(core.session.state.status).toBe("signedOut");
    expect(net.requests).toHaveLength(1);
    expect(core.queryClient.getQueryData(queryKeys.currentUser())).toBeUndefined();
  });

  it("treats a 401 as signed out and forgets local credentials", async () => {
    const { core, auth } = setup({ "GET /v1/me": unauthorized });
    auth.storedCookie = "session=expired";
    await core.session.restore();
    expect(core.session.state.status).toBe("signedOut");
    expect(auth.storedCookie).toBeNull();
  });

  it("distinguishes connectivity failures from authentication failures", async () => {
    const offline = setup({
      "GET /v1/me": () => {
        throw new TypeError("Network request failed");
      },
    });
    offline.auth.storedCookie = "session=valid";
    await offline.core.session.restore();
    expect(offline.core.session.state.status).toBe("unreachable");
    expect(offline.auth.storedCookie).toBe("session=valid"); // credentials kept for retry

    const serverDown = setup({ "GET /v1/me": () => new Response("{}", { status: 503 }) });
    await serverDown.core.session.restore();
    expect(serverDown.core.session.state.status).toBe("unreachable");
  });

  it("centrally signs out when any query returns 401 while signed in (expired session)", async () => {
    let expired = false;
    const { core, auth } = setup({
      "GET /v1/me": (req) => (expired ? unauthorized() : meWhenCookie(req)),
    });
    await core.session.signIn({ email: user.email, password: "x" });
    expect(core.session.state.status).toBe("signedIn");

    expired = true;
    await core.queryClient
      .fetchQuery({ ...currentUserQuery(core.api), staleTime: 0 })
      .catch(() => undefined);
    await settle();
    await core.session.restore(); // drain the serialized queue
    expect(core.session.state.status).toBe("signedOut");
    expect(auth.calls).toContain("forgetLocalSession");
    expect(core.queryClient.getQueryData(queryKeys.currentUser())).toBeUndefined();
  });

  it("centrally signs out when a mutation returns 401", async () => {
    let expired = false;
    const { core, auth } = setup({
      "GET /v1/me": (req) => (expired ? unauthorized() : meWhenCookie(req)),
    });
    await core.session.signIn({ email: user.email, password: "x" });
    expired = true;
    const observer = new MutationObserver(core.queryClient, {
      mutationFn: async () => core.api.v1.me.$get(),
    });
    await observer.mutate().catch(() => undefined);
    await settle();
    await core.session.restore();
    expect(core.session.state.status).toBe("signedOut");
    expect(auth.storedCookie).toBeNull();
  });

  it("a restore that resolves after sign-out cannot resurrect the session", async () => {
    const gate = deferred<void>();
    const { core } = setup({
      "GET /v1/me": async () => {
        await gate.promise;
        return Response.json({ user });
      },
    });
    const restoring = core.session.restore();
    const signingOut = core.session.signOut();
    gate.resolve();
    await Promise.all([restoring, signingOut]);
    expect(core.session.state.status).toBe("signedOut");
    expect(core.queryClient.getQueryData(queryKeys.currentUser())).toBeUndefined();
  });

  it("serializes concurrent sign-in and sign-out (last intent wins)", async () => {
    const { core } = setup({ "GET /v1/me": meWhenCookie });
    const signingIn = core.session.signIn({ email: user.email, password: "x" });
    const signingOut = core.session.signOut();
    await Promise.all([signingIn, signingOut]);
    expect(core.session.state.status).toBe("signedOut");
  });
});

describe("review 2: session generation guards against stale 401s", () => {
  it("a late 401 from the previous account does not sign out the next account", async () => {
    const gate = deferred<void>();
    let oldRequestInFlight = false;
    const { core } = setup({
      "GET /v1/me": async (req) => {
        if (req.headers.get("x-probe") === "old") {
          oldRequestInFlight = true;
          await gate.promise;
          return unauthorized(); // account A's session is gone by the time this returns
        }
        return meWhenCookie(req);
      },
    });
    await core.session.signIn({ email: user.email, password: "a" }); // account A
    const stale = core.api.v1.me.$get(undefined, { headers: { "x-probe": "old" } });
    await settle();
    expect(oldRequestInFlight).toBe(true);

    await core.session.signOut();
    await core.session.signIn({ email: "b@example.test", password: "b" }); // account B
    expect(core.session.state.status).toBe("signedIn");

    gate.resolve();
    await stale;
    await settle();
    await core.session.restore().catch(() => undefined); // drain the queue; B's session is valid
    expect(core.session.state.status).toBe("signedIn");
  });

  it("a 401 from a direct (non-Query) API call in the current session still signs out", async () => {
    let expired = false;
    const { core } = setup({
      "GET /v1/me": (req) => (expired ? unauthorized() : meWhenCookie(req)),
    });
    await core.session.signIn({ email: user.email, password: "x" });
    expired = true;
    await core.api.v1.me.$get();
    await settle();
    await core.session.restore();
    expect(core.session.state.status).toBe("signedOut");
  });
});

describe("review 2: SecureStore deletion failures are surfaced, never silent", () => {
  it("reports retained credentials but stops sending them for this process", async () => {
    const { core, auth, net } = setup({ "GET /v1/me": meWhenCookie });
    await core.session.signIn({ email: user.email, password: "x" });
    auth.storageDeleteFails = true;

    const result = await core.session.signOut();
    expect(result).toEqual({ revoked: true, localCleared: false });
    expect(core.session.state.status).toBe("signedOut");
    expect(core.session.state.error?.code).toBe("local_credentials_retained");

    await core.session.restore(); // any further request carries no credentials
    expect(net.requests.at(-1)?.headers.get("cookie")).toBeNull();
    expect(core.session.state.status).toBe("signedOut");
  });
});

describe("finding 1: sign-out integrity (core side)", () => {
  it("signs out locally and reports when the server could not revoke", async () => {
    const { core, auth } = setup({ "GET /v1/me": meWhenCookie });
    await core.session.signIn({ email: user.email, password: "x" });
    auth.revokeSucceeds = false;
    const result = await core.session.signOut();
    expect(result).toEqual({ revoked: false, localCleared: true });
    expect(core.session.state.status).toBe("signedOut");
    expect(auth.storedCookie).toBeNull();
    expect(core.queryClient.getQueryData(queryKeys.currentUser())).toBeUndefined();
  });

  it("after sign-out, a restart (fresh core with the same storage) stays signed out", async () => {
    const first = setup({ "GET /v1/me": meWhenCookie });
    await first.core.session.signIn({ email: user.email, password: "x" });
    first.auth.revokeSucceeds = false;
    await first.core.session.signOut();

    const net = fakeFetch({ "GET /v1/me": meWhenCookie });
    const restarted = createClientCore({
      apiBaseUrl: "http://api.test",
      auth: first.auth,
      platform,
      fetch: net.fetch,
    });
    await restarted.session.restore();
    expect(restarted.session.state.status).toBe("signedOut");
  });
});

describe("finding 3: verification resend (core side)", () => {
  it("remembers the pending email after sign-up and resends to it", async () => {
    const { core, auth } = setup({});
    await core.session.signUp({ name: "P", email: user.email, password: "long-enough-password" });
    expect(core.session.state.pendingVerificationEmail).toBe(user.email);
    expect(await core.session.resendVerification()).toBe(true);
    expect(core.session.state.notice).toBe("verification_resent");
    expect(auth.calls).toContain("resendVerification");
  });

  it("remembers the email when sign-in reports it is unverified", async () => {
    const { core, auth } = setup({});
    auth.nextResult = { ok: false, code: "email_not_verified", message: "Verify first" };
    await core.session.signIn({ email: user.email, password: "x" });
    expect(core.session.state.pendingVerificationEmail).toBe(user.email);
  });
});
