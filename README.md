# Mobile Stack

An opinionated full-stack mobile starter: an Expo app, a Hono API and pg-boss worker on Bun,
PostgreSQL, self-hosted auth with Better Auth, and shared Zod contracts, in one Bun-workspaces
monorepo. Auth, sessions, background jobs, email and app-version enforcement already work end to
end. Your product goes on top.

![`bun run smoke`: the API and worker on Bun, PostgreSQL, the job queue and Mailpit, checked end to end in about 1.3 seconds](docs/media/smoke-test.gif)

- **End-to-end types.** Zod contracts are shared by the API and clients; the app calls the API
  through a typed Hono RPC client.
- **Portable client core.** ViewModels, queries and session logic live in plain TypeScript
  (`packages/client-core`), with no React or Expo imports. The app is views only (MVVM).
- **Self-hosted auth.** Better Auth with email and password, required verification, DB-backed rate
  limits and secure credential storage on device.
- **Offline-aware sessions.** Server-validated restore, central 401 handling, and an "unreachable"
  state that keeps valid credentials when the network is flaky.
- **Background jobs on PostgreSQL.** pg-boss with transactional enqueue and LISTEN/NOTIFY wake-ups.
  No Redis needed.
- **Mobile version enforcement.** Clients below the minimum version get HTTP 426 and a sticky
  update-required screen.
- **Agent-ready.** Scoped `AGENTS.md` files, enforced import boundaries and documented decisions
  give AI coding agents and humans the same rules to follow.
- **Quality gates.** Biome, TypeScript 7, unit tests, real-PostgreSQL integration tests and an
  end-to-end smoke test, run by git hooks and CI.

Every significant choice is recorded in [`docs/adr/`](docs/adr/README.md). Contributor and agent
rules are in [`AGENTS.md`](AGENTS.md), security trade-offs in
[`docs/security-notes.md`](docs/security-notes.md), and a longer walkthrough in
[`docs/onboarding.md`](docs/onboarding.md).

## Layout
| Path | What it is |
| --- | --- |
| `apps/api` | Hono API + pg-boss worker on Bun (modular monolith, hexagonal) |
| `apps/app` | Expo / React Native app (Expo Router) |
| `packages/contracts` | Zod schemas and DTOs shared by API and clients |
| `packages/client-core` | Portable client logic: ViewModels, Query, RPC client |
| `infra/` | SST definitions placeholder (hosting is left to you) |

Dependency direction: `app → client-core → contracts`, `api → contracts`, and
`client-core → api` type-only. `bun run boundaries` enforces it.

## Prerequisites
- [mise](https://mise.jdx.dev) (`brew install mise`), activated in your shell
  (`eval "$(mise activate zsh)"` at the end of `~/.zshrc`): provides the pinned Bun **1.4.5** and
  Node **24** from `mise.toml`. Commits fail on any other Bun.
- ripsecrets (`brew install ripsecrets`): the pre-commit secret scan requires it.
- Docker (with Compose).
- For device work: Xcode / Android Studio, or an Expo dev build.

## Quick start
```sh
mise trust && mise install            # pinned Bun + Node for this repo
bun install
bun run hooks:install                 # git hooks (see below)
bun run infra:up                      # PostgreSQL 18 (:54329) + Mailpit (SMTP :1025, UI http://localhost:8025)
cp apps/api/.env.example apps/api/.env
DATABASE_URL=postgres://app:app@localhost:54329/app_dev bun run db:migrate
bun run dev:api                       # http://localhost:3000
bun run dev:worker                    # processes queued jobs (email)
cp apps/app/.env.example apps/app/.env
bun run dev:app                       # Expo dev server
```
Sign-up emails land in Mailpit. Open the verification link, then sign in.

## Making it yours
The project name appears in a few places. Search for `mobile-stack`, `mobilestack` and
`Mobile Stack` and replace them:
- package scope `@mobile-stack/*` (every `package.json`, imports, `scripts/boundaries/check.ts`);
- app name, slug, deep-link scheme and bundle identifiers in `apps/app/app.json`;
- `APP_SCHEME` and `EMAIL_FROM` in `apps/api/.env.example` and `apps/api/src/config/env.ts`;
- the Better Auth `appName` in `apps/api/src/modules/auth/auth.ts`;
- `.github/CODEOWNERS`.

Then run `bun install` to refresh `bun.lock`, and `bun run check`.

## What's included
- **API:** `/health`, `/v1/version-check`, `/v1/me`, Better Auth at `/api/auth/*` (email + password,
  required verification with resend and re-send on sign-in, DB-backed rate limits, Expo plugin),
  client-version enforcement (HTTP 426), structured errors, request IDs, a fail-closed redacting JSON
  logger, pg-boss jobs (transactional enqueue, LISTEN/NOTIFY wake-ups, short retention) and SMTP email.
- **Client core:** typed Hono RPC client, Query Core with retry/lifecycle policy, Session ViewModel
  and AppUpdate ViewModel (sticky update-required gate).
- **App:** sign-in, sign-up with verification resend, an account placeholder, retry when the server
  is unreachable, the update-required gate, and sign-out that always clears stored credentials.
- **Repository:** Bun workspaces with catalogs, git hooks, Conventional Commits, git-cliff releases,
  secret scanning, dependency audits and CI with an end-to-end smoke test.

## Not included
- **Hosting and deployment.** Bring your own. `infra/` is a placeholder and the hosting choice is
  open (ADR-014).
- **A telemetry vendor.** Logging goes through a `Logger` port; the vendor is open (ADR-017).
- **Device journey tests** (Maestro/BrowserStack) and **EAS project configuration.**
- **Product features.** The signed-in screen is a placeholder for yours.

## Quality gates
| Command | What it runs |
| --- | --- |
| `bun run lint` | Biome format + lint (CI mode, no writes) |
| `bun run boundaries` | Workspace import rules (ADR-004/008); no `../` imports |
| `bun run typecheck` | `bun check` (TypeScript 7, version-guarded) across all workspaces; app regenerates Expo Router types when routes change |
| `bun run test` | Vitest (contracts, client-core, API unit) + Jest/RNTL (app) |
| `bun run test:integration` | API on real PostgreSQL `app_test` (Better Auth, pg-boss) |
| `bun run smoke` | Real API + worker processes on Bun → PostgreSQL → Mailpit, plus client-core RPC |
| `bun run check` | lint + boundaries + typecheck + test |
| `bun run deps:audit` | `bun audit`, failing on high/critical advisories (`deps:outdated` lists upgrades) |

## Git hooks
```sh
bun run hooks:install   # after cloning, and again when lefthook.yml adds a new hook type
```
Path-scoped lefthook checks: Bun version, secrets, large files, lockfile sync, migration drift,
Expo SDK versions, Biome, boundaries and type checks on commit; unit tests and `bun audit` on push;
a frozen `bun install` after pulls. Commits must follow `type(scope): subject`
(see [`AGENTS.md`](AGENTS.md#commits-and-hooks)).

## Changelog and releases
`CHANGELOG.md` is generated by git-cliff when a release is cut, not on every commit:
```sh
bun run changelog:preview   # unreleased changes
bun run release 0.2.0       # regenerate CHANGELOG.md, commit and tag v0.2.0 locally; then push --follow-tags
```

## License
[MIT](LICENSE)
