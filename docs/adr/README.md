# Architecture decision register — Mobile Stack

_2026-12-09_

**Accepted** decisions are binding for this codebase. **Proposed** decisions remain unresolved and must not be implemented as if decided. This repository Markdown is canonical: supersede ADRs with a new record rather than silently rewriting them.

## Decision register

| ADR | Title | Status |
| --- | --- | --- |
| [001](0001-monorepo-and-bun-workspaces.md) | Monorepo and Bun workspaces | Accepted |
| [002](0002-expo-and-react-native.md) | Expo and React Native | Accepted |
| [003](0003-mvvm-and-presentation-architecture.md) | MVVM and presentation architecture | Accepted |
| [004](0004-portable-typescript-client-core.md) | Portable TypeScript client core | Accepted |
| [005](0005-valtio-for-client-state.md) | Valtio for client state | Accepted |
| [006](0006-tanstack-query-and-form.md) | TanStack Query and Form | Accepted |
| [007](0007-zod-and-shared-contracts.md) | Zod and shared contracts | Accepted |
| [008](0008-hono-and-hono-rpc.md) | Hono and Hono RPC | Accepted |
| [009](0009-modular-monolith-and-hexagonal-architecture.md) | Modular monolith and hexagonal architecture | Accepted |
| [010](0010-postgresql-and-drizzle.md) | PostgreSQL and Drizzle | Accepted |
| [011](0011-pg-boss-and-background-processing.md) | pg-boss and background processing | Accepted |
| [012](0012-better-auth-and-self-hosted-authentication.md) | Better Auth and self-hosted authentication | Accepted |
| [013](0013-smtp-adapter-and-mailpit.md) | SMTP adapter and Mailpit | Accepted |
| [014](0014-sst-and-infrastructure-portability.md) | SST and infrastructure portability | Accepted (hosting choice proposed) |
| [015](0015-api-versioning-and-mobile-update-enforcement.md) | API versioning and mobile update enforcement | Accepted |
| [016](0016-testing-and-quality-assurance.md) | Testing and quality assurance | Accepted |
| [017](0017-observability-and-structured-logging.md) | Observability and structured logging | **Proposed** |
| [018](0018-ai-assisted-engineering-workflows.md) | AI-assisted engineering workflows | Accepted |
| [019](0019-minimal-infrastructure-and-deferred-caching.md) | Minimal infrastructure and deferred caching | Accepted |
| [020](0020-repository-and-dependency-tooling.md) | Repository and dependency tooling | Accepted |

## Open decisions

Left to each project built on this stack: hosting and managed database provider (ADR-014), telemetry vendor (ADR-017), service-level targets, and any product, payment or store-compliance decisions.

## Process

1. Copy the format of an existing record; number sequentially (`NNNN-kebab-title.md`).
2. Status is one of Proposed, Accepted, Superseded by ADR-NNN, Deprecated.
3. To change an Accepted decision, write a new ADR and mark the old one `Superseded by ADR-NNN`.
   Exception: before the first release tag (`v0.1.0`), ADRs may be consolidated in place so they
   describe the baseline; the git history keeps the evolution. From `v0.1.0` on, always supersede.
4. Dependency, security, breaking-contract and migration changes need human review (ADR-018).
