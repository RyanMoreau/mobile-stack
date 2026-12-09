# ADR-006 — TanStack Query and Form

**Status:** Accepted | 2026-12-09

## Context
Remote data needs caching, retry and invalidation; account forms require validation.

## Decision
Use Query Core in portable data access; React Query bindings in views. Thin domain `queryOptions`/`mutationOptions` factories wrap Hono RPC. TanStack Form with Zod at UI edge; centralize typed errors and invalidation; no duplicate server cache in Valtio.

## Alternatives considered
tRPC integration; manual fetch/state; React Hook Form.

## Rationale
Keeps HTTP and server state explicit while delivering ergonomic hooks.

## Consequences
Configure React Native focus/connectivity, retry only safe or idempotent operations; prevent stale account data on logout.

## Revisit criteria
Revisit if offline synchronization or real-time query requirements exceed ordinary cache semantics.

## Official references
- https://tanstack.com/query/latest/docs/framework/react/overview
- https://tanstack.com/form/latest/docs/overview
- https://tanstack.com/query/latest/docs/reference/QueryClient
