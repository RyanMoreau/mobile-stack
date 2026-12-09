import { sql } from "drizzle-orm";
import { createApp } from "../../src/app";
import { createDatabase } from "../../src/db/client";
import { createAuth } from "../../src/modules/auth/auth";
import { InMemoryJobQueue } from "../../src/platform/jobs/in-memory-job-queue";
import { silentLogger } from "../../src/platform/logging/logger";
import { assertTestDatabase, TEST_DATABASE_URL, testConfig } from "./test-env";

/** Real PostgreSQL + real Better Auth; only the job queue is swapped for an in-memory recorder. */
export function createTestApp() {
  assertTestDatabase(TEST_DATABASE_URL);
  const config = testConfig();
  const database = createDatabase(TEST_DATABASE_URL, { max: 2 });
  const jobs = new InMemoryJobQueue();
  const auth = createAuth({ db: database.db, config, jobs, logger: silentLogger });
  const app = createApp({
    config,
    logger: silentLogger,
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
    jobs,
    db: database.db,
    async reset() {
      await database.db.execute(
        sql`truncate table "verification", "session", "account", "rate_limit", "user" restart identity cascade`,
      );
      jobs.jobs.length = 0;
    },
    close: () => database.close(),
  };
}
