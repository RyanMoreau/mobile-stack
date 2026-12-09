/**
 * Workspace import-boundary check (ADR-001, ADR-004, ADR-008, ADR-018).
 * Fast, dependency-free, run in CI and by agents before handing off work.
 *   bun scripts/check-boundaries.ts
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

interface Rule {
  workspace: string;
  /** Module specifiers (prefix match) that may not be imported at runtime. */
  forbidden: RegExp[];
  /** Specifiers allowed only via `import type`. */
  typeOnly?: RegExp[];
  /** Source text patterns that are forbidden (globals, etc.). */
  forbiddenText?: Array<[RegExp, string]>;
}

const root = join(import.meta.dir, "..");
const NODE_BUILTINS =
  /^(node:|fs$|path$|crypto$|os$|child_process$|http$|https$|net$|stream$|buffer$|util$)/;

const rules: Rule[] = [
  {
    workspace: "packages/contracts",
    // Contracts are pure schemas: only zod and relative imports.
    forbidden: [/^(?!zod$|zod\/|\.)/],
  },
  {
    workspace: "packages/client-core",
    forbidden: [
      /^react($|\/|-dom|-native)/,
      /^expo/,
      /^@expo\//,
      /^@react-native/,
      /^better-auth/,
      /^@better-auth\//,
      /^@tanstack\/react-/,
      /^valtio$/, // use valtio/vanilla
      NODE_BUILTINS,
      /^@mobile-stack\/app/,
    ],
    typeOnly: [/^@mobile-stack\/api$/],
    forbiddenText: [
      [/\bprocess\.(env|stdout|exit)/, "Node globals (inject config via adapters)"],
      [/\bBuffer\./, "Node Buffer"],
      [/\brequire\(/, "CommonJS require"],
    ],
  },
  {
    workspace: "apps/app",
    forbidden: [
      /^@mobile-stack\/api/,
      /^drizzle-orm/,
      /^pg($|-boss)/,
      /^nodemailer/,
      /^hono\/(?!client)/,
      NODE_BUILTINS,
    ],
  },
  {
    workspace: "apps/api",
    forbidden: [/^react/, /^expo/, /^@mobile-stack\/(app|client-core)/, /^valtio/, /^@tanstack\//],
  },
];

const IMPORT = /(?:^|\n)\s*(import|export)\s+(type\s+)?(?:[^'"]*?\s+from\s+)?["']([^"']+)["']/g;
const DYNAMIC = /\bimport\(\s*["']([^"']+)["']\s*\)/g;

function* sourceFiles(dir: string): Generator<string> {
  for (const entry of readdirSync(dir)) {
    if (entry === "node_modules" || entry.startsWith(".") || entry === "drizzle") continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) yield* sourceFiles(full);
    else if (/\.(ts|tsx|mts|cts)$/.test(entry) && !/\.d\.ts$|\.config\.ts$/.test(entry)) yield full;
  }
}

const isTestFile = (path: string) =>
  /(^|\/)(test|__tests__|test-utils)\//.test(path) || /\.test\.tsx?$/.test(path);

const violations: string[] = [];
for (const rule of rules) {
  const base = join(root, rule.workspace);
  for (const file of sourceFiles(base)) {
    const rel = relative(root, file);
    const text = readFileSync(file, "utf8");
    const imports: Array<{ spec: string; typeOnly: boolean }> = [];
    for (const m of text.matchAll(IMPORT))
      imports.push({ spec: m[3] ?? "", typeOnly: Boolean(m[2]) });
    for (const m of text.matchAll(DYNAMIC)) imports.push({ spec: m[1] ?? "", typeOnly: false });

    for (const { spec, typeOnly } of imports) {
      if (rule.typeOnly?.some((r) => r.test(spec))) {
        if (!typeOnly)
          violations.push(`${rel}: "${spec}" may only be imported with \`import type\``);
        continue;
      }
      // Tests may use Node builtins (fixtures, fs).
      if (isTestFile(rel) && NODE_BUILTINS.test(spec)) continue;
      if (
        rule.forbidden.some((r) => r.test(spec)) &&
        !(rule.workspace === "packages/contracts" && isTestFile(rel))
      ) {
        violations.push(`${rel}: imports "${spec}", forbidden in ${rule.workspace}`);
      }
    }
    if (!isTestFile(rel)) {
      for (const [pattern, what] of rule.forbiddenText ?? []) {
        if (pattern.test(text))
          violations.push(`${rel}: uses ${what}, forbidden in ${rule.workspace}`);
      }
    }
  }
}

if (violations.length > 0) {
  console.error(`Import boundary violations (${violations.length}):\n  ${violations.join("\n  ")}`);
  process.exit(1);
}
console.warn("boundaries ok");
