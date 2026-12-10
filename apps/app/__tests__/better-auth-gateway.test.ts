import * as SecureStore from "expo-secure-store";

// No Expo manifest under Jest; the deep-link scheme is all the client needs.
jest.mock("expo-linking", () => ({ createURL: (path: string) => `mobilestack://${path}` }));

import { createBetterAuthGateway } from "@/adapters/better-auth-gateway";

const store = (SecureStore as unknown as { __store: Map<string, string> }).__store;
const API = "http://api.test";
const sessionCookie =
  "better-auth.session_token=abc.def; Path=/; HttpOnly; SameSite=Lax; Max-Age=3600";

type Handler = (url: string) => Promise<Response>;
function makeFetch(handlers: Record<string, Handler>) {
  return (async (input: RequestInfo | URL) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const path = new URL(url).pathname;
    const handler = handlers[path];
    if (!handler) return Response.json({ message: "not found" }, { status: 404 });
    return handler(url);
  }) as typeof fetch;
}

const signInOk: Handler = async () =>
  new Response(JSON.stringify({ token: "abc", user: { id: "u1" } }), {
    status: 200,
    headers: { "content-type": "application/json", "set-cookie": sessionCookie },
  });

async function signedInGateway(signOut: Handler) {
  const gateway = createBetterAuthGateway({
    apiUrl: API,
    scheme: "mobilestack",
    fetch: makeFetch({ "/api/auth/sign-in/email": signInOk, "/api/auth/sign-out": signOut }),
  });
  expect(await gateway.signIn({ email: "a@example.test", password: "x" })).toEqual({ ok: true });
  expect((await gateway.requestHeaders()).cookie).toContain("abc.def");
  return gateway;
}

/** Simulates an app restart: a new gateway instance over the same persisted SecureStore. */
const restart = () =>
  createBetterAuthGateway({ apiUrl: API, scheme: "mobilestack", fetch: makeFetch({}) });

describe("finding 1: sign-out clears local credentials regardless of revocation", () => {
  beforeEach(() => store.clear());

  it("revokes remotely and clears local credentials on success", async () => {
    const gateway = await signedInGateway(async () => Response.json({ success: true }));
    expect(await gateway.signOut()).toEqual({ revoked: true, localCleared: true });
    expect(await restart().requestHeaders()).toEqual({});
  });

  it("clears local credentials when revocation fails on the server", async () => {
    const gateway = await signedInGateway(async () =>
      Response.json({ message: "boom" }, { status: 500 }),
    );
    expect(await gateway.signOut()).toEqual({ revoked: false, localCleared: true });
    expect(await restart().requestHeaders()).toEqual({});
  });

  it("clears local credentials when offline", async () => {
    const gateway = await signedInGateway(async () => {
      throw new TypeError("Network request failed");
    });
    expect(await gateway.signOut()).toEqual({ revoked: false, localCleared: true });
    expect(await restart().requestHeaders()).toEqual({});
    expect(
      [...store.keys()].filter((k) => k.startsWith("mobilestack_cookie") && store.get(k)),
    ).toEqual([]);
  });

  it("reports a failed SecureStore deletion and stops sending credentials in-process (review 2)", async () => {
    const gateway = await signedInGateway(async () => Response.json({ success: true }));
    const spy = jest
      .spyOn(SecureStore, "deleteItemAsync")
      .mockRejectedValue(new Error("keychain unavailable"));
    try {
      // Better Auth empties the cookie on a successful revoke, so simulate a value that survives.
      const signOutPromise = gateway.signOut();
      const result = await signOutPromise;
      store.set(
        "mobilestack_cookie",
        JSON.stringify({ "better-auth.session_token": { value: "abc.def", expires: null } }),
      );
      expect(result.revoked).toBe(true);
      expect(await gateway.requestHeaders()).toEqual({}); // kill switch holds for this process
      expect((await gateway.forgetLocalSession()).cleared).toBe(false); // and the failure is reported
    } finally {
      spy.mockRestore();
    }
  });

  it("removes chunked values left by the Expo storage plugin", async () => {
    store.set("mobilestack_cookie", "ba-chunks:2");
    store.set("mobilestack_cookie.0", "part-a");
    store.set("mobilestack_cookie.1", "part-b");
    await restart().forgetLocalSession();
    expect([...store.keys()]).toEqual([]);
  });
});
