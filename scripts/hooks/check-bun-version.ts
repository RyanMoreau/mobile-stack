/**
 * pre-commit and CI: the running Bun must be the pinned one, and mise.toml must agree with
 * package.json "packageManager". A different Bun can rewrite bun.lock in another format and makes
 * `bun check` use a different TypeScript, so this fails rather than warns.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pinnedBunVersion } from "./bun-version";

const root = join(import.meta.dir, "../..");
const pinned = pinnedBunVersion();
const mise = readFileSync(join(root, "mise.toml"), "utf8").match(/^\s*bun\s*=\s*"([^"]+)"/m)?.[1];
const errors: string[] = [];

if (!pinned) errors.push('package.json has no "packageManager": "bun@x.y.z"');
if (mise !== pinned) {
  errors.push(
    `mise.toml pins bun ${mise ?? "(none)"} but package.json pins ${pinned}; make them equal`,
  );
}
if (Bun.version !== pinned) {
  errors.push(
    `running Bun ${Bun.version}, but this repo pins ${pinned}.\n` +
      "    Fix: mise install (with mise activated), or install Bun " +
      `${pinned}: curl -fsSL https://bun.sh/install | bash -s "bun-v${pinned}"`,
  );
}

if (errors.length > 0) {
  console.error(
    `✗ Bun version check failed:\n  - ${errors.join("\n  - ")}\n  See docs/onboarding.md.`,
  );
  process.exit(1);
}
