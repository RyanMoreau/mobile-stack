# ADR-013 — SMTP adapter and Mailpit

**Status:** Accepted | 2026-12-09

## Context
Developers need deterministic local email without production credentials or vendor lock-in.

## Decision
Define email port and SMTP adapter; Mailpit captures local mail. Use in-memory test adapter and configured SMTP production provider. Better Auth callbacks use same port; send retryable noncritical messages via jobs.

## Alternatives considered
Provider-specific SDK; external SMTP sandbox for all development.

## Rationale
Realistic local testing and replaceable email provider.

## Consequences
SMTP credentials, TLS, deliverability, SPF/DKIM/DMARC and retry semantics need operational setup. Cloudflare deployment may need HTTP email adapter or external worker.

## Revisit criteria
Revisit transport if runtime restrictions, volume or delivery analytics require it.

## Official references
- https://mailpit.axllent.org/
- https://nodemailer.com/smtp
