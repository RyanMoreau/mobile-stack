/**
 * Generate Expo Router's typed-route declarations for apps/app only when they could have changed.
 * `expo customize tsconfig.json` regenerates `.expo/types/router.d.ts` but costs ~1s, which
 * dominated every app typecheck. Routes depend only on `src/app/**` and `app.json`.
 */
import { existsSync, readdirSync, statSync, utimesSync } from "node:fs";
import { join } from "node:path";

// The Expo app this script serves (run from any directory).
const root = join(import.meta.dir, "../apps/app");
const generated = join(root, ".expo/types/router.d.ts");

function newestMtime(path: string): number {
  const stat = statSync(path);
  if (!stat.isDirectory()) return stat.mtimeMs;
  return Math.max(
    stat.mtimeMs,
    ...readdirSync(path).map((entry) => newestMtime(join(path, entry))),
  );
}

const stale =
  process.env.CI === "true" ||
  process.env.CI === "1" ||
  !existsSync(generated) ||
  Math.max(newestMtime(join(root, "src/app")), newestMtime(join(root, "app.json"))) >
    statSync(generated).mtimeMs;

if (stale) {
  const result = Bun.spawnSync(["bunx", "expo", "customize", "tsconfig.json"], {
    cwd: root,
    stdout: "ignore",
    stderr: "inherit",
  });
  if (result.exitCode !== 0 || !existsSync(generated)) {
    console.error("✗ Could not generate Expo Router route types (expo customize tsconfig.json)");
    process.exit(1);
  }
  // Mark as fresh even if Expo left identical content untouched.
  const now = new Date();
  utimesSync(generated, now, now);
}
