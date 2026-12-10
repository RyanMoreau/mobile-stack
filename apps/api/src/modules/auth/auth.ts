import { expo } from "@better-auth/expo";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import type { AppConfig } from "#src/config/env";
import type { Database } from "#src/db/client";
import * as schema from "#src/db/schema/index";
import type { EmailMessage } from "#src/platform/email/email-port";
import type { JobQueue } from "#src/platform/jobs/job-queue-port";
import type { Logger } from "#src/platform/logging/logger";
import { passwordResetEmail, verificationEmail } from "./email-templates";

const EMAIL_THROTTLE_SECONDS = 60;

export interface AuthDeps {
  db: Database;
  config: AppConfig;
  jobs: JobQueue;
  logger: Logger;
}

/**
 * Better Auth embedded in the API (ADR-012). Identity only: customer accounts and
 * authorization live in their own modules.
 *
 * Auth emails (ADR-011/013): the callback awaits a durable pg-boss insert (milliseconds) and the
 * worker does the slow SMTP send. The callback must never throw: Better Auth's resend endpoint
 * surfaces callback errors only for existing unverified accounts, which would leak account
 * existence. A failed enqueue is logged and recoverable: signing in with the correct password
 * re-sends the link (`sendOnSignIn`), and the app can call the resend endpoint.
 */
export function createAuth({ db, config, jobs, logger }: AuthDeps) {
  const enqueueEmail = async (message: EmailMessage, purpose: string, userId: string) => {
    try {
      await jobs.enqueue("email.send", message, {
        // At most one email per user and purpose per window, regardless of how often it's requested.
        singletonKey: `${purpose}:${userId}`,
        singletonSeconds: EMAIL_THROTTLE_SECONDS,
      });
    } catch (error) {
      logger.error("failed to enqueue auth email", { purpose, userId, error });
    }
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
        await enqueueEmail(passwordResetEmail(user.email, url), "reset-password", user.id);
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      // Recovery path: a correct-password sign-in on an unverified account re-sends the link.
      sendOnSignIn: true,
      autoSignInAfterVerification: true,
      expiresIn: 60 * 60,
      sendVerificationEmail: async ({ user, url }) => {
        await enqueueEmail(verificationEmail(user.email, url), "verify-email", user.id);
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
