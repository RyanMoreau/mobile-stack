/**
 * `bun check` is our type checker (ADR-001, ADR-020). It embeds one exact TypeScript version, while editors
 * use the repo's `typescript@7` package. Fail when they differ, so a Bun upgrade can never silently
 * change the type rules, and so `bun check` and the editor always report the same errors.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dir, "..");
const embedded = process.versions.typescript;
const installed = (
  JSON.parse(readFileSync(join(root, "node_modules/@typescript/native/package.json"), "utf8")) as {
    version: string;
  }
).version;

if (!embedded) {
  console.error("✗ This Bun has no built-in type checker; install the Bun version in package.json");
  process.exit(1);
}
if (embedded !== installed) {
  console.error(
    `✗ bun check uses TypeScript ${embedded} but the repo pins ${installed}.\n` +
      `  Align them: set "@typescript/native": "npm:typescript@${embedded}" in package.json and run bun install.`,
  );
  process.exit(1);
}
