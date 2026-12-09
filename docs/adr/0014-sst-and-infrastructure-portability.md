# ADR-014 — SST and infrastructure portability

**Status:** Accepted (hosting choice proposed) | 2026-12-09

## Context
Infrastructure should be repeatable without committing domain code to a provider.

## Decision
Use SST TypeScript infrastructure definitions in `infra/`; isolate provider-specific bindings in entrypoints/adapters. Conventional Bun/container plus pg-boss or Cloudflare Workers with queue adapter are options; choose one after discovery.

## Alternatives considered
Manual deployment; Terraform/OpenTofu; provider-specific templates.

## Rationale
Repeatable environments and infrastructure in same language.

## Consequences
SST does not make providers interchangeable; persistent data migrations and secrets/state access require planning. Hosting, database provider and budgets unresolved.

## Revisit criteria
Revisit if infrastructure ownership, compliance or provider support changes.

## Official references
- https://sst.dev/docs/
- https://developers.cloudflare.com/queues/
