# ADR-010 — PostgreSQL and Drizzle

**Status:** Accepted | 2026-12-09

## Context
Accounts, sessions, background jobs and future product data require reliable, transactional persistence.

## Decision
Use PostgreSQL as authoritative store and Drizzle for typed SQL/migrations. Enforce constraints, foreign keys and transaction boundaries; use cursor pagination, connection pooling, backups and tested restores. Keep database models separate from public DTOs.

## Alternatives considered
Document database; D1; ORM alternatives; separate databases per domain.

## Rationale
ACID transactions and SQL visibility; one initial stateful service.

## Consequences
Migrations, pooling and query plans require operational care; benchmark against actual workload. Managed provider remains open.

## Revisit criteria
Revisit database topology on measured load or residency requirements.

## Official references
- https://www.postgresql.org/docs/current/tutorial-transactions.html
- https://orm.drizzle.team/docs/overview
