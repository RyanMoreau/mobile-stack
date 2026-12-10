import { sql } from "drizzle-orm";
import { fromDrizzle, PgBoss } from "pg-boss";
import type { Logger } from "#src/platform/logging/logger";
import { type JobName, jobDefinitions, jobNames } from "./job-definitions";
import type { EnqueueOptions, JobHandlers, JobQueue } from "./job-queue-port";

const QUEUE_DEFAULTS = {
  retryLimit: 5,
  retryDelay: 10,
  retryBackoff: true,
  // Auth emails contain short-lived links; don't keep completed rows around.
  deleteAfterSeconds: 60 * 60 * 24,
} as const;

/** pg-boss adapter: PostgreSQL-backed jobs, no extra stateful service (ADR-011, ADR-019). */
export class PgBossJobQueue implements JobQueue {
  private constructor(
    private readonly boss: PgBoss,
    private readonly logger: Logger,
  ) {}

  static async start(connectionString: string, logger: Logger): Promise<PgBossJobQueue> {
    const boss = new PgBoss({ connectionString, max: 5 });
    boss.on("error", (error: unknown) => logger.error("pg-boss error", { error }));
    await boss.start();
    for (const name of jobNames) {
      // Dead-letter queue must exist before the queue that references it.
      await boss.createQueue(`${name}.dead`);
      await boss.createQueue(name, { ...QUEUE_DEFAULTS, deadLetter: `${name}.dead` });
    }
    return new PgBossJobQueue(boss, logger);
  }

  async enqueue<N extends JobName>(
    name: N,
    payload: unknown,
    options: EnqueueOptions = {},
  ): Promise<void> {
    const data = jobDefinitions[name].parse(payload);
    await this.boss.send(name, data, {
      ...(options.singletonKey ? { singletonKey: options.singletonKey } : {}),
      ...(options.startAfterSeconds ? { startAfter: options.startAfterSeconds } : {}),
      ...(options.tx ? { db: fromDrizzle(options.tx, sql) } : {}),
    });
  }

  /** Consumer side. Only the worker entrypoint calls this. */
  async work(handlers: JobHandlers): Promise<void> {
    for (const name of jobNames) {
      await this.boss.work(name, async (jobs) => {
        for (const job of jobs) {
          const payload = jobDefinitions[name].parse(job.data);
          const log = this.logger.child({ job: name, jobId: job.id });
          log.info("job started");
          await (handlers[name] as (p: typeof payload, m: { jobId: string }) => Promise<void>)(
            payload,
            {
              jobId: job.id,
            },
          );
          log.info("job completed");
        }
      });
    }
  }

  async stop(): Promise<void> {
    await this.boss.stop({ graceful: true, timeout: 30_000 });
  }
}
