# ADR-016 — Testing and quality assurance

**Status:** Accepted | 2026-12-09

## Context
AI-assisted changes and graphics performance need automated and physical-device verification.

## Decision
Use Vitest for pure modules, Faker seeded factories, Hono `app.request` integration with real test PostgreSQL, React Native Testing Library, Maestro journeys and BrowserStack physical devices. CI runs lint/typecheck/tests; EAS builds. No MSW requirement.

## Alternatives considered
MSW; emulator-only tests; manual-only QA; dedicated mock server.

## Rationale
Reproducible failures and realistic API integration; device coverage without owning a farm.

## Consequences
Separate deterministic fixtures from randomness; never hit production. Remote streaming is not a substitute for local performance profiling; validate native toolchain.

## Revisit criteria
Revisit test runner compatibility and device matrix after profiling and actual usage.

## Official references
- https://vitest.dev/
- https://hono.dev/docs/guides/testing
- https://docs.maestro.dev/
- https://www.browserstack.com/app-live
