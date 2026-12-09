/**
 * Entry used only by the Better Auth CLI (`bun run auth:generate`) to emit the Drizzle schema.
 * It never connects: the CLI reads the configuration shape. Do not import at runtime.
 */
import { drizzle } from "drizzle-orm/node-postgres";
import { loadConfig } from "../../config/env";
import { silentLogger } from "../../platform/logging/logger";
import { createAuth } from "./auth";

const config = loadConfig({
  DATABASE_URL: "postgres://unused:unused@localhost:5432/unused",
  BETTER_AUTH_SECRET: "cli-only-secret-cli-only-secret-cli-only",
  BETTER_AUTH_URL: "http://localhost:3000",
});

export const auth = createAuth({
  db: drizzle.mock() as never,
  config,
  jobs: { enqueue: async () => {} },
  logger: silentLogger,
});
