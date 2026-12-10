import { ApiErrorResponse, CurrentUserResponse } from "@mobile-stack/contracts";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createFactories } from "#test/helpers/factories";
import { createTestApp } from "#test/helpers/test-app";

const t = createTestApp();
const factories = createFactories();
afterAll(() => t.close());
beforeEach(() => t.reset());

const json = (body: unknown) => ({
  method: "POST",
  headers: { "content-type": "application/json", origin: "http://localhost:3000" },
  body: JSON.stringify(body),
});

function verificationPath(): string {
  const [job] = t.jobs.ofType("email.send");
  expect(job, "verification email should be enqueued").toBeDefined();
  const match = job?.payload.text.match(/https?:\/\/\S+/);
  expect(match).toBeTruthy();
  const url = new URL(match?.[0] ?? "");
  return url.pathname + url.search;
}

describe("authentication", () => {
  it("rejects anonymous access to /v1/me", async () => {
    const res = await t.app.request("/v1/me");
    expect(res.status).toBe(401);
    expect(ApiErrorResponse.parse(await res.json()).error.code).toBe("unauthorized");
  });

  it("signs up, requires verification, then exposes the current user", async () => {
    const input = factories.signUp();

    const signUp = await t.app.request("/api/auth/sign-up/email", json(input));
    expect(signUp.status).toBe(200);

    // Unverified users cannot sign in (requireEmailVerification).
    const early = await t.app.request(
      "/api/auth/sign-in/email",
      json({ email: input.email, password: input.password }),
    );
    expect(early.status).toBe(403);

    const verify = await t.app.request(verificationPath(), { redirect: "manual" });
    expect([200, 302]).toContain(verify.status);

    const signIn = await t.app.request(
      "/api/auth/sign-in/email",
      json({ email: input.email, password: input.password }),
    );
    expect(signIn.status).toBe(200);
    const cookie = signIn.headers.get("set-cookie");
    expect(cookie).toBeTruthy();

    const me = await t.app.request("/v1/me", { headers: { cookie: cookie ?? "" } });
    expect(me.status).toBe(200);
    const body = CurrentUserResponse.parse(await me.json());
    expect(body.user).toMatchObject({ email: input.email, name: input.name, emailVerified: true });
    // DTO projection: no internal fields leak.
    expect(Object.keys(body.user).sort()).toEqual([
      "createdAt",
      "email",
      "emailVerified",
      "id",
      "name",
    ]);
  });

  it("rejects weak passwords", async () => {
    const input = { ...factories.signUp(), password: "short" };
    const res = await t.app.request("/api/auth/sign-up/email", json(input));
    expect(res.status).toBe(400);
  });
});
