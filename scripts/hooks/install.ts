/**
 * Wire up lefthook's git hooks (`bun run hooks:install`). Rerun when lefthook.yml adds a hook type.
 *
 * Lefthook refuses to install while `core.hooksPath` is set (e.g. a global hooks folder shared by
 * all repos) unless `--force` is passed. In that case we install into that folder: lefthook's shims
 * are generic and do nothing in repos without a lefthook config. We never unset the user's
 * core.hooksPath (`--reset-hooks-path`), because other repos may rely on it.
 */
const git = (args: string[]) =>
  Bun.spawnSync(["git", ...args], { stdout: "pipe", stderr: "ignore" })
    .stdout.toString()
    .trim();

const hooksPath = git(["config", "--get", "core.hooksPath"]);
const args = ["lefthook", "install"];
if (hooksPath) {
  args.push("--force");
  console.warn(`core.hooksPath is set (${hooksPath}); installing lefthook's shims there.`);
}

const result = Bun.spawnSync(["bunx", ...args], { stdout: "inherit", stderr: "inherit" });
if (result.exitCode !== 0) process.exit(result.exitCode ?? 1);
console.warn("Git hooks installed. Check with: lefthook run post-merge");
