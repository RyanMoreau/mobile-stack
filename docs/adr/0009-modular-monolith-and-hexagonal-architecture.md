# ADR-009 — Modular monolith and hexagonal architecture

**Status:** Accepted | 2026-12-09

## Context
Unknown scale and product specifics favor simple deployment and modular boundaries.

## Decision
Organize server by domains with application use cases, domain rules, ports and adapters. Hono routes and job consumers call the same application services; inject dependencies at composition roots; transaction ownership belongs to use cases.

## Alternatives considered
Microservices; layered global controllers/services; full CQRS/event sourcing.

## Rationale
Portable, testable logic and one initial deployment boundary.

## Consequences
Avoid generic repositories and unnecessary interfaces; module boundaries need discipline.

## Revisit criteria
Extract services only for measured scaling, isolation or independent release requirements.

## Official references
- https://alistair.cockburn.us/hexagonal-architecture/
- https://hono.dev/docs/guides/rpc
