# ADR-011 — pg-boss and background processing

**Status:** Accepted | 2026-12-09

## Context
Background work needs durability without another stateful service.

## Decision
Use pg-boss first for conventional persistent worker deployments; define Zod job payloads and plain handlers behind queue ports. Cloudflare Queues adapter is conditional, not built initially. Use transaction-aware enqueue where supported or outbox for cross-system delivery; idempotent handlers.

## Alternatives considered
Redis queues; Kafka; Cloudflare Queues as default; synchronous work only.

## Rationale
PostgreSQL-backed jobs and portable business logic.

## Consequences
A hosted Worker is not a persistent pg-boss poller; test Bun/driver compatibility, retries, scheduling, shutdown and dead letters. Delivery is not exactly-once business execution.

## Revisit criteria
Revisit transport when deployment choice or measured throughput requires it.

## Official references
- https://github.com/timgit/pg-boss
- https://developers.cloudflare.com/queues/
