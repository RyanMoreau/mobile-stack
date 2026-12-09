import { type JobName, type JobPayload, jobDefinitions } from "./job-definitions";
import type { EnqueueOptions, JobQueue } from "./job-queue-port";

export interface RecordedJob<N extends JobName = JobName> {
  name: N;
  payload: JobPayload<N>;
  options: EnqueueOptions;
}

/** Test adapter: validates and records jobs instead of persisting them. */
export class InMemoryJobQueue implements JobQueue {
  readonly jobs: RecordedJob[] = [];

  async enqueue<N extends JobName>(name: N, payload: JobPayload<N>, options: EnqueueOptions = {}) {
    jobDefinitions[name].parse(payload);
    this.jobs.push({ name, payload, options } as RecordedJob);
  }

  ofType<N extends JobName>(name: N): Array<RecordedJob<N>> {
    return this.jobs.filter((j): j is RecordedJob<N> => j.name === name);
  }
}
