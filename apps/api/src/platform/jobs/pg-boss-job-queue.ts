import { sql } from "drizzle-orm";
import { fromDrizzle, PgBoss } from "pg-boss";
import type { Logger } from "#src/platform/logging/logger";
import { type JobName, jobDefinitions, jobNames } from "./job-definitions";
import type { EnqueueOptions, JobHandlers, JobQueue } from "./job-queue-port";

const HOUR = 60 * 60;

/**
 * Retention (review finding 5). Auth email payloads contain verification/reset links that expire
 * after 1 hour, so no state keeps them longer than needed:
 * - created/retry: deleted after 1h unsent (the link would be dead anyway; the user can resend)
 * - completed/failed: deleted 1h after finishing
 * - dead-letter: kept 24h for operational visibility (links long expired), then deleted
 * See docs/security-notes.md for the residual risk.
 */
export const QUEUE_OPTIONS = {
  // Emit NOTIFY on enqueue so listening workers start immediately (polling remains the fallback).
  notify: true,
  retryLimit: 5,
  retryDelay: 10,
  retryBackoff: true,
  retentionSeconds: HOUR,
  deleteAfterSeconds: HOUR,
} as const;

export const DEAD_LETTER_OPTIONS = {
  retentionSeconds: 24 * HOUR,
  deleteAfterSeconds: HOUR,
} as const;

/** pg-boss adapter: PostgreSQL-backed jobs, no extra stateful service (ADR-011, ADR-019). */
export class PgBossJobQueue implements JobQueue {
  private constructor(
    private readonly boss: PgBoss,
    private readonly logger: Logger,
  ) {}

  static async start(
    connectionString: string,
    logger: Logger,
    options: { listenNotify?: boolean } = {},
  ): Promise<PgBossJobQueue> {
    const boss = new PgBoss({
      connectionString,
      max: 5,
      useListenNotify: options.listenNotify ?? true,
    });
    boss.on("error", (error: unknown) => logger.error("pg-boss error", { error }));
    await boss.start();
    for (const name of jobNames) {
      const deadLetter = `${name}.dead`;
      // Dead-letter queue must exist before the queue that references it. createQueue() does not
      // change an existing queue, so updateQueue() applies current retention to older databases.
      await boss.createQueue(deadLetter, DEAD_LETTER_OPTIONS);
      await boss.updateQueue(deadLetter, DEAD_LETTER_OPTIONS);
      await boss.createQueue(name, { ...QUEUE_OPTIONS, deadLetter });
      await boss.updateQueue(name, { ...QUEUE_OPTIONS, deadLetter });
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
      ...(options.singletonSeconds ? { singletonSeconds: options.singletonSeconds } : {}),
      ...(options.startAfterSeconds ? { startAfter: options.startAfterSeconds } : {}),
      ...(options.tx ? { db: fromDrizzle(options.tx, sql) } : {}),
    });
  }

  /** Consumer side. Only the worker entrypoint calls this. */
  async work(handlers: JobHandlers): Promise<void> {
    for (const name of jobNames) {
      await this.boss.work(name, async (jobs) => {
        for (const job of jobs) {
          // Payloads may hold credentials (auth links): log identifiers only, never `job.data`.
          const log = this.logger.child({ job: name, jobId: job.id });
          log.info("job started");
          try {
            const payload = jobDefinitions[name].parse(job.data);
            await (handlers[name] as (p: typeof payload, m: { jobId: string }) => Promise<void>)(
              payload,
              { jobId: job.id },
            );
          } catch (error) {
            log.error("job failed", { error });
            throw error; // pg-boss records the failure and retries / dead-letters
          }
          log.info("job completed");
        }
      });
    }
  }

  async stop(): Promise<void> {
    await this.boss.stop({ graceful: true, timeout: 30_000 });
  }
}
