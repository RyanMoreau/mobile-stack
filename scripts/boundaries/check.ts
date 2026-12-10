/**
 * Syntax-aware workspace boundary analysis (ADR-001, ADR-004, ADR-008, ADR-018; review finding 6).
 *
 * Uses the TypeScript compiler API (the repo's `typescript` package, TS 6 JS API) to:
 *  - parse every import form: static/side-effect imports, re-exports (`export … from`),
 *    `import x = require()`, `require()`, dynamic `import()`, and type positions `import("x").T`;
 *  - resolve each specifier with TypeScript module resolution (bundler mode, symlinks followed),
 *    so relative paths into another workspace are caught, not only package names.
 *
 * Exported as a pure function so it can be regression-tested with virtual files.
 */
import { builtinModules } from "node:module";
import { relative, resolve, sep } from "node:path";
import ts from "typescript";

export type Workspace = "api" | "app" | "client-core" | "contracts";

export const WORKSPACE_DIRS: Record<Workspace, string> = {
  api: "apps/api",
  app: "apps/app",
  "client-core": "packages/client-core",
  contracts: "packages/contracts",
};

interface Rule {
  /** Other workspaces this one may depend on at runtime (through their package entry). */
  workspaces: Workspace[];
  /** Workspaces that may be imported only with type-only syntax, through the package entry. */
  typeOnlyWorkspaces?: Workspace[];
  /** External packages (by package name) that are forbidden. */
  forbiddenPackages?: RegExp[];
  /** External packages that are the only ones allowed (everything else forbidden). */
  allowedPackagesOnly?: RegExp[];
  /** Forbid Node built-ins in non-test source. */
  noNodeBuiltins?: boolean;
  /** Forbid Node globals (`process.*`, `Buffer`, `__dirname`, `require`) in non-test source. */
  noNodeGlobals?: boolean;
}

export const RULES: Record<Workspace, Rule> = {
  contracts: {
    workspaces: [],
    allowedPackagesOnly: [/^zod$/],
    noNodeBuiltins: true,
    noNodeGlobals: true,
  },
  "client-core": {
    workspaces: ["contracts"],
    typeOnlyWorkspaces: ["api"],
    forbiddenPackages: [
      /^react(-dom|-native)?$/,
      /^react-native-/,
      /^expo(-|$)/,
      /^@expo\//,
      /^@react-native/,
      /^better-auth$/,
      /^@better-auth\//,
      /^@tanstack\/react-/,
    ],
    noNodeBuiltins: true,
    noNodeGlobals: true,
  },
  app: {
    workspaces: ["client-core", "contracts"],
    forbiddenPackages: [/^drizzle-orm$/, /^drizzle-kit$/, /^pg$/, /^pg-boss$/, /^nodemailer$/],
    noNodeBuiltins: true,
  },
  api: {
    workspaces: ["contracts"],
    forbiddenPackages: [/^react/, /^expo/, /^@expo\//, /^valtio$/, /^@tanstack\//],
  },
};

/** Subpath-level restrictions that a package-name rule cannot express. */
const FORBIDDEN_SPECIFIERS: Partial<Record<Workspace, RegExp[]>> = {
  // Only the RPC client is needed on the device; the server runtime must not be bundled.
  app: [/^hono(\/(?!client$).*)?$/],
  // valtio's root entry pulls React bindings; core must use valtio/vanilla.
  "client-core": [/^hono(\/(?!client$).*)?$/, /^valtio$/, /^valtio\/(?!vanilla(\/|$)).*/],
};

/**
 * In-workspace absolute import aliases. Packages use package.json subpath imports (`#src/*`,
 * `#test/*`), which TypeScript resolves natively. The app uses Expo's tsconfig `paths` alias
 * (`@/*`), because Jest and Metro don't support `imports` targets with .ts/.tsx fallbacks.
 */
const PATH_ALIASES: Partial<Record<Workspace, Record<string, string>>> = {
  app: { "@/": "src/" },
};

/** `../` is never needed: use `#src/…`/`#test/…` (packages) or `@/…` (app). package.json is exempt. */
const PARENT_RELATIVE = /^\.\.\//;
const PACKAGE_JSON = /(^|\/)package\.json$/;

export interface SourceEntry {
  /** Repo-relative path, e.g. "packages/client-core/src/x.ts". */
  path: string;
  text: string;
}

export interface Violation {
  file: string;
  line: number;
  message: string;
}

interface ImportRef {
  specifier: string;
  typeOnly: boolean;
  line: number;
}

const NODE_BUILTINS = new Set(builtinModules.flatMap((m) => [m, `node:${m}`]));

/** Tests and tool configs (vitest/drizzle/jest configs) are not shipped runtime code. */
export function isTestPath(path: string): boolean {
  return (
    /(^|\/)(test|__tests__|test-utils)\//.test(path) ||
    /\.test\.tsx?$/.test(path) ||
    /(^|\/)[\w-]+\.config\.ts$/.test(path)
  );
}

export function workspaceOf(repoRelativePath: string): Workspace | undefined {
  const normalized = repoRelativePath.split(sep).join("/");
  return (Object.keys(WORKSPACE_DIRS) as Workspace[]).find(
    (w) => normalized === WORKSPACE_DIRS[w] || normalized.startsWith(`${WORKSPACE_DIRS[w]}/`),
  );
}

function packageName(specifier: string): string {
  const parts = specifier.split("/");
  return specifier.startsWith("@") ? parts.slice(0, 2).join("/") : (parts[0] ?? specifier);
}

/** Collect every module reference in a file, with whether it is type-only. */
export function collectImports(
  fileName: string,
  text: string,
): { imports: ImportRef[]; nodeGlobals: number[] } {
  const kind = fileName.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const source = ts.createSourceFile(fileName, text, ts.ScriptTarget.Latest, true, kind);
  const imports: ImportRef[] = [];
  const nodeGlobals: number[] = [];
  const lineOf = (node: ts.Node) =>
    source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
  const push = (literal: ts.Node | undefined, typeOnly: boolean, at: ts.Node) => {
    if (literal && ts.isStringLiteralLike(literal))
      imports.push({ specifier: literal.text, typeOnly, line: lineOf(at) });
    else imports.push({ specifier: "<non-literal>", typeOnly, line: lineOf(at) });
  };

  const visit = (node: ts.Node): void => {
    if (ts.isImportDeclaration(node)) {
      const clause = node.importClause;
      const named = clause?.namedBindings;
      const allNamedTypeOnly =
        named !== undefined &&
        ts.isNamedImports(named) &&
        named.elements.length > 0 &&
        named.elements.every((e) => e.isTypeOnly) &&
        clause?.name === undefined;
      push(node.moduleSpecifier, Boolean(clause?.isTypeOnly) || allNamedTypeOnly, node);
    } else if (ts.isExportDeclaration(node) && node.moduleSpecifier) {
      const named = node.exportClause;
      const allNamedTypeOnly =
        named !== undefined &&
        ts.isNamedExports(named) &&
        named.elements.length > 0 &&
        named.elements.every((e) => e.isTypeOnly);
      push(node.moduleSpecifier, node.isTypeOnly || allNamedTypeOnly, node);
    } else if (
      ts.isImportEqualsDeclaration(node) &&
      ts.isExternalModuleReference(node.moduleReference)
    ) {
      push(node.moduleReference.expression, node.isTypeOnly, node);
    } else if (ts.isImportTypeNode(node)) {
      const arg = node.argument;
      push(ts.isLiteralTypeNode(arg) ? arg.literal : undefined, true, node);
    } else if (ts.isCallExpression(node)) {
      const callee = node.expression;
      if (callee.kind === ts.SyntaxKind.ImportKeyword) {
        push(node.arguments[0], false, node);
      } else if (ts.isIdentifier(callee) && callee.text === "require") {
        push(node.arguments[0], false, node);
        nodeGlobals.push(lineOf(node));
      } else if (
        ts.isPropertyAccessExpression(callee) &&
        ts.isIdentifier(callee.expression) &&
        ["jest", "vi"].includes(callee.expression.text) &&
        ["mock", "requireActual", "importActual"].includes(callee.name.text)
      ) {
        push(node.arguments[0], false, node);
      }
    } else if (ts.isPropertyAccessExpression(node) && ts.isIdentifier(node.expression)) {
      if (["process", "Buffer"].includes(node.expression.text)) nodeGlobals.push(lineOf(node));
    } else if (ts.isIdentifier(node) && ["__dirname", "__filename"].includes(node.text)) {
      nodeGlobals.push(lineOf(node));
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return { imports, nodeGlobals };
}

const COMPILER_OPTIONS: ts.CompilerOptions = {
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  resolveJsonModule: true,
  allowImportingTsExtensions: true,
  allowArbitraryExtensions: true,
  jsx: ts.JsxEmit.Preserve,
};

export function analyze(root: string, entries: SourceEntry[]): Violation[] {
  const violations: Violation[] = [];
  const host = ts.sys;
  const cache = ts.createModuleResolutionCache(root, (f) => f, COMPILER_OPTIONS);

  for (const entry of entries) {
    const from = workspaceOf(entry.path);
    if (!from) continue;
    const rule = RULES[from];
    const test = isTestPath(entry.path);
    const absolute = resolve(root, entry.path);
    const { imports, nodeGlobals } = collectImports(absolute, entry.text);
    const report = (line: number, message: string) =>
      violations.push({ file: entry.path, line, message });

    if (rule.noNodeGlobals && !test) {
      for (const line of nodeGlobals)
        report(line, `uses Node globals (process/Buffer/require/__dirname), forbidden in ${from}`);
    }

    for (const ref of imports) {
      const { specifier, typeOnly, line } = ref;
      if (specifier === "<non-literal>") {
        if (!test)
          report(line, "dynamic import/require with a non-literal specifier cannot be checked");
        continue;
      }
      if (NODE_BUILTINS.has(specifier)) {
        if (rule.noNodeBuiltins && !test)
          report(line, `imports Node built-in "${specifier}", forbidden in ${from}`);
        continue;
      }
      if (FORBIDDEN_SPECIFIERS[from]?.some((r) => r.test(specifier))) {
        report(line, `imports "${specifier}", forbidden in ${from}`);
        continue;
      }

      if (PARENT_RELATIVE.test(specifier) && !PACKAGE_JSON.test(specifier)) {
        report(
          line,
          `parent-relative import "${specifier}"; use an absolute alias (#src/…, #test/… or @/… in the app)`,
        );
        continue;
      }

      const alias: [string, string] | undefined = Object.entries(PATH_ALIASES[from] ?? {}).find(
        ([prefix]) => specifier.startsWith(prefix),
      );
      const lookup: string = alias
        ? resolve(root, WORKSPACE_DIRS[from], alias[1], specifier.slice(alias[0].length))
        : specifier;
      const resolved: ts.ResolvedModuleFull | undefined = ts.resolveModuleName(
        lookup,
        absolute,
        COMPILER_OPTIONS,
        host,
        cache,
      ).resolvedModule;
      const resolvedPath: string | undefined = resolved
        ? relative(root, resolved.resolvedFileName).split(sep).join("/")
        : undefined;
      const insideNodeModules = resolvedPath?.includes("node_modules/") ?? false;
      const target: Workspace | undefined =
        resolvedPath && !insideNodeModules ? workspaceOf(resolvedPath) : undefined;
      const isRelative =
        specifier.startsWith(".") || specifier.startsWith("/") || alias !== undefined;

      if (isRelative && !resolvedPath) {
        report(line, `cannot resolve "${specifier}"`);
        continue;
      }
      if (isRelative && target === undefined && !PACKAGE_JSON.test(specifier)) {
        // Review finding 2.4: relative paths must stay inside their own workspace.
        report(
          line,
          `relative import "${specifier}" resolves outside any workspace (${resolvedPath})`,
        );
        continue;
      }

      if (target && target !== from) {
        // Cross-workspace: only through the package name, never by relative path.
        if (isRelative) {
          report(
            line,
            `relative import "${specifier}" reaches into ${target}; import it by package name`,
          );
          continue;
        }
        if (rule.typeOnlyWorkspaces?.includes(target)) {
          if (!typeOnly)
            report(line, `"${specifier}" (${target}) may only be imported with \`import type\``);
          continue;
        }
        if (!rule.workspaces.includes(target))
          report(line, `imports workspace ${target} ("${specifier}"), forbidden in ${from}`);
        continue;
      }
      if (target === from || isRelative) continue; // own workspace

      // External package.
      const pkg = packageName(specifier);
      if (pkg.startsWith("@mobile-stack/")) {
        // A workspace package that did not resolve into the repo (e.g. not installed): judge by name.
        const named = (Object.keys(WORKSPACE_DIRS) as Workspace[]).find(
          (w) => `@mobile-stack/${w}` === pkg,
        );
        if (
          named &&
          named !== from &&
          !rule.workspaces.includes(named) &&
          !(typeOnly && rule.typeOnlyWorkspaces?.includes(named))
        ) {
          report(line, `imports workspace ${named} ("${specifier}"), forbidden in ${from}`);
        }
        continue;
      }
      if (test) continue; // tests may use test tooling and fixtures freely
      if (rule.allowedPackagesOnly && !rule.allowedPackagesOnly.some((r) => r.test(pkg))) {
        report(
          line,
          `imports package "${pkg}", only ${rule.allowedPackagesOnly.map(String).join(", ")} allowed in ${from}`,
        );
      } else if (rule.forbiddenPackages?.some((r) => r.test(pkg))) {
        report(line, `imports package "${pkg}", forbidden in ${from}`);
      }
    }
  }
  return violations;
}
