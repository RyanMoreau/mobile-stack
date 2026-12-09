import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDatabase } from "../../src/db/client";
import type { JobPayload } from "../../src/platform/jobs/job-definitions";
import { PgBossJobQueue } from "../../src/platform/jobs/pg-boss-job-queue";
import { silentLogger } from "../../src/platform/logging/logger";
import { assertTestDatabase, TEST_DATABASE_URL } from "../helpers/test-env";

/** Exercises the real pg-boss adapter against PostgreSQL (ADR-011). */
describe("PgBossJobQueue", () => {
  assertTestDatabase(TEST_DATABASE_URL);
  const database = createDatabase(TEST_DATABASE_URL, { max: 2 });
  let queue: PgBossJobQueue;
  const received: Array<JobPayload<"email.send">> = [];

  beforeAll(async () => {
    queue = await PgBossJobQueue.start(TEST_DATABASE_URL, silentLogger);
    await queue.work({
      "email.send": async (payload) => {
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
    const rows = await database.db.execute(
      sql`select count(*)::int as n from pgboss.job where data->>'to' = ${to}`,
    );
    expect(rows.rows[0]).toEqual({ n: 0 });
  });
});
