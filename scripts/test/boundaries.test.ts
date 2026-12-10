import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { analyze } from "../boundaries/check";

/**
 * Regression tests for review finding 6. Virtual files are analyzed at real repo paths, so module
 * resolution (relative paths, workspace symlinks, node_modules) behaves exactly as in the repo.
 */
const root = join(import.meta.dirname, "../..");
const check = (path: string, text: string) => analyze(root, [{ path, text }]).map((v) => v.message);
const core = "packages/client-core/src/__probe.ts";
const app = "apps/app/src/__probe.tsx";
const contracts = "packages/contracts/src/__probe.ts";
const api = "apps/api/src/__probe.ts";

describe("rejects prohibited imports in every syntax", () => {
  it.each([
    ["static import", `import { View } from "react-native";`],
    ["side-effect import", `import "react-native";`],
    ["re-export", `export * from "react-native";`],
    ["named re-export", `export { View } from "react-native";`],
    ["namespace re-export", `export * as rn from "react-native";`],
    ["dynamic import", `const m = await import("react-native");`],
    ["require", `const m = require("react-native");`],
    ["import equals", `import rn = require("react-native");`],
    [
      "multi-line import with comments",
      `import {\n  View, // comment\n  Text,\n} from "react-native";`,
    ],
  ])("%s", (_name, text) => {
    expect(check(core, text).some((m) => m.includes("react-native"))).toBe(true);
  });

  it("rejects a relative import that reaches into another workspace (the original bypass)", () => {
    expect(check(core, `import { createApp } from "../../../apps/api/src/app";`)).toEqual([
      expect.stringContaining("parent-relative"),
    ]);
    // Disguised as same-folder: still resolved and rejected.
    expect(check(core, `import { createApp } from "./../../../apps/api/src/app";`)).toEqual([
      expect.stringContaining("reaches into api"),
    ]);
  });

  it("rejects a relative type import into another workspace too (must use the package entry)", () => {
    expect(check(core, `import type { AppType } from "./../../../apps/api/src/app";`)).toEqual([
      expect.stringContaining("reaches into api"),
    ]);
  });

  it("rejects non-literal dynamic imports it cannot verify", () => {
    expect(check(core, `const name = "react-native"; await import(name);`)).toEqual([
      expect.stringContaining("non-literal"),
    ]);
  });

  it("rejects Node built-ins and globals in client-core", () => {
    expect(check(core, `import { readFileSync } from "node:fs";`)).toEqual([
      expect.stringContaining("node:fs"),
    ]);
    expect(check(core, `import fs from "fs";`)).toEqual([expect.stringContaining('"fs"')]);
    expect(check(core, `export const url = process.env.API_URL;`)).toEqual([
      expect.stringContaining("Node globals"),
    ]);
  });

  it("rejects valtio's React entry in client-core but allows valtio/vanilla", () => {
    expect(check(core, `import { proxy } from "valtio";`)).toHaveLength(1);
    expect(check(core, `import { proxy } from "valtio/vanilla";`)).toEqual([]);
  });

  it("allows only hono/client from hono in the app and client-core", () => {
    expect(check(core, `import { hc } from "hono/client";`)).toEqual([]);
    expect(check(core, `import { Hono } from "hono";`)).toHaveLength(1);
    expect(check(app, `import { cors } from "hono/cors";`)).toHaveLength(1);
  });
});

describe("preserves the permitted type-only AppType dependency", () => {
  it.each([
    ["import type", `import type { AppType } from "@mobile-stack/api";`],
    ["inline type specifiers", `import { type AppType } from "@mobile-stack/api";`],
    ["type re-export", `export type { AppType } from "@mobile-stack/api";`],
    ["import() type", `export type A = import("@mobile-stack/api").AppType;`],
  ])("allows %s", (_name, text) => {
    expect(check(core, text)).toEqual([]);
  });

  it.each([
    ["value import", `import { AppType } from "@mobile-stack/api";`],
    ["mixed import", `import { type AppType, other } from "@mobile-stack/api";`],
    ["dynamic import", `const api = await import("@mobile-stack/api");`],
  ])("rejects a runtime %s of @mobile-stack/api", (_name, text) => {
    expect(check(core, text)).toEqual([expect.stringContaining("import type")]);
  });

  it("does not let the app import the API at all, even as a type", () => {
    expect(check(app, `import type { AppType } from "@mobile-stack/api";`)).toEqual([
      expect.stringContaining("forbidden in app"),
    ]);
  });
});

describe("absolute in-workspace imports (no ../)", () => {
  it("rejects parent-relative imports in source and tests", () => {
    expect(check(api, `import { loadConfig } from "../config/env";`)).toEqual([
      expect.stringContaining("parent-relative"),
    ]);
    expect(
      check("apps/api/test/unit/x.test.ts", `import { loadConfig } from "../../src/config/env";`),
    ).toEqual([expect.stringContaining("parent-relative")]);
  });

  it("allows #src/#test subpath imports and same-folder siblings", () => {
    expect(check(api, `import { loadConfig } from "#src/config/env";\nimport "./app";`)).toEqual(
      [],
    );
    expect(
      check(
        "apps/api/test/unit/x.test.ts",
        `import { createTestApp } from "#test/helpers/test-app";`,
      ),
    ).toEqual([]);
  });

  it("allows the app's @/ alias and resolves it within the app", () => {
    expect(check(app, `import { appConfig } from "@/config";`)).toEqual([]);
    expect(check(app, `import { createApp } from "@/../../api/src/app";`)).toEqual([
      expect.stringContaining("reaches into api"),
    ]);
  });

  it("exempts the workspace's own package.json (version reads)", () => {
    expect(check("apps/api/src/version.ts", `import pkg from "../package.json";`)).toEqual([]);
  });
});

describe("finding 2.4: relative imports must stay inside their workspace", () => {
  it("rejects relative paths that resolve outside every workspace", () => {
    expect(check(core, `import "./../../../scripts/smoke";`)).toEqual([
      expect.stringContaining("outside any workspace"),
    ]);
  });

  it("rejects relative paths into node_modules", () => {
    expect(
      check(core, `import ts from "./../../../node_modules/typescript/lib/typescript";`),
    ).toEqual([expect.stringContaining("outside any workspace")]);
  });
});

describe("workspace direction rules", () => {
  it("contracts may only use zod", () => {
    expect(check(contracts, `import { z } from "zod";`)).toEqual([]);
    expect(check(contracts, `import { Hono } from "hono";`)).toHaveLength(1);
    expect(check(contracts, `import { x } from "@mobile-stack/client-core";`)).toHaveLength(1);
  });

  it("api cannot depend on client packages", () => {
    expect(
      check(api, `import { createClientCore } from "@mobile-stack/client-core";`),
    ).toHaveLength(1);
    expect(check(api, `import { proxy } from "valtio/vanilla";`)).toHaveLength(1);
    expect(check(api, `import { Hono } from "hono";`)).toEqual([]);
  });

  it("app cannot import server libraries", () => {
    expect(check(app, `import { PgBoss } from "pg-boss";`)).toHaveLength(1);
    expect(check(app, `import { drizzle } from "drizzle-orm/node-postgres";`)).toHaveLength(1);
    expect(check(app, `import { createClientCore } from "@mobile-stack/client-core";`)).toEqual([]);
  });

  it("tests may use Node built-ins and test tooling", () => {
    expect(
      check(
        "packages/client-core/test/x.test.ts",
        `import { readFileSync } from "node:fs";\nimport { it } from "vitest";`,
      ),
    ).toEqual([]);
  });
});
