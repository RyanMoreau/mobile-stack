import type { AuthGateway, AuthResult, PlatformInfo } from "#src/index";

/** Fake adapters (ADR-004): core is tested without React, Expo, or a network. */
export class FakeAuthGateway implements AuthGateway {
  signedIn = false;
  nextResult: AuthResult = { ok: true };
  calls: string[] = [];

  async signUp() {
    this.calls.push("signUp");
    return this.nextResult;
  }
  async signIn() {
    this.calls.push("signIn");
    if (this.nextResult.ok) this.signedIn = true;
    return this.nextResult;
  }
  async signOut() {
    this.calls.push("signOut");
    this.signedIn = false;
  }
  async requestHeaders(): Promise<Record<string, string>> {
    return this.signedIn ? { cookie: "session=fake" } : {};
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

export const user = {
  id: "usr_1",
  email: "player@example.test",
  name: "Player",
  emailVerified: true,
  createdAt: "2026-01-01T00:00:00.000Z",
};
