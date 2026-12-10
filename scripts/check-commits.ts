/**
 * Validates commit messages already in history (CI backstop for bypassed local hooks).
 *   bun scripts/check-commits.ts            # every commit reachable from HEAD
 *   bun scripts/check-commits.ts <rev-range> # e.g. origin/main..HEAD
 */
import { validateCommitMessage } from "./commit-msg";

const range = process.argv[2] ?? "HEAD";
const log = Bun.spawnSync(["git", "log", "--format=%H%x00%B%x1e", range]);
if (log.exitCode !== 0) {
  console.error(`✗ git log ${range} failed: ${log.stderr.toString()}`);
  process.exit(1);
}

const failures: string[] = [];
let checked = 0;
for (const record of log.stdout.toString().split("\x1e")) {
  const [sha, message] = record.trim().split("\x00");
  if (!sha || message === undefined) continue;
  checked += 1;
  const errors = validateCommitMessage(message);
  if (errors.length > 0) {
    failures.push(`${sha.slice(0, 7)} "${message.split("\n")[0]}"\n    ${errors.join("\n    ")}`);
  }
}

if (failures.length > 0) {
  console.error(
    `✗ ${failures.length} commit message(s) break the convention:\n  ${failures.join("\n  ")}`,
  );
  process.exit(1);
}
console.warn(`commit messages ok (${checked} checked)`);
