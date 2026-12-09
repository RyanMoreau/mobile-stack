# AGENTS.md — packages/client-core

Portable client logic (ADR-004): models, application services, ports, ViewModels, data access.

- **Forbidden:** React, React Native, Expo, `@tanstack/react-*`, `valtio` (React entry), Better Auth,
  Node builtins/globals. Use `valtio/vanilla` and `@tanstack/query-core`. Enforced by `bun run boundaries`.
- `@mobile-stack/api` may only be imported with `import type` (Hono RPC `AppType`).
- Platform capabilities enter through ports (`src/ports`), implemented in the app and faked in tests.
- ViewModels (ADR-003/005): state is a `proxy()` mutated only via methods; deps wrapped in `ref()`;
  hold workflow/UI state only. Server data lives in the Query cache, never duplicated in Valtio (ADR-006).
- Data access: add query/mutation option factories in `src/query`, keys via `queryKeys`, validate every
  response with `unwrap(response, Schema)`. Mutations don't retry unless idempotent.
- Tests: Vitest with fakes from `test/fakes.ts`. No network, no React.
- Gates: `bun run typecheck && bun run test` in this folder.
