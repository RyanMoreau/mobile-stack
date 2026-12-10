import type { AuthGateway, AuthResult, PlatformInfo, SignOutResult } from "#src/index";

/** Fake adapters (ADR-004): core is tested without React, Expo, or a network. */
export class FakeAuthGateway implements AuthGateway {
  /** Simulates persisted credentials (SecureStore on device). */
  storedCookie: string | null = null;
  nextResult: AuthResult = { ok: true };
  revokeSucceeds = true;
  /** Simulates SecureStore refusing to delete (the credential stays persisted). */
  storageDeleteFails = false;
  /** Adapter contract: after sign-out/forget, never send credentials again in this process. */
  private suppressed = false;
  calls: string[] = [];

  async signUp() {
    this.calls.push("signUp");
    return this.nextResult;
  }
  async signIn() {
    this.calls.push("signIn");
    if (this.nextResult.ok) {
      this.storedCookie = "session=fake";
      this.suppressed = false;
    }
    return this.nextResult;
  }
  async signOut(): Promise<SignOutResult> {
    this.calls.push("signOut");
    const { cleared } = await this.clearLocal();
    return { revoked: this.revokeSucceeds, localCleared: cleared };
  }
  async forgetLocalSession() {
    this.calls.push("forgetLocalSession");
    return this.clearLocal();
  }
  private async clearLocal() {
    this.suppressed = true;
    if (!this.storageDeleteFails) this.storedCookie = null;
    return { cleared: this.storedCookie === null };
  }
  async resendVerification() {
    this.calls.push("resendVerification");
    return this.nextResult;
  }
  async requestHeaders(): Promise<Record<string, string>> {
    return this.storedCookie && !this.suppressed ? { cookie: this.storedCookie } : {};
  }
}

export const platform: PlatformInfo = {
  client: { appVersion: "1.0.0", build: 5, platform: "ios" },
};

type Route = (req: Request) => Response | Promise<Response>;

/** Minimal fetch stub keyed by "METHOD /path". Records requests for assertions. */
export function fakeFetch(routes: Record<string, Route>) {
  const requests: Request[] = [];
  const fn = async (input: RequestInfo | URL, init?: RequestInit) => {
    const req = new Request(input, init);
    requests.push(req);
    const route = routes[`${req.method} ${new URL(req.url).pathname}`];
    return route
      ? route(req)
      : Response.json({ error: { code: "not_found", message: "no route" } }, { status: 404 });
  };
  return { fetch: fn as typeof fetch, requests };
}

/** A promise you resolve by hand, to interleave async operations deterministically. */
export function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

export const user = {
  id: "usr_1",
  email: "player@example.test",
  name: "Player",
  emailVerified: true,
  createdAt: "2026-01-01T00:00:00.000Z",
};

export const unauthorized = () =>
  Response.json({ error: { code: "unauthorized", message: "no" } }, { status: 401 });
export const updateRequired = (minimumSupportedBuild = 9) =>
  Response.json(
    { error: { code: "update_required", message: "update", minimumSupportedBuild } },
    { status: 426 },
  );
