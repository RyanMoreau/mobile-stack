/**
 * post-merge / post-rewrite / post-checkout: install dependencies after bun.lock changed.
 * Always `--frozen-lockfile`: a hook must never rewrite bun.lock (an older or newer Bun would
 * silently change its format). If the frozen install fails, the fix is the Bun version, not the lock.
 */
import { join } from "node:path";
import { pinnedBunVersion, warnOnBunMismatch } from "./bun-version";

const mismatch = warnOnBunMismatch();
const result = Bun.spawnSync(["bun", "install", "--frozen-lockfile"], {
  cwd: join(import.meta.dir, "../.."),
  stdout: "inherit",
  stderr: "inherit",
});
if (result.exitCode !== 0) {
  console.error(
    mismatch
      ? `✗ Install failed with Bun ${Bun.version}. Upgrade to ${pinnedBunVersion()} (bun upgrade), then run bun install.`
      : "✗ bun install --frozen-lockfile failed; run bun install manually to see why.",
  );
  // Don't fail the checkout/merge itself; the message above is the signal.
}
