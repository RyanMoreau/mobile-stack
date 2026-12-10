import { expo } from "@better-auth/expo";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import type { AppConfig } from "#src/config/env";
import type { Database } from "#src/db/client";
import * as schema from "#src/db/schema/index";
import type { JobQueue } from "#src/platform/jobs/job-queue-port";
import type { Logger } from "#src/platform/logging/logger";
import { passwordResetEmail, verificationEmail } from "./email-templates";

export interface AuthDeps {
  db: Database;
  config: AppConfig;
  jobs: JobQueue;
  logger: Logger;
}

/**
 * Better Auth embedded in the API (ADR-012). Identity only: customer accounts and
 * authorization live in their own modules. Emails go through the job queue (ADR-013)
 * and are not awaited by the request, per Better Auth guidance on timing attacks.
 */
export function createAuth({ db, config, jobs, logger }: AuthDeps) {
  const enqueueEmail = (message: ReturnType<typeof verificationEmail>) => {
    jobs.enqueue("email.send", message).catch((error: unknown) => {
      logger.error("failed to enqueue auth email", { error });
    });
  };

  const devOrigins = config.env === "production" ? [] : ["exp://", "exp://**"];

  return betterAuth({
    appName: "Mobile Stack",
    baseURL: config.auth.baseUrl,
    secret: config.auth.secret,
    basePath: "/api/auth",
    database: drizzleAdapter(db, { provider: "pg", schema }),
    trustedOrigins: [`${config.auth.appScheme}://`, ...config.auth.trustedOrigins, ...devOrigins],
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      minPasswordLength: 12,
      maxPasswordLength: 128,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, url }) => {
        enqueueEmail(passwordResetEmail(user.email, url));
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      autoSignInAfterVerification: true,
      expiresIn: 60 * 60,
      sendVerificationEmail: async ({ user, url }) => {
        enqueueEmail(verificationEmail(user.email, url));
      },
    },
    rateLimit: {
      enabled: config.auth.rateLimitEnabled,
      storage: "database",
      modelName: "rateLimit",
      window: 60,
      max: 100,
    },
    advanced: {
      database: { generateId: () => crypto.randomUUID() },
    },
    plugins: [expo()],
  });
}

export type Auth = ReturnType<typeof createAuth>;
