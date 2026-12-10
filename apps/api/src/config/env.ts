import { z } from "zod";

const boolean = z.enum(["true", "false", "1", "0", ""]).transform((v) => v === "true" || v === "1");

const optionalString = z
  .string()
  .optional()
  .transform((v) => (v === undefined || v === "" ? undefined : v));

const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.url(),
  BETTER_AUTH_SECRET: z.string().min(32, "BETTER_AUTH_SECRET must be at least 32 characters"),
  BETTER_AUTH_URL: z.url(),
  TRUSTED_ORIGINS: z
    .string()
    .default("")
    .transform((v) =>
      v
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    ),
  APP_SCHEME: z
    .string()
    .regex(/^[a-z][a-z0-9+.-]*$/)
    .default("mobilestack"),
  AUTH_RATE_LIMIT_ENABLED: boolean.default(true),
  // Wake job workers via Postgres LISTEN/NOTIFY. Needs a session connection: set false behind a
  // transaction-mode pooler (e.g. PgBouncer); workers then fall back to polling.
  JOBS_LISTEN_NOTIFY: boolean.default(true),
  SMTP_HOST: z.string().min(1).default("localhost"),
  SMTP_PORT: z.coerce.number().int().positive().default(1025),
  SMTP_SECURE: boolean.default(false),
  SMTP_USER: optionalString,
  SMTP_PASSWORD: optionalString,
  EMAIL_FROM: z.string().min(3).default("Mobile Stack <no-reply@localhost>"),
  MIN_SUPPORTED_BUILD_IOS: z.coerce.number().int().nonnegative().default(0),
  MIN_SUPPORTED_BUILD_ANDROID: z.coerce.number().int().nonnegative().default(0),
});

export type Env = z.infer<typeof EnvSchema>;

export interface AppConfig {
  env: Env["NODE_ENV"];
  port: number;
  databaseUrl: string;
  auth: {
    secret: string;
    baseUrl: string;
    trustedOrigins: string[];
    appScheme: string;
    rateLimitEnabled: boolean;
  };
  smtp: {
    host: string;
    port: number;
    secure: boolean;
    user: string | undefined;
    password: string | undefined;
    from: string;
  };
  versionPolicy: { minimumSupportedBuild: { ios: number; android: number; web: number } };
  jobs: { listenNotify: boolean };
}

/** Parse and validate process environment once, at a composition root. Fails fast. */
export function loadConfig(source: Record<string, string | undefined>): AppConfig {
  const result = EnvSchema.safeParse(source);
  if (!result.success) {
    const details = result.error.issues
      .map((i) => `  ${i.path.join(".")}: ${i.message}`)
      .join("\n");
    throw new Error(`Invalid environment configuration:\n${details}`);
  }
  const e = result.data;
  if (e.NODE_ENV === "production" && e.BETTER_AUTH_SECRET.startsWith("dev-only")) {
    throw new Error("Refusing to start in production with a development auth secret");
  }
  return {
    env: e.NODE_ENV,
    port: e.PORT,
    databaseUrl: e.DATABASE_URL,
    auth: {
      secret: e.BETTER_AUTH_SECRET,
      baseUrl: e.BETTER_AUTH_URL,
      trustedOrigins: e.TRUSTED_ORIGINS,
      appScheme: e.APP_SCHEME,
      rateLimitEnabled: e.AUTH_RATE_LIMIT_ENABLED,
    },
    smtp: {
      host: e.SMTP_HOST,
      port: e.SMTP_PORT,
      secure: e.SMTP_SECURE,
      user: e.SMTP_USER,
      password: e.SMTP_PASSWORD,
      from: e.EMAIL_FROM,
    },
    jobs: { listenNotify: e.JOBS_LISTEN_NOTIFY },
    versionPolicy: {
      minimumSupportedBuild: {
        ios: e.MIN_SUPPORTED_BUILD_IOS,
        android: e.MIN_SUPPORTED_BUILD_ANDROID,
        web: 0,
      },
    },
  };
}
