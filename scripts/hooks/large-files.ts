/**
 * pre-commit: block accidentally staged large files (videos, exports, bundles, dumps).
 *   bun scripts/hooks/large-files.ts <staged files…>
 * Measures the staged blob, not the working-tree file. Raise MAX_BYTES deliberately if needed.
 */
const MAX_BYTES = 5 * 1024 * 1024;

const tooLarge: string[] = [];
for (const file of process.argv.slice(2)) {
  const size = Bun.spawnSync(["git", "cat-file", "-s", `:${file}`], {
    stdout: "pipe",
    stderr: "ignore",
  });
  if (size.exitCode !== 0) continue; // deleted or not staged as a blob
  const bytes = Number(size.stdout.toString().trim());
  if (bytes > MAX_BYTES) tooLarge.push(`${file} (${(bytes / 1024 / 1024).toFixed(1)} MB)`);
}
if (tooLarge.length > 0) {
  console.error(
    `✗ Staged files exceed ${MAX_BYTES / 1024 / 1024} MB:\n  ${tooLarge.join("\n  ")}\n` +
      "  Unstage them (git restore --staged <file>) or store large assets outside git.",
  );
  process.exit(1);
}
