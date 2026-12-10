# AGENTS.md — Mobile Stack

Instructions for AI agents and humans working in this repository. Scoped `AGENTS.md` files in each
workspace add rules for that area; the closest file to the code you edit wins on conflicts.

## Source of truth
- Security trade-offs and residual risks: `docs/security-notes.md`.
- Architecture decisions: `docs/adr/` (canonical). Read `docs/adr/README.md` before structural changes.
- **Accepted** ADRs are binding. **Proposed** ADRs (017 observability) are
  *unresolved*: do not implement them as if decided.
- Never silently rewrite an ADR. Propose a new ADR that supersedes it.

## Hard rules
- Do not invent product requirements (business rules, pricing, UI design). If a task needs one,
  stop and ask.
- Do not choose hosting, database, telemetry or email providers; do not deploy anything.
- Never read, print, or commit secrets. `.env` files are gitignored; use `.env.example`.
  ripsecrets scans staged files (pre-commit) and the repo (CI). `// pragma: allowlist secret` is
  only for deliberately fake fixtures, with a comment saying so.
- Never run commands against non-local databases or services.
- Dependency, security, breaking-contract and migration changes require human review (ADR-018).

## Layout
| Path | Purpose | Notes |
| --- | --- | --- |
| `apps/api` | Hono API + pg-boss worker on Bun | Modular monolith, hexagonal (ADR-008/009) |
| `apps/app` | Expo / React Native app | Views only; logic lives in client-core (ADR-002/003) |
| `packages/contracts` | Zod schemas and DTOs | Shared API vocabulary (ADR-007) |
| `packages/client-core` | Portable client logic | No React/Expo/native imports (ADR-004) |
| `infra/` | SST definitions | Gated: hosting provider undecided (ADR-014) |

Dependency direction: `app → client-core → contracts`, `api → contracts`, and `client-core → api` **type-only**.
`bun run boundaries` enforces this.

### Imports
- Other workspaces: by package name only (`@mobile-stack/contracts`), never by relative path.
- Inside a workspace: absolute aliases, **never `../`** (enforced by `bun run boundaries`):
  - packages and the API use package.json subpath imports: `#src/…` and `#test/…`;
  - the app uses Expo's tsconfig alias `@/…`. Jest and Metro can't resolve `imports` targets with
    .ts/.tsx fallbacks, which the app's .tsx files need.
- Same-folder siblings may use `./x`. A workspace's own `package.json` may be imported relatively.
- `#/…` is deliberately not used: Node and TypeScript reject the `#/` prefix.

## Workflow (ADR-018)
1. Change **contracts first** when an API shape changes, then the API, then client-core, then the app.
2. One domain per task; prefer an isolated git worktree for parallel agent work.
3. Before handing off, run the gates relevant to what you touched:
   ```sh
   bun run lint          # Biome (format + lint), no writes
   bun run boundaries    # workspace import rules
   bun run typecheck     # bun check (TypeScript 7) in every workspace
   bun run test          # unit tests (Vitest; Jest for the app)
   bun run test:integration   # API against real PostgreSQL (needs `bun run infra:up`)
   bun run smoke         # real API + worker + Mailpit end-to-end
   ```
   `bun run format` applies Biome fixes.
4. Report what you ran and the results. Do not claim gates passed without running them.

## Commits and hooks
- Conventional Commits with a required workspace scope, enforced by the `commit-msg` hook
  (`scripts/commit-msg.ts`): `type(scope): subject`, e.g. `feat(api): add version-check endpoint`.
  - Types: feat, fix, docs, refactor, perf, test, build, ci, chore, revert. Use `!` for breaking changes.
  - Scopes (which part changed): api, app, contracts, client-core, infra, adr, repo, deps. Up to 3,
    comma-separated; beyond that use `repo` and list the areas as body bullets. No `docs`/`ci`
    scopes: those are types (`docs(api): …`, `ci(repo): …`).
  - Subject: imperative, lowercase, no trailing period, header ≤ 72 chars. It becomes a
    CHANGELOG.md line, so it must say what changed: vague ("update stuff"), placeholder (wip/tmp),
    past-tense ("added …") and very short subjects are rejected. At most 3 scopes.
- Lefthook (`lefthook.yml`), scoped by staged/pushed paths and their dependents:
  - pre-commit: Biome on staged files (auto-fix and re-stage), boundaries, typecheck of affected workspaces.
  - pre-commit also guards: staged files over 5 MB; `bun.lock` out of sync with `package.json`;
    Drizzle schema changes without a migration; app dependencies outside the Expo SDK.
  - pre-push: unit tests of affected workspaces; `bun audit` when dependencies change.
  - post-merge / post-rewrite / post-checkout: `bun install` when `bun.lock` changed.
  Integration and smoke tests are not hooked; run them yourself and rely on CI.
- Never bypass hooks (`LEFTHOOK=0`, `--no-verify`) to hand off work.
- If you add a new hook type to `lefthook.yml` (e.g. `post-merge`), tell the user to rerun
  `bun run hooks:install`; hooks never install themselves.
- `CHANGELOG.md` is generated at release time (`bun run release <version>`); never edit it by hand
  and don't regenerate it in feature work. Good commit subjects are the changelog, and `- ` bullet
  lines in a commit body become nested changelog items, so summarize multi-part commits as bullets.
- PRs are squash-merged: the **PR title** becomes the commit on `main`, so it must follow the
  convention (CI checks it). Keep history linear: no merge commits.

## Toolchain
- **Bun first** (ADR-020): before adding a tool or dependency for repository work, check whether
  Bun already does it (`bun --help`). If Bun replaces an existing choice, write a new ADR.
- Bun 1.4.5 exactly, pinned in `package.json` (`packageManager`) and `mise.toml`; commits and CI
  fail on any other version. Bump both together. Isolated linker (`bunfig.toml`). Declare every dependency you
  import: phantom dependencies do not resolve.
- Shared versions live in the root `package.json` `workspaces.catalog`; reference with `"catalog:"`.
- `bun check` is the type checker (ADR-001, ADR-020); always call it with `--no-script`. It embeds one exact
  TypeScript version, and the gate fails unless that equals the repo's `typescript@7`
  (`@typescript/native`, kept for editors). After a Bun upgrade, align that alias if the gate says so.
- `typescript` resolves to TS 6 (`tsc6`) only as an API fallback for tools that need the JS compiler
  API. Don't "upgrade" that alias.
- Node ≥ 24.3 is required for Vitest, Jest and Expo CLI; the API itself runs on Bun.
