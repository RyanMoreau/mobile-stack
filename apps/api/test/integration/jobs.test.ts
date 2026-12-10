import { sql } from "drizzle-orm";
import { PgBoss } from "pg-boss";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDatabase } from "#src/db/client";
import type { JobPayload } from "#src/platform/jobs/job-definitions";
import {
  DEAD_LETTER_OPTIONS,
  PgBossJobQueue,
  QUEUE_OPTIONS,
} from "#src/platform/jobs/pg-boss-job-queue";
import { createJsonLogger } from "#src/platform/logging/logger";
import { assertTestDatabase, TEST_DATABASE_URL } from "#test/helpers/test-env";

const secretLink =
  "http://localhost:3000/api/auth/verify-email?token=SECRET-TOKEN-123&callbackURL=%2F";

/** Exercises the real pg-boss adapter against PostgreSQL (ADR-011). */
describe("PgBossJobQueue", () => {
  assertTestDatabase(TEST_DATABASE_URL);
  const database = createDatabase(TEST_DATABASE_URL, { max: 2 });
  const logLines: string[] = [];
  let queue: PgBossJobQueue;
  const received: Array<JobPayload<"email.send">> = [];

  const countJobs = async (to: string) => {
    const rows = await database.db.execute(
      sql`select count(*)::int as n from pgboss.job where name = 'email.send' and data->>'to' = ${to}`,
    );
    return (rows.rows[0] as { n: number }).n;
  };

  beforeAll(async () => {
    // Isolation: earlier runs leave retrying jobs (e.g. the deliberate failure below) that would
    // otherwise queue ahead of this suite's jobs on the single worker and cause timeouts.
    await database.db
      .execute(sql`delete from pgboss.job where name like 'email.send%'`)
      .catch(() => undefined);
    queue = await PgBossJobQueue.start(
      TEST_DATABASE_URL,
      createJsonLogger({ write: (l) => logLines.push(l) }),
    );
    await queue.work({
      "email.send": async (payload) => {
        if (payload.subject === "fail") throw new Error(`SMTP rejected message: ${payload.text}`);
        received.push(payload);
      },
    });
  });

  afterAll(async () => {
    await queue.stop();
    await database.close();
  });

  it("rejects invalid payloads before enqueueing", async () => {
    await expect(
      queue.enqueue("email.send", { to: "not-an-email", subject: "s", text: "t" }),
    ).rejects.toThrow();
  });

  it("delivers enqueued jobs to the worker", async () => {
    const to = `jobs-${Date.now()}@example.test`;
    await queue.enqueue("email.send", { to, subject: "hello", text: "body" });
    await expect.poll(() => received.some((p) => p.to === to), { timeout: 10_000 }).toBe(true);
  });

  it("drops jobs enqueued in a rolled-back transaction", async () => {
    const to = `rollback-${Date.now()}@example.test`;
    await expect(
      database.db.transaction(async (tx) => {
        await queue.enqueue("email.send", { to, subject: "s", text: "t" }, { tx });
        throw new Error("rollback");
      }),
    ).rejects.toThrow("rollback");
    expect(await countJobs(to)).toBe(0);
  });

  it("throttles duplicate jobs with the same singleton key (finding 3)", async () => {
    const to = `throttle-${Date.now()}@example.test`;
    const options = { singletonKey: `verify-email:${to}`, singletonSeconds: 60 };
    await queue.enqueue("email.send", { to, subject: "s", text: "t" }, options);
    await queue.enqueue("email.send", { to, subject: "s", text: "t" }, options);
    expect(await countJobs(to)).toBe(1);
  });

  it("applies short retention to the queue and its dead-letter queue (finding 5)", async () => {
    const boss = new PgBoss({ connectionString: TEST_DATABASE_URL, max: 1 });
    await boss.start();
    try {
      const main = await boss.getQueue("email.send");
      const dead = await boss.getQueue("email.send.dead");
      expect(main).toMatchObject({
        retentionSeconds: QUEUE_OPTIONS.retentionSeconds,
        deleteAfterSeconds: QUEUE_OPTIONS.deleteAfterSeconds,
        deadLetter: "email.send.dead",
      });
      expect(dead).toMatchObject(DEAD_LETTER_OPTIONS);
      expect(QUEUE_OPTIONS.deleteAfterSeconds).toBeLessThanOrEqual(3600);
      expect(DEAD_LETTER_OPTIONS.retentionSeconds).toBeLessThanOrEqual(86_400);
    } finally {
      await boss.stop({ graceful: false });
    }
  });

  it("never logs job payloads, even when a handler error contains them (finding 5)", async () => {
    const to = `fail-${Date.now()}@example.test`;
    await queue.enqueue("email.send", { to, subject: "fail", text: `Verify: ${secretLink}` });
    await expect
      .poll(() => logLines.some((l) => l.includes("job failed")), { timeout: 10_000 })
      .toBe(true);
    const all = logLines.join("\n");
    expect(all).not.toContain("SECRET-TOKEN-123");
    expect(all).not.toContain(to);
  });
});
