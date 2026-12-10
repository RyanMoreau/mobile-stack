/**
 * End-to-end smoke test against locally running processes (not mocks):
 *   docker compose up -d --wait && bun run db:migrate && bun scripts/smoke.ts
 *
 * Starts the real API (Bun.serve) and worker (pg-boss) as child processes, then
 * exercises health, version policy, sign-up → queued email → Mailpit → verify → sign-in → /v1/me.
 * Uses the development database and Mailpit only. Never point this at a deployed environment.
 */
import { createClientCore } from "@mobile-stack/client-core";
import {
  ApiErrorResponse,
  CurrentUserResponse,
  HealthResponse,
  VersionCheckResponse,
} from "@mobile-stack/contracts";

const PORT = Number(process.env.SMOKE_PORT ?? 3999);
const API = `http://localhost:${PORT}`;
const MAILPIT = process.env.MAILPIT_URL ?? "http://localhost:8025";
const env = {
  ...process.env,
  NODE_ENV: "development",
  PORT: String(PORT),
  DATABASE_URL: process.env.DATABASE_URL ?? "postgres://app:app@localhost:54329/app_dev",
  BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET ?? "dev-only-secret-change-me-dev-only-secret",
  BETTER_AUTH_URL: API,
  AUTH_RATE_LIMIT_ENABLED: "false",
  MIN_SUPPORTED_BUILD_IOS: "5",
};

const api = new URL("../apps/api/", import.meta.url).pathname;
const children = [
  Bun.spawn(["bun", "src/server.ts"], { cwd: api, env, stdout: "ignore", stderr: "inherit" }),
  Bun.spawn(["bun", "src/worker.ts"], { cwd: api, env, stdout: "ignore", stderr: "inherit" }),
];
const stop = () => {
  for (const c of children) c.kill("SIGTERM");
};

let step = 0;
function ok(name: string) {
  step += 1;
  console.warn(`✔ ${step}. ${name}`);
}
function assert(cond: unknown, message: string): asserts cond {
  if (!cond) throw new Error(`Smoke assertion failed: ${message}`);
}
async function poll<T>(
  fn: () => Promise<T | undefined>,
  what: string,
  timeoutMs = 15_000,
): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const v = await fn().catch(() => undefined);
    if (v !== undefined) return v;
    await Bun.sleep(250);
  }
  throw new Error(`Timed out waiting for ${what}`);
}

try {
  await poll(async () => ((await fetch(`${API}/health`)).ok ? true : undefined), "API to start");
  const health = HealthResponse.parse(await (await fetch(`${API}/health`)).json());
  assert(health.checks.database === "ok", "database healthy");
  ok("API on Bun is healthy and reaches PostgreSQL");

  const vc = VersionCheckResponse.parse(
    await (await fetch(`${API}/v1/version-check?platform=ios&build=4`)).json(),
  );
  assert(vc.status === "update_required", "build 4 < 5 requires update");
  const blocked = await fetch(`${API}/v1/me`, {
    headers: { "x-app-version": "0.0.1", "x-app-build": "4", "x-app-platform": "ios" },
  });
  assert(blocked.status === 426, "outdated build blocked with 426");
  assert(
    ApiErrorResponse.parse(await blocked.json()).error.code === "update_required",
    "update_required envelope",
  );
  ok("version policy: version-check reachable, outdated build gets 426");

  const anon = await fetch(`${API}/v1/me`);
  assert(anon.status === 401, "anonymous /v1/me is 401");
  ok("anonymous access rejected");

  const email = `smoke-${Date.now()}@example.test`;
  const password = "smoke-test-password-1";
  const headers = { "content-type": "application/json", origin: API };
  const signUp = await fetch(`${API}/api/auth/sign-up/email`, {
    method: "POST",
    headers,
    body: JSON.stringify({ name: "Smoke Test", email, password }),
  });
  assert(signUp.ok, `sign-up ok (${signUp.status})`);
  ok("sign-up accepted");

  const message = await poll(async () => {
    const res = await fetch(
      `${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`,
    );
    const body = (await res.json()) as { messages: Array<{ ID: string }> };
    return body.messages[0];
  }, "verification email in Mailpit (API → pg-boss → worker → SMTP)");
  const full = (await (await fetch(`${MAILPIT}/api/v1/message/${message.ID}`)).json()) as {
    Text: string;
  };
  const link = full.Text.match(/https?:\/\/\S+/)?.[0];
  assert(link, "verification link present");
  ok("verification email delivered via pg-boss worker to Mailpit");

  const verify = await fetch(link, { redirect: "manual" });
  assert(verify.status < 400, `verification link accepted (${verify.status})`);
  const signIn = await fetch(`${API}/api/auth/sign-in/email`, {
    method: "POST",
    headers,
    body: JSON.stringify({ email, password }),
  });
  assert(signIn.ok, `sign-in ok (${signIn.status})`);
  const cookie = signIn.headers.get("set-cookie") ?? "";
  const me = CurrentUserResponse.parse(
    await (await fetch(`${API}/v1/me`, { headers: { cookie } })).json(),
  );
  assert(me.user.email === email && me.user.emailVerified, "current user verified");
  ok("verified sign-in returns the current user");

  // Portable client core (Hono RPC + Query + Valtio) against the real server.
  const core = createClientCore({
    apiBaseUrl: API,
    platform: { client: { appVersion: "1.0.0", build: 5, platform: "ios" } },
    auth: {
      signIn: async () => ({ ok: true }),
      signUp: async () => ({ ok: true }),
      signOut: async () => ({ revoked: true, localCleared: true }),
      forgetLocalSession: async () => ({ cleared: true }),
      resendVerification: async () => ({ ok: true }),
      requestHeaders: async () => ({ cookie }),
    },
  });
  await core.appUpdate.check();
  assert(core.appUpdate.state.status === "supported", "client-core version check");
  await core.session.restore();
  assert(core.session.state.status === "signedIn", "client-core session restore");
  core.dispose();
  ok("client-core RPC client: version check + session restore against live API");

  console.warn(`\nsmoke passed (${step} checks)`);
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  stop();
}
