# ADR-008 — Hono and Hono RPC

**Status:** Accepted | 2026-12-09

## Context
A conventional portable HTTP API with typed TypeScript consumers is preferred.

## Decision
Use Hono REST routes and Hono RPC inferred client types where REST fits. Export API route type only; thin query wrappers preserve typed statuses and error parsing. Use web-standard APIs and explicit composition roots.

## Alternatives considered
tRPC; GraphQL; generated OpenAPI SDK; Express.

## Rationale
Portable routing and conventional HTTP integrations without a second RPC protocol.

## Consequences
Hono inference can be costly at scale; runtime validation is still required. Avoid backend runtime imports in app; split route types if needed.

## Revisit criteria
Revisit if batching, subscriptions or external SDK needs outweigh current simplicity.

## Official references
- https://hono.dev/docs/guides/rpc
- https://zod.dev/
