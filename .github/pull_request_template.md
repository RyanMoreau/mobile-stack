<!--
PR title = the squash-merge commit = a changelog entry. Use: type(scope): subject
e.g. feat(api): add version-check endpoint   (see AGENTS.md#commits-and-hooks)
-->

## What and why

<!-- What changes for users or developers, and why. Link the issue or ADR if there is one. -->

## How it was verified

- [ ] `bun run check` (lint, boundaries, typecheck, unit tests)
- [ ] `bun run test:integration` (if the API, database or jobs changed)
- [ ] `bun run smoke` (if auth, email, jobs or API wiring changed)
- [ ] Ran the app (simulator or device) (if UI or client behaviour changed)

## Needs human review (ADR-018)

Tick everything that applies; each one needs an explicit reviewer sign-off.

- [ ] New or upgraded **dependency**
- [ ] **Security-sensitive** change: auth, sessions, credentials, logging/redaction, job payloads (see `docs/security-notes.md`)
- [ ] **Breaking contract** in `packages/contracts` (needs a new API version and fixture review)
- [ ] **Database migration** (`apps/api/drizzle/`)
- [ ] Touches a **Proposed** ADR area (observability) or hosting
- [ ] Architecture change: needs a new or superseding ADR in `docs/adr/`

## Notes for the reviewer

<!-- Anything non-obvious: trade-offs, follow-ups, screenshots. -->
