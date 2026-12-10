# ADR-018 — AI-assisted engineering workflows

**Status:** Accepted | 2026-12-09

## Context
Parallel AI work should not undermine shared contracts or ownership boundaries.

## Decision
Use scoped AGENTS.md, isolated Git worktrees, domain-specific tasks, shared contracts first and review gates. Require lint, type checking (`bun check`) and relevant tests; human reviews dependencies, security, breaking contracts and migrations. Keep ADRs canonical in `docs/adr`.

## Alternatives considered
One agent editing everything; unrestricted parallel branches; undocumented architecture.

## Rationale
Clear task boundaries and reviewable changes for maintainers.

## Consequences
Agents can still introduce defects; protect secrets, prohibit production mutations, resolve conflicts and review generated code.

## Revisit criteria
Revisit if team size or CI latency warrants more orchestration.

## Official references
- https://agents.md/
- https://docs.github.com/en/get-started/using-git/about-git
