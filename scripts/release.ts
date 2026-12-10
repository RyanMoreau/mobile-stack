/**
 * Cut a release: regenerate CHANGELOG.md for the new version, commit it, and create an annotated
 * tag. Does not push. Usage:
 *   bun run release 0.1.0 [--message "Core foundation"]
 * Then review and push: git push origin main --follow-tags
 */
import { join } from "node:path";

const root = join(import.meta.dir, "..");
const args = process.argv.slice(2);
const version = args[0];
const messageIndex = args.indexOf("--message");
const message = messageIndex >= 0 ? args[messageIndex + 1] : undefined;

function run(cmd: string[], opts: { quiet?: boolean } = {}): string {
  const result = Bun.spawnSync(cmd, {
    cwd: root,
    stdout: "pipe",
    stderr: opts.quiet ? "pipe" : "inherit",
  });
  if (result.exitCode !== 0) {
    console.error(`✗ ${cmd.join(" ")} failed`);
    process.exit(1);
  }
  return result.stdout.toString().trim();
}

if (!version || !/^\d+\.\d+\.\d+(-[0-9A-Za-z.]+)?$/.test(version)) {
  console.error("usage: bun run release <semver> [--message <text>]   e.g. bun run release 0.1.0");
  process.exit(1);
}
const tag = `v${version}`;
if (run(["git", "status", "--porcelain"], { quiet: true }) !== "") {
  console.error("✗ Working tree is not clean; commit or remove changes first");
  process.exit(1);
}
if (run(["git", "branch", "--show-current"], { quiet: true }) !== "main") {
  console.error("✗ Releases are cut from main");
  process.exit(1);
}
if (run(["git", "tag", "--list", tag], { quiet: true }) !== "") {
  console.error(`✗ Tag ${tag} already exists`);
  process.exit(1);
}

run(["bunx", "git-cliff", "--tag", tag, "--output", "CHANGELOG.md"], { quiet: true });
run(["git", "add", "CHANGELOG.md"]);
run(["git", "commit", "-m", `chore(repo): release ${tag}`]);
run(["git", "tag", "-a", tag, "-m", message ? `${tag}: ${message}` : tag]);
console.warn(`Created ${tag}. Review CHANGELOG.md, then: git push origin main --follow-tags`);
