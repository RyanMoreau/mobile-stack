import { loadConfig } from "./config/env";
import { sendEmailJob } from "./modules/notifications/send-email.job";
import { createSmtpEmailSender } from "./platform/email/smtp-email-sender";
import { PgBossJobQueue } from "./platform/jobs/pg-boss-job-queue";
import { createJsonLogger } from "./platform/logging/logger";

/**
 * Persistent pg-boss worker process (ADR-011). Job consumers call the same application
 * services as HTTP routes. Not suitable for request-scoped serverless runtimes.
 */
const config = loadConfig(process.env);
const logger = createJsonLogger({ base: { service: "worker" } });
const queue = await PgBossJobQueue.start(config.databaseUrl, logger, {
  listenNotify: config.jobs.listenNotify,
});
const email = createSmtpEmailSender(config.smtp);

await queue.work({ "email.send": sendEmailJob(email) });
logger.info("worker started");

let stopping = false;
async function shutdown(signal: string) {
  if (stopping) return;
  stopping = true;
  logger.info("worker stopping", { signal });
  await queue.stop();
  process.exit(0);
}
process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
