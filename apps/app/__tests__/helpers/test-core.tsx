import { type AuthGateway, type AuthResult, createClientCore } from "@mobile-stack/client-core";
import type { ReactNode } from "react";
import { ClientCoreProvider } from "@/core/client-core-context";

export class FakeAuth implements AuthGateway {
  result: AuthResult = { ok: true };
  signInCalls: unknown[] = [];
  signUp = jest.fn(async () => this.result);
  async signIn(input: unknown) {
    this.signInCalls.push(input);
    return this.result;
  }
  signOut = jest.fn(async () => ({ revoked: true, localCleared: true }));
  forgetLocalSession = jest.fn(async () => ({ cleared: true }));
  resendVerification = jest.fn(async () => this.result);
  requestHeaders = async () => ({});
}

const created: Array<{ dispose(): void }> = [];
afterEach(() => {
  // Clears Query caches and their GC timers so Jest workers exit cleanly.
  for (const core of created.splice(0)) core.dispose();
});

export function makeCore(
  fetchImpl: typeof fetch = async () => Response.json({ user: null }, { status: 401 }),
) {
  const auth = new FakeAuth();
  const core = createClientCore({
    apiBaseUrl: "http://api.test",
    auth,
    platform: { client: { appVersion: "1.0.0", build: 1, platform: "ios" } },
    fetch: fetchImpl,
  });
  created.push(core);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ClientCoreProvider core={core}>{children}</ClientCoreProvider>
  );
  return { core, auth, wrapper };
}
