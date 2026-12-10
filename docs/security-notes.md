# Security notes

Residual risks and deliberate trade-offs in the current foundation. Each note names the code that
implements it and what would change the decision. Review this file whenever those areas change.

## Authentication emails and job payloads

**Where:** `apps/api/src/modules/auth/auth.ts`, `apps/api/src/platform/jobs/pg-boss-job-queue.ts`

- Verification and password-reset links are bearer credentials until they expire after **1 hour**
  (`emailVerification.expiresIn`; Better Auth's reset default). They are stored in the pg-boss
  `email.send` job payload so the worker can send them.
- **Retention:** unsent jobs are deleted after 1h (the link would be dead anyway). Completed and
  failed jobs are deleted 1h after finishing. Dead-letter jobs are kept 24h for operational
  visibility, by which point the links have expired.
- **Residual risk:** anyone with read access to the `pgboss` schema can use a link during its
  1-hour lifetime. Payloads are not encrypted at rest; this was considered and declined for now
  (2026-12-09) to avoid coupling job storage to auth-secret rotation. Revisit if database read
  access is shared beyond the API and its operators, or if link lifetimes grow.
- **Logs:** workers log job name and id only, never `job.data`. Errors pass through the
  fail-closed redactor (`platform/logging/logger.ts`), which scrubs `token=` and similar URL
  parameters, bearer tokens, cookies, JWT-shaped strings and URL credentials.
- **Enqueue failures** are logged and never surfaced to the caller. Surfacing them would reveal
  account existence through Better Auth's resend endpoint. Recovery paths: sign in with the
  correct password (`sendOnSignIn` re-sends the link), or use "Resend email" in the app (a
  constant-time response, rate-limited by Better Auth to 3 per minute).
- **Throttle:** at most one auth email per user and purpose per 60s (pg-boss `singletonKey` +
  `singletonSeconds`).

## Sign-out

**Where:** `apps/app/src/adapters/better-auth-gateway.ts`, `packages/client-core/src/features/session/`

- Local credentials (SecureStore cookie and cached session, including chunked keys) are always
  removed, even offline. Server revocation is best effort with a 5s timeout. `signOut()` reports
  `revoked: false` when the server could not confirm.
- Deletion is **verified**: the adapter reads the keys back after deleting them. If the device
  refuses (for example, the keychain is unavailable), sign-out still completes, `localCleared` is
  false, the user is told to restart and sign out again, and an in-process kill switch stops the
  credential being sent again until the next successful sign-in.
- **Residual risk:** if deletion failed *and* the server could not be reached, the persisted
  cookie can restore the session after an app restart. `restore()` then revalidates with the
  server, so it only works while that server session is still valid.
- **Residual risk:** after an offline sign-out, the server-side session stays valid until it
  expires, so a copy of the cookie taken earlier would keep working. Mitigation options for
  later: shorter session lifetime, or a "sign out everywhere" action.
- Better Auth Expo 1.7.30 already clears local storage when the server answers sign-out with an
  error. It does **not** when the request never completes (offline/timeout), which is the case
  our adapter covers. The 500-response test exists to catch a regression in a future upgrade.

## Session validation

- A session is considered valid only after the server confirms it: `restore()` never trusts
  cached data. A 401 from any API call (query, mutation or direct) signs the user out centrally
  and clears both local credentials and the Query cache.
- Each API request records the **session generation** when it starts, and the generation changes
  on every sign-in, sign-out and invalidation. A 401 belonging to an earlier session (for example,
  a slow request from the previous account) is ignored, so it can't sign out the current user. Connectivity failures produce `unreachable`, never
  `signedOut`, so a flaky network does not discard valid credentials.

## Logging

- Redaction fails closed: values past the depth limit are reported as `[truncated]`, cycles as
  `[circular]`, unreadable properties as `[unreadable]`. Raw data is never emitted. Logging never
  throws. The redactor is pattern-based and cannot recognize every secret format, so do not log
  request bodies or job payloads.

## Secret scanning

**Where:** `lefthook.yml` (staged files), `.github/workflows/ci.yml` (whole repo)

- ripsecrets (single Rust binary, pinned and checksum-verified in CI) detects known key formats
  (e.g. GitHub, Stripe) and high-entropy values in secret-like assignments. Gitignored files
  such as `.env` are skipped.
- **Detection:** in testing it caught 60/60 realistic credentials (GitHub tokens, Stripe live keys,
  AWS secret keys). **Residual risk:** it is heuristic. Low-entropy values (e.g. hex-only strings)
  can pass its randomness check, and unknown formats rely on that check. Treat it as a net, not
  a guarantee. The tool has had no release since
  May 2025; revisit if it falls behind.
- Allowlisting uses `// pragma: allowlist secret` (`#` in YAML), reserved for deliberately fake
  fixtures and public values such as release checksums.
- Directory scans skip hidden paths, so CI passes `.github` explicitly. Other dot-directories
  (e.g. `.claude`, `.vscode`) are only checked by the pre-commit hook, which scans staged files
  by name.

## Known coupling (not a risk)

- `JobQueue.enqueue({ tx })` takes the Drizzle/PostgreSQL transaction type, which ties the
  queue port to a same-database queue (true for pg-boss). This is accepted for the modular
  monolith (review finding 8). If a non-PostgreSQL queue adapter is ever needed, use an outbox
  rather than a generic transaction abstraction.
