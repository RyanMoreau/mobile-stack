/**
 * pre-commit (when a package.json or bun.lock is staged): the committed lockfile must match the
 * committed manifests, otherwise CI's `bun install --frozen-lockfile` fails after the push.
 */
import { join } from "node:path";
import { warnOnBunMismatch } from "./bun-version";

warnOnBunMismatch(); // a different Bun can report drift that isn't there

const root = join(import.meta.dir, "../..");
const sh = (cmd: string[]) => Bun.spawnSync(cmd, { cwd: root, stdout: "pipe", stderr: "pipe" });

const frozen = sh(["bun", "install", "--frozen-lockfile", "--ignore-scripts"]);
if (frozen.exitCode !== 0) {
  console.error(
    "✗ bun.lock is out of date with package.json.\n  Fix: bun install && git add bun.lock",
  );
  process.exit(1);
}
// The working-tree lockfile matches, but is that version the one being committed?
if (sh(["git", "diff", "--quiet", "--", "bun.lock"]).exitCode !== 0) {
  console.error("✗ bun.lock has unstaged changes that this commit needs.\n  Fix: git add bun.lock");
  process.exit(1);
}
