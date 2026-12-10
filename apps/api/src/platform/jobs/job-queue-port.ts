import type { Transaction } from "#src/db/client";
import type { JobName, JobPayload } from "./job-definitions";

export interface EnqueueOptions {
  /**
   * Enqueue inside the caller's transaction so the job commits/rolls back with it.
   *
   * Known coupling (review finding 8, accepted): this is the Drizzle/node-postgres transaction
   * type, so the port assumes the queue lives in the same PostgreSQL database (true for pg-boss,
   * ADR-011/019). Revisit only if a non-PostgreSQL queue adapter is actually needed (e.g. the
   * conditional Cloudflare Queues adapter), then prefer the outbox pattern over a generic
   * transaction abstraction.
   */
  tx?: Transaction;
  /** De-duplicates logically identical jobs (combine with `singletonSeconds` to throttle). */
  singletonKey?: string;
  /** With `singletonKey`: at most one job per key within this many seconds. */
  singletonSeconds?: number;
  startAfterSeconds?: number;
}

/** Producer side of the queue. Routes and use cases depend on this, never on pg-boss directly. */
export interface JobQueue {
  enqueue<N extends JobName>(
    name: N,
    payload: JobPayload<N>,
    options?: EnqueueOptions,
  ): Promise<void>;
}

export type JobHandler<N extends JobName> = (
  payload: JobPayload<N>,
  meta: { jobId: string },
) => Promise<void>;
export type JobHandlers = { [N in JobName]: JobHandler<N> };
