# ADR-003 — MVVM and presentation architecture

**Status:** Accepted | 2026-12-09

## Context
Keep React components focused on rendering and make workflows independently testable.

## Decision
Use feature-oriented MVVM: views render snapshots and invoke ViewModel actions; models use Zod and TypeScript; navigation and animation stay in presentation. ViewModels coordinate application services, not duplicate server caches.

## Alternatives considered
Component-centric hooks; global reducer architecture; heavyweight MVVM framework.

## Rationale
Clear ownership and independent testing; easier AI task boundaries.

## Consequences
Avoid ViewModels becoming god objects; lifecycle and subscriptions need explicit disposal. Delegate business invariants to domain services.

## Revisit criteria
Revisit if screens require excessive ceremony or cross-feature coordination becomes difficult.

## Official references
- https://learn.microsoft.com/en-us/dotnet/architecture/maui/mvvm
- https://valtio.dev/docs/api/basic/proxy
