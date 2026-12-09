# ADR-019 — Minimal infrastructure and deferred caching

**Status:** Accepted | 2026-12-09

## Context
Initial scale is unknown; more stateful services create operational cost and consistency risks.

## Decision
Start with PostgreSQL as only stateful backend service (including jobs/auth), Query cache on client, image/CDN caching for public media. Avoid Redis/Valkey, Kubernetes, Kafka and dedicated search initially. Never treat cached balances as authoritative.

## Alternatives considered
Redis from day one; separate services for all domains; distributed cache for every query.

## Rationale
Lower operating cost and simpler failure modes.

## Consequences
Tune indexes, query plans and pools; monitor saturation. Rate limiting and coordination may eventually require external infrastructure.

## Revisit criteria
Add cache only after measured repeat-read cost, saturation or explicit distributed coordination requirement; define invalidation and consistency first.

## Official references
- https://www.postgresql.org/docs/current/runtime-config-resource.html
- https://tanstack.com/query/latest/docs/framework/react/overview
