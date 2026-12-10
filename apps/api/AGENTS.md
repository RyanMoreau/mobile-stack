# AGENTS.md — apps/api

Hono API and pg-boss worker on Bun. Modular monolith with hexagonal boundaries (ADR-008/009/010/011).

## Structure
- `src/app.ts` — HTTP composition over injected deps; exports `AppType` (the only client-visible export).
- `src/composition.ts`, `src/server.ts`, `src/worker.ts` — composition roots/entrypoints; the only files
  that read env or use Bun APIs.
- `src/modules/<domain>/` — routes, use cases and domain rules per domain. Routes and job handlers call
  the same application services. Use cases own transactions.
- `src/platform/` — adapters and ports (email, jobs, http, logging). No domain logic.
- `src/db/schema/` — Drizzle schema, private to the API. `auth.ts` is generated (`bun run auth:generate`).

## Rules
- Validate all input at the edge with contracts schemas via `validate()`; respond with contract DTOs.
- Errors: throw `HttpError(code, message)`; never leak stack traces or internals.
- No Redis/Kafka/extra stateful services (ADR-019). Background work goes through `JobQueue`, with Zod
  payloads in `job-definitions.ts` and idempotent handlers.
- Pass `{ tx }` to `jobs.enqueue` to enqueue atomically with a transaction.
- Workers wake instantly through Postgres LISTEN/NOTIFY (`JOBS_LISTEN_NOTIFY`, default on), with
  polling as the fallback. It needs a session connection, so set it to `false` behind a
  transaction-mode pooler such as PgBouncer.
- Auth is Better Auth (ADR-012). Identity ≠ customer account ≠ authorization; keep them in separate modules.
- Observability vendor is undecided (ADR-017 Proposed): use the `Logger` port, nothing else.

## Security-sensitive areas (human review required)
Read `docs/security-notes.md` before changing auth emails, job payloads or retention, sign-out or
session handling, or logging/redaction. Never log `job.data`, request bodies or auth URLs.
`JobQueue.enqueue({ tx })` is deliberately coupled to the PostgreSQL transaction type (see the
notes); don't add a generic transaction abstraction.

## Migrations (human review required)
1. Edit schema → `DATABASE_URL=… bun run db:generate -- --name <change>` → review SQL in `drizzle/`.
2. `bun run db:migrate`. Never edit an applied migration; never run against non-local databases.

## Testing (ADR-016)
- Unit: `bun run test`. Integration: `bun run test:integration` (real PostgreSQL `app_test`; guarded
  to databases ending in `_test`). Use `createTestApp()` and seeded factories; never hit production.
