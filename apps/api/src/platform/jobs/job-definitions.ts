import { z } from "zod";

/**
 * Background job catalogue (ADR-011). Payloads are validated with Zod both when enqueued
 * and when consumed. Handlers must be idempotent: delivery is at-least-once.
 *
 * Note: auth emails carry short-lived links; keep pg-boss retention short (see worker).
 */
export const jobDefinitions = {
  "email.send": z.object({
    to: z.email(),
    subject: z.string().min(1).max(200),
    text: z.string().min(1),
    html: z.string().optional(),
  }),
} as const;

export type JobName = keyof typeof jobDefinitions;
export type JobPayload<N extends JobName> = z.infer<(typeof jobDefinitions)[N]>;
export const jobNames = Object.keys(jobDefinitions) as JobName[];
