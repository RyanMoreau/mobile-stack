import { sql } from "drizzle-orm";
import { createApp } from "./app";
import type { AppConfig } from "./config/env";
import { createDatabase } from "./db/client";
import { createAuth } from "./modules/auth/auth";
import { PgBossJobQueue } from "./platform/jobs/pg-boss-job-queue";
import type { Logger } from "./platform/logging/logger";

/** Production composition root for the HTTP process. */
export async function composeApi(config: AppConfig, logger: Logger) {
  const database = createDatabase(config.databaseUrl);
  const jobs = await PgBossJobQueue.start(config.databaseUrl, logger.child({ component: "jobs" }), {
    listenNotify: config.jobs.listenNotify,
  });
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
    async close() {
      await jobs.stop();
      await database.close();
    },
  };
}
