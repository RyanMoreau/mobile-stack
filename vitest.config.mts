import { defineConfig } from "vitest/config";

// Root-level tests for repository tooling (scripts/). Workspaces have their own configs.
export default defineConfig({
  test: { include: ["scripts/test/**/*.test.ts"] },
});
