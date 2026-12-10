/**
 * Verifies that the committed CHANGELOG.md matches what git-cliff generates for HEAD.
 * CHANGELOG.md is written at release time (`bun run release <version>`), so CI runs this only for
 * version tags: the tagged commit must carry its own changelog.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dir, "..");
const generated = Bun.spawnSync(["bunx", "git-cliff"], { cwd: root, stderr: "ignore" });
if (generated.exitCode !== 0) {
  console.error("✗ git-cliff failed; run `bun run changelog` to see why");
  process.exit(1);
}
const committed = Bun.spawnSync(["git", "show", "HEAD:CHANGELOG.md"], {
  cwd: root,
  stderr: "ignore",
});
const normalize = (text: string) => `${text.trimEnd()}\n`;
const expected = normalize(generated.stdout.toString());
const actual = committed.exitCode === 0 ? normalize(committed.stdout.toString()) : "";

if (expected !== actual) {
  const working = normalize(readFileSync(join(root, "CHANGELOG.md"), "utf8"));
  const hint =
    working === expected
      ? "CHANGELOG.md is regenerated but not committed."
      : "CHANGELOG.md doesn't reflect your commits.";
  console.error(`✗ ${hint}\n  Releases must be cut with: bun run release <version>`);
  process.exit(1);
}
console.warn("changelog up to date");
