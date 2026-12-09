import type { Transaction } from "../../db/client";
import type { JobName, JobPayload } from "./job-definitions";

export interface EnqueueOptions {
  /** Enqueue inside the caller's transaction so the job commits/rolls back with it. */
  tx?: Transaction;
  /** De-duplicates logically identical jobs. */
  singletonKey?: string;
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
