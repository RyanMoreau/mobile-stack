import type { EmailSender } from "../../platform/email/email-port";
import type { JobHandler } from "../../platform/jobs/job-queue-port";

/** Idempotency note: SMTP has no dedupe; a retried job may resend. Acceptable for auth links. */
export function sendEmailJob(email: EmailSender): JobHandler<"email.send"> {
  return async (payload) => {
    await email.send(payload);
  };
}
