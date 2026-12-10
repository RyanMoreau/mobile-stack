/**
 * Workspace import-boundary check. Run in CI, by lefthook, and by agents before handing off work:
 *   bun scripts/check-boundaries.ts
 * Rules and analysis live in ./boundaries/check.ts (regression-tested in scripts/test).
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { analyze, type SourceEntry, WORKSPACE_DIRS } from "./boundaries/check";

const root = join(import.meta.dir, "..");
const SKIP_DIRS = new Set(["node_modules", "drizzle", "dist", "build", "coverage"]);

function* sourceFiles(dir: string): Generator<string> {
  for (const entry of readdirSync(dir)) {
    if (SKIP_DIRS.has(entry) || entry.startsWith(".")) continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) yield* sourceFiles(full);
    else if (/\.(ts|tsx|mts|cts)$/.test(entry) && !/\.d\.ts$/.test(entry)) yield full;
  }
}

const entries: SourceEntry[] = [];
for (const dir of Object.values(WORKSPACE_DIRS)) {
  for (const file of sourceFiles(join(root, dir))) {
    entries.push({ path: relative(root, file), text: readFileSync(file, "utf8") });
  }
}

const violations = analyze(root, entries);
if (violations.length > 0) {
  console.error(
    `Import boundary violations (${violations.length}):\n${violations.map((v) => `  ${v.file}:${v.line}  ${v.message}`).join("\n")}`,
  );
  process.exit(1);
}
console.warn(`boundaries ok (${entries.length} files)`);
