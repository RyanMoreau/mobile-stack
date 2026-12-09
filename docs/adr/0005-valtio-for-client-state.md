# ADR-005 — Valtio for client state

**Status:** Accepted | 2026-12-09

## Context
Mutable, class-oriented ViewModels need granular UI subscriptions without reducer boilerplate.

## Decision
Use `valtio/vanilla` in core and React bindings in views; mutate proxies through methods, read snapshots in rendering, use `ref` for non-reactive clients. Keep animation and remote cache state separate.

## Alternatives considered
Zustand; MobX; Legend-State; Redux Toolkit.

## Rationale
Natural object-oriented state with minimal ceremony.

## Consequences
Avoid proxying private-field-dependent objects; do not mutate snapshots. Test disposal, derived values and compiler interaction.

## Revisit criteria
Revisit if profiling identifies subscription problems or proxy semantics interfere with domain models.

## Official references
- https://valtio.dev/docs/api/basic/proxy
- https://github.com/pmndrs/valtio
