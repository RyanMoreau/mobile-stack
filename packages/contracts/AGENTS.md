# AGENTS.md — packages/contracts

Zod schemas shared by API and clients (ADR-007). Pure: only `zod` and relative imports.

- Export schema + inferred type with the same name (`export const X = z.object(...)`, `export type X = z.infer<typeof X>`).
- Public DTOs are projections. Never mirror database tables or include secrets/internal fields.
- Every error response uses `ApiErrorResponse`; add new codes to `GenericErrorCode` deliberately.
- **Compatibility:** `fixtures/v1/*.json` are payloads shipped clients understand. If a change makes a
  fixture fail, it is breaking: introduce a new API version instead of editing the fixture.
  Add a fixture for each new public response.
- Breaking changes need human review (ADR-018).
- Gates: `bun run typecheck && bun run test` in this folder.
