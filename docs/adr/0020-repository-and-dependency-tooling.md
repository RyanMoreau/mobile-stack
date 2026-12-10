# ADR-020 — Repository and dependency tooling

**Status:** Accepted | 2026-12-09

## Context
ADR-001 chose Bun workspaces, TypeScript 7 type checking, Biome and GitHub Actions, but left
dependency management, commit conventions, changelog, secret scanning and import style open.
Every added tool is another dependency to install, update and trust. Bun 1.4 now covers much of
this natively.

## Decision
**Bun first.** Before adding a tool or dependency for repository work, check whether Bun already
does it. Record a new ADR when Bun replaces an existing choice.

- **Dependencies:** Bun only. `bun install` with catalogs, `bun outdated` / `bun update -i` for
  upgrades, `bun audit` for advisories (fails on high/critical), `bun why` / `bun patch` as needed.
  No update bots (Dependabot, Renovate): they can't respect Expo's version pins and add noise.
  Expo-managed packages move only through `bunx expo install` at SDK upgrades. Upgrades are a
  deliberate, periodic `build(deps)` change.
- **Advisories:** `bun audit` runs in CI on every push, in a weekly scheduled workflow, and in
  pre-push when dependency files change.
- **Hooks:** lefthook, scoped by changed paths and their dependents; never auto-installs into a
  shared `core.hooksPath`.
- **Commits:** Conventional Commits with required workspace scopes and readability rules
  (`scripts/commit-msg.ts`). PRs are squash-merged, so the PR title is linted in CI. History stays
  linear.
- **Changelog:** git-cliff (single Rust binary), strict (`require_conventional`,
  `fail_on_unmatched_commit`), generated at release time by `bun run release <version>`, which
  creates an annotated tag; CI verifies it on tags.
- **Secret scanning:** ripsecrets (single Rust binary) in pre-commit on staged files and in CI on
  the repo (pinned, checksum-verified).
- **Type checking:** `bun check --no-script` in every workspace, hook and CI. It embeds one exact
  TypeScript version; `scripts/check-ts-version.ts` fails the gate unless that equals the repo's
  `typescript@7` (`@typescript/native`), which stays installed for editors and for emitting
  declarations. Same version means the same type system: it reported identical diagnostics to
  the native `tsc` in testing and ran 2–3× faster. `--no-script` is required, because `bun check`
  otherwise runs a package's own `check` script.
- **Imports:** no `../` inside a workspace. Packages and the API use package.json subpath imports
  (`#src/*`, `#test/*`), the app uses Expo's `@/*` tsconfig alias, and other workspaces are
  imported by package name only. Enforced by the syntax-aware boundary checker.

**Evaluated and not adopted (existing tools are stronger):**
- `bun fmt`: Biome also lints; keep Biome.
- `bun test`: Vitest (ADR-016), plus Jest for React Native.
- Bun runtime APIs (`Bun.sql`, `Bun.cron`, `Bun.s3`, …): allowed only in entrypoints and adapters,
  because tests run on Node. `Bun.cron` does not replace durable pg-boss scheduling (ADR-011).

## Alternatives considered
Native `tsc` as the type checker; Dependabot or Renovate version updates; Dependabot alerts; gitleaks; Husky + commitlint;
changesets; per-push changelog regeneration; tsconfig `paths` everywhere; `#/` subpath imports
(rejected by Node and TypeScript).

## Rationale
Fewer installed tools and moving parts; native single binaries over JS dependency trees; checks
that run where they're cheapest (staged files locally, everything in CI).

## Consequences
Developers install ripsecrets once (`brew install ripsecrets`). Advisories surface through CI and
the weekly audit rather than a bot. Upgrades depend on someone running the routine
(`docs/onboarding.md`). ripsecrets has had no release since May 2025 and is heuristic; see
`docs/security-notes.md`. A linear, squash-merge history is required by the strict changelog.

## Revisit criteria
Revisit when Bun adds or improves a capability we cover with another tool, when ripsecrets stops
being maintained, when upgrade lag becomes a problem in practice, or when the team outgrows
solo review (CODEOWNERS, branch protection).

## Official references
- https://bun.sh/docs/pm/catalogs
- https://bun.sh/docs/cli/outdated
- https://bun.sh/docs/pm/cli/audit
- https://github.com/evilmartians/lefthook
- https://git-cliff.org/docs/
- https://github.com/sirwart/ripsecrets
- https://nodejs.org/api/packages.html#subpath-imports
