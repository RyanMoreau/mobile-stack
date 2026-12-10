import { readFileSync } from "node:fs";
import { join } from "node:path";

/** The Bun version the repo pins (`packageManager`), e.g. "1.4.5". */
export function pinnedBunVersion(): string {
  const pkg = JSON.parse(readFileSync(join(import.meta.dir, "../../package.json"), "utf8")) as {
    packageManager?: string;
  };
  return pkg.packageManager?.replace(/^bun@/, "") ?? "";
}

/** Warn (don't fail) when the running Bun differs from the pinned one: lockfile output can differ. */
export function warnOnBunMismatch(): boolean {
  const pinned = pinnedBunVersion();
  if (pinned && Bun.version !== pinned) {
    console.warn(
      `⚠ Bun ${Bun.version} differs from the pinned ${pinned} (package.json packageManager).\n` +
        `  Different Bun versions can write bun.lock differently. Run: bun upgrade (to ${pinned}).`,
    );
    return true;
  }
  return false;
}
