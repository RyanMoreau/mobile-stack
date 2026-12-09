# ADR-017 — Observability and structured logging

**Status:** Proposed | 2026-12-09

## Context
Support handover and production failure diagnosis without leaking credentials or customer data.

## Decision
Propose Pino structured logs, OpenTelemetry traces/metrics and Sentry mobile/API error reporting. Correlate request and job IDs, redact sensitive values, define alerts and retention; choose exporters per runtime.

## Alternatives considered
Provider-native logs only; centralized vendor SDK everywhere; no tracing initially.

## Rationale
Faster diagnostics and consistent trace context.

## Consequences
Cost, sampling, privacy and runtime compatibility need validation; avoid PII and secrets. Provider/account selection not approved.

## Revisit criteria
Revisit after initial load tests and operational requirements; set measurable latency/error targets.

## Official references
- https://opentelemetry.io/docs/
- https://docs.sentry.io/platforms/react-native/
