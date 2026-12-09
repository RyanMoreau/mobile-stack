# ADR-012 — Better Auth and self-hosted authentication

**Status:** Accepted | 2026-12-09

## Context
Avoid per-user identity vendor coupling while maintaining secure account flows.

## Decision
Embed Better Auth in Hono using existing PostgreSQL/Drizzle. Put native client integration behind auth port; separate identity from customer account and authorization. Configure secure session storage, verification, rate limits, revocation and recovery.

## Alternatives considered
Clerk; Auth0; Cognito; standalone identity server.

## Rationale
No separate authentication service or mandatory core per-user fees; data ownership.

## Consequences
Team owns security updates, email and abuse controls. Verify Expo deep links, cookies/session handling and OAuth flows; provider selection and step-up policy remain open.

## Revisit criteria
Revisit managed provider if compliance or operational burden requires it.

## Official references
- https://better-auth.com/docs/integrations/expo
- https://better-auth.com/docs/integrations/hono
