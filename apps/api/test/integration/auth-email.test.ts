import { afterAll, beforeEach, describe, expect, it } from "vitest";
import type { JobQueue } from "#src/platform/jobs/job-queue-port";
import { createJsonLogger } from "#src/platform/logging/logger";
import { createFactories } from "#test/helpers/factories";
import { createTestApp } from "#test/helpers/test-app";

const factories = createFactories(42);
const post = (body: unknown) => ({
  method: "POST",
  headers: { "content-type": "application/json", origin: "http://localhost:3000" },
  body: JSON.stringify(body),
});

describe("finding 3: auth email reliability (recorder queue)", () => {
  const t = createTestApp();
  afterAll(() => t.close());
  beforeEach(() => t.reset());

  it("awaits a throttled enqueue keyed per user and purpose", async () => {
    const input = factories.signUp();
    expect((await t.app.request("/api/auth/sign-up/email", post(input))).status).toBe(200);
    const [job] = t.jobs.ofType("email.send");
    expect(job?.options.singletonKey).toMatch(/^verify-email:/);
    expect(job?.options.singletonSeconds).toBe(60);
  });

  it("re-sends the verification link when an unverified user signs in with the right password", async () => {
    const input = factories.signUp();
    await t.app.request("/api/auth/sign-up/email", post(input));
    t.jobs.jobs.length = 0;

    const wrongPassword = await t.app.request(
      "/api/auth/sign-in/email",
      post({ email: input.email, password: "wrong-password-123" }),
    );
    expect(wrongPassword.status).toBe(401);
    expect(t.jobs.ofType("email.send")).toHaveLength(0); // no email without the password

    const unverified = await t.app.request(
      "/api/auth/sign-in/email",
      post({ email: input.email, password: input.password }),
    );
    expect(unverified.status).toBe(403);
    expect(t.jobs.ofType("email.send")).toHaveLength(1);
  });

  it("resend responds identically for unknown and existing accounts", async () => {
    const input = factories.signUp();
    await t.app.request("/api/auth/sign-up/email", post(input));
    t.jobs.jobs.length = 0;

    const existing = await t.app.request(
      "/api/auth/send-verification-email",
      post({ email: input.email }),
    );
    const unknown = await t.app.request(
      "/api/auth/send-verification-email",
      post({ email: "nobody@example.test" }),
    );
    expect([existing.status, unknown.status]).toEqual([200, 200]);
    expect(await existing.json()).toEqual(await unknown.json());
    expect(t.jobs.ofType("email.send")).toHaveLength(1); // only the real account gets mail
  });
});

describe("finding 3: a failing queue never strands or reveals accounts", () => {
  const lines: string[] = [];
  const failingQueue: JobQueue = {
    enqueue: async () => {
      throw new Error("queue unavailable");
    },
  };
  const t = createTestApp({
    jobs: failingQueue,
    logger: createJsonLogger({ write: (l) => lines.push(l) }),
  });
  afterAll(() => t.close());
  beforeEach(() => t.reset());

  it("sign-up still succeeds and the failure is logged without the link", async () => {
    const input = factories.signUp();
    const res = await t.app.request("/api/auth/sign-up/email", post(input));
    expect(res.status).toBe(200);
    const failure = lines.find((l) => l.includes("failed to enqueue auth email"));
    expect(failure).toBeDefined();
    expect(failure).not.toMatch(/token=(?!\[redacted\])/);
  });

  it("resend does not reveal account existence when enqueue fails", async () => {
    const input = factories.signUp();
    await t.app.request("/api/auth/sign-up/email", post(input));
    const existing = await t.app.request(
      "/api/auth/send-verification-email",
      post({ email: input.email }),
    );
    const unknown = await t.app.request(
      "/api/auth/send-verification-email",
      post({ email: "nobody@example.test" }),
    );
    expect([existing.status, unknown.status]).toEqual([200, 200]);
    expect(await existing.json()).toEqual(await unknown.json());
  });
});
