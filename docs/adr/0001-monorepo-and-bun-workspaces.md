# ADR-001 — Monorepo and Bun workspaces

**Status:** Accepted | 2026-12-09

## Context
A single team owns mobile and API development; shared types and AI work boundaries must stay consistent.

## Decision
Use `apps/app`, `apps/api`, `packages/contracts` and `packages/client-core`; root `infra/` for SST. Bun workspaces and one lockfile; strict native TypeScript compiler (tsgo), Biome and GitHub Actions. No Turbo initially.

## Alternatives considered
Separate repositories; npm/pnpm workspaces; Turborepo.

## Rationale
Atomic contract changes, fewer toolchains and reproducible dependency resolution. Metro handles app bundling independently.

## Consequences
Shared dependency changes can affect multiple workspaces; pin compatible versions and test Expo Router generated types. Keep a conventional compiler fallback if necessary.

## Revisit criteria
Revisit Turbo when measured CI costs justify task caching; revisit toolchain on Expo compatibility failures.

## Official references
- https://bun.sh/docs/pm/workspaces
- https://github.com/microsoft/typescript-go
- https://docs.expo.dev/guides/monorepos/
