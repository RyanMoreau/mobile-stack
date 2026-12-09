# ADR-004 — Portable TypeScript client core

**Status:** Accepted | 2026-12-09

## Context
Future changes to the mobile presentation framework should preserve as much behavior as possible.

## Decision
Create `packages/client-core` with pure TypeScript models, application services, ports, vanilla Valtio ViewModels, Hono RPC data access and Query Core. Inject auth/storage/network/platform adapters; no React, Expo or native imports in core.

## Alternatives considered
Keep all logic in React hooks; share only data types; create a universal UI abstraction.

## Rationale
Reuse business logic in another JavaScript framework while rebuilding UI and platform integrations.

## Consequences
Native Swift/Kotlin migration still requires porting or a JS runtime. Enforce import boundaries and test using fake adapters.

## Revisit criteria
Revisit abstraction boundaries if a second client exposes real differences; do not prebuild a universal UI.

## Official references
- https://github.com/pmndrs/valtio
- https://tanstack.com/query/latest/docs/reference/QueryClient
- https://hono.dev/docs/guides/rpc
