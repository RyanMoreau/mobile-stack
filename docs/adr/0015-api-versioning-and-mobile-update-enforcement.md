# ADR-015 — API versioning and mobile update enforcement

**Status:** Accepted | 2026-12-09

## Context
Installed clients may lag API deployments and breaking contracts can corrupt workflows.

## Decision
Version API contracts and send app version, build and platform headers. Maintain server-side minimum supported native build and compatible API/runtime policy; structured update-required response and central ViewModel. Keep version-check endpoint reachable.

## Alternatives considered
Always backward compatible; force updates only; version all endpoints on every release.

## Rationale
Coordinated compatibility and safe retirement of old contracts.

## Consequences
Headers are not a security boundary; store rollout delays can lock users out. Raise minimum only after approved build is available, include rollback and test interrupted purchases. EAS Update only for compatible runtimes.

## Revisit criteria
Revisit policy when multiple client generations or enterprise distribution demand longer support.

## Official references
- https://docs.expo.dev/eas-update/runtime-versions/
- https://hono.dev/docs/guides/rpc
