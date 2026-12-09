# infra/

Reserved for SST infrastructure definitions (ADR-014).

**Status: gated.** SST requires a `home` provider (`aws`, `cloudflare` or `local`), and hosting,
database provider and budgets are open decisions. Nothing is defined here yet, so no provider is
implied.

The application is already structured for either option:
- Provider-specific code lives only in entrypoints (`apps/api/src/server.ts`, `src/worker.ts`) and adapters.
- `createApp()` uses web-standard APIs only, so it can be served by `Bun.serve`, a container, or a Workers entrypoint.
- The pg-boss worker needs a persistent process. A Workers deployment would need the conditional queue adapter (ADR-011).

Next step: accept a hosting ADR, then `bunx sst init` here.
