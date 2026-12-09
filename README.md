# Mobile Stack

Application foundation: Bun-workspaces monorepo with an Expo app, a Hono API and pg-boss worker,
shared Zod contracts and a portable client core. Architecture decisions are in [`docs/adr/`](docs/adr/README.md).
Contributor and agent rules are in [`AGENTS.md`](AGENTS.md).

## Prerequisites
- Bun **1.4.5** (`bun upgrade`), Node **24.3+**, Docker (with Compose)
- For device work: Xcode / Android Studio or Expo Go-compatible dev build

## Quick start
```sh
bun install
bun run infra:up                      # PostgreSQL 18 (:54329) + Mailpit (SMTP :1025, UI http://localhost:8025)
cp apps/api/.env.example apps/api/.env
DATABASE_URL=postgres://app:app@localhost:54329/app_dev bun run db:migrate
bun run dev:api                       # http://localhost:3000
bun run dev:worker                    # processes queued jobs (email)
cp apps/app/.env.example apps/app/.env
bun run dev:app                       # Expo dev server
```
Sign-up emails land in Mailpit. Open the verification link, then sign in.

## Quality gates
| Command | What it runs |
| --- | --- |
| `bun run lint` | Biome format + lint (CI mode, no writes) |
| `bun run boundaries` | Workspace import rules (ADR-004/008) |
| `bun run typecheck` | TypeScript 7 `tsc` across all workspaces (app generates Expo Router types first) |
| `bun run test` | Vitest (contracts, client-core, API unit) + Jest/RNTL (app) |
| `bun run test:integration` | API on real PostgreSQL `app_test` (Better Auth, pg-boss) |
| `bun run smoke` | Real API + worker processes on Bun → PostgreSQL → Mailpit, plus client-core RPC |
| `bun run check` | lint + boundaries + typecheck + test |

## What exists
- **API:** `/health`, `/v1/version-check`, `/v1/me`, Better Auth at `/api/auth/*` (email + password,
  required verification, DB-backed rate limits, Expo plugin), client-version enforcement (HTTP 426),
  structured errors, request IDs, redacting JSON logger, pg-boss queue with transactional enqueue, SMTP email.
- **Client core:** typed Hono RPC client, Query Core with retry/lifecycle policy, Session and AppUpdate ViewModels.
- **App:** sign-in, sign-up, verification notice, account placeholder and update-required gate.

## Deliberately not built
These are left to each project (see `docs/adr/README.md`, "Open decisions"): hosting/SST stacks
(ADR-014); telemetry vendors (ADR-017); Maestro/BrowserStack device journeys; EAS project configuration.
