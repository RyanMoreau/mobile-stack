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
   bun run typecheck     # TypeScript 7 native compiler (tsc) in every workspace
   bun run test          # unit tests (Vitest; Jest for the app)
   bun run test:integration   # API against real PostgreSQL (needs `bun run infra:up`)
   bun run smoke         # real API + worker + Mailpit end-to-end
   ```
   `bun run format` applies Biome fixes.
4. Report what you ran and the results. Do not claim gates passed without running them.

## Toolchain
- Bun 1.4.5 (`packageManager`), isolated linker (`bunfig.toml`). Declare every dependency you
  import: phantom dependencies do not resolve.
- Shared versions live in the root `package.json` `workspaces.catalog`; reference with `"catalog:"`.
- TypeScript 7 (`tsc`, native) is the checker. `typescript` resolves to TS 6 (`tsc6`) only as an API
  fallback for tools that need the JS compiler API. Don't "upgrade" that alias.
- Node ≥ 24.3 is required for Vitest, Jest and Expo CLI; the API itself runs on Bun.
