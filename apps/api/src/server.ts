import { composeApi } from "./composition";
import { loadConfig } from "./config/env";
import { createJsonLogger } from "./platform/logging/logger";

const config = loadConfig(process.env);
const logger = createJsonLogger({
  level: config.env === "development" ? "debug" : "info",
  base: { service: "api" },
});
const { app, close } = await composeApi(config, logger);

const server = Bun.serve({ port: config.port, fetch: app.fetch });
logger.info("api listening", { url: server.url.toString() });

let stopping = false;
async function shutdown(signal: string) {
  if (stopping) return;
  stopping = true;
  logger.info("shutting down", { signal });
  await server.stop();
  await close();
  process.exit(0);
}
process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
