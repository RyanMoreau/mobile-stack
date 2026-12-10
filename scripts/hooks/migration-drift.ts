/**
 * pre-commit (when the API's Drizzle schema changes): fail if the schema no longer matches the
 * committed migrations. Runs drizzle-kit offline against a throwaway copy of `drizzle/`, so the
 * repository is never modified.
 */
import { cpSync, existsSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";

const api = join(import.meta.dir, "../../apps/api");
const scratch = ".drift-check"; // relative: drizzle-kit mangles absolute --out paths
const scratchPath = join(api, scratch);

rmSync(scratchPath, { recursive: true, force: true });
try {
  cpSync(join(api, "drizzle"), scratchPath, { recursive: true });
  const before = new Set(readdirSync(scratchPath));
  const result = Bun.spawnSync(
    [
      "bunx",
      "drizzle-kit",
      "generate",
      "--dialect",
      "postgresql",
      "--schema",
      "src/db/schema/index.ts",
      "--out",
      `./${scratch}`,
      "--name",
      "drift_check",
    ],
    { cwd: api, stdout: "pipe", stderr: "pipe", stdin: "ignore" },
  );
  const created = existsSync(scratchPath)
    ? readdirSync(scratchPath).filter((f) => !before.has(f))
    : [];
  if (result.exitCode !== 0 || created.length > 0) {
    console.error(
      "✗ The Drizzle schema changed but no migration was generated.\n" +
        "  Fix: cd apps/api && DATABASE_URL=… bun run db:generate -- --name <change>, review the SQL, then stage it.",
    );
    process.exit(1);
  }
} finally {
  rmSync(scratchPath, { recursive: true, force: true });
}
