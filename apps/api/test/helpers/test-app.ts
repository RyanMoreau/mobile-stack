import { sql } from "drizzle-orm";
import { createApp } from "#src/app";
import { createDatabase } from "#src/db/client";
import { createAuth } from "#src/modules/auth/auth";
import { InMemoryJobQueue } from "#src/platform/jobs/in-memory-job-queue";
import type { JobQueue } from "#src/platform/jobs/job-queue-port";
import { type Logger, silentLogger } from "#src/platform/logging/logger";
import { assertTestDatabase, TEST_DATABASE_URL, testConfig } from "./test-env";

/**
 * Real PostgreSQL + real Better Auth; the job queue is an in-memory recorder by default.
 * Pass `jobs` to substitute another adapter (e.g. one that fails) and `logger` to capture logs.
 */
export function createTestApp(options: { jobs?: JobQueue; logger?: Logger } = {}) {
  assertTestDatabase(TEST_DATABASE_URL);
  const config = testConfig();
  const database = createDatabase(TEST_DATABASE_URL, { max: 2 });
  const recorder = new InMemoryJobQueue();
  const jobs = options.jobs ?? recorder;
  const logger = options.logger ?? silentLogger;
  const auth = createAuth({ db: database.db, config, jobs, logger });
  const app = createApp({
    config,
    logger,
    auth,
    health: {
      database: async () => {
        await database.db.execute(sql`select 1`);
        return true;
      },
    },
  });
  return {
    app,
    jobs: recorder,
    db: database.db,
    async reset() {
      await database.db.execute(
        sql`truncate table "verification", "session", "account", "rate_limit", "user" restart identity cascade`,
      );
      recorder.jobs.length = 0;
    },
    close: () => database.close(),
  };
}
