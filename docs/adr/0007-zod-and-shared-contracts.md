# ADR-007 — Zod and shared contracts

**Status:** Accepted | 2026-12-09

## Context
Compile-time types alone do not validate untrusted data or older app clients.

## Decision
Use `packages/contracts` for Zod schemas, inferred DTOs, discriminated unions, request/response and structured error schemas. Validate at trust boundaries; keep DB schemas private; version breaking changes.

## Alternatives considered
Generated OpenAPI clients; TypeScript interfaces alone; database schema as API contract.

## Rationale
Runtime validation and shared vocabulary without code generation.

## Consequences
Avoid leaking secrets or internal fields. Explicitly validate responses where needed; maintain compatibility fixtures.

## Revisit criteria
Revisit if non-TypeScript consumers require a published language-neutral specification.

## Official references
- https://zod.dev/
- https://hono.dev/docs/guides/rpc
