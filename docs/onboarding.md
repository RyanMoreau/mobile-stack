# Developer onboarding

From a fresh clone to a running app, and how to make your first change. The rules live in
[`AGENTS.md`](../AGENTS.md) (root and per workspace) and the decisions in [`docs/adr/`](adr/README.md).
This guide only links to them.

## 1. Prerequisites

| Tool | Version | Notes |
| --- | --- | --- |
| mise | latest | **Recommended.** `brew install mise`, then add `eval "$(mise activate zsh)"` to `~/.zshrc`. Installs and switches to the repo's pinned Bun and Node (`mise.toml`) whenever you enter the repo |
| Bun | 1.4.5 exactly | Via mise. Pinned in `package.json` (`packageManager`) and `mise.toml`; commits fail on any other version |
| Node | 24 | Via mise. Vitest, Jest and Expo CLI run on Node; the API runs on Bun |
| Docker | with Compose | PostgreSQL and Mailpit for local development |
| Xcode / Android Studio | current | Only for running the app on a simulator or emulator |
| lefthook | any 2.x | Optional globally; `bun run hooks:install` uses the repo's pinned copy |
| ripsecrets | 0.1.x | Secret scanner; the pre-commit hook requires it. macOS: `brew install ripsecrets`. Linux: `cargo install ripsecrets` or a [release binary](https://github.com/sirwart/ripsecrets/releases) |

## 2. First run

```sh
brew install mise ripsecrets          # tool versions + secret scanner (see table above)
mise trust && mise install            # in the repo: installs the pinned Bun and Node
bun --version                         # must print 1.4.5
bun install
bun run hooks:install                 # wires up every hook (pre-commit, pre-push, post-merge, …)
bun run infra:up                      # PostgreSQL 18 (:54329) + Mailpit (SMTP :1025, UI :8025)

cp apps/api/.env.example apps/api/.env
cp apps/app/.env.example apps/app/.env
DATABASE_URL=postgres://app:app@localhost:54329/app_dev bun run db:migrate

bun run check                         # lint, boundaries, typecheck, unit tests: everything green?
```

Run the stack in three terminals:

```sh
bun run dev:api                       # http://localhost:3000 (curl /health)
bun run dev:worker                    # sends queued emails
bun run dev:app                       # Expo; press i for the iOS simulator
```

Sign up in the app. The verification email arrives in Mailpit at http://localhost:8025; open
the link, then sign in. On a physical device, set `EXPO_PUBLIC_API_URL` in `apps/app/.env` to
your machine's LAN IP.

## 3. Find your way around

| Path | What it is | Read first |
| --- | --- | --- |
| `apps/api` | Hono API + pg-boss worker on Bun | `apps/api/AGENTS.md` |
| `apps/app` | Expo / React Native app (views only) | `apps/app/AGENTS.md` |
| `packages/client-core` | Portable client logic: ViewModels, Query, RPC client | `packages/client-core/AGENTS.md` |
| `packages/contracts` | Zod schemas shared by API and clients | `packages/contracts/AGENTS.md` |
| `docs/adr` | Architecture decisions (canonical) | `docs/adr/README.md` |
| `docs/security-notes.md` | Security trade-offs and residual risks | Before touching auth, jobs, logging |

Dependency direction: `app → client-core → contracts`, `api → contracts`, `client-core → api`
(type-only). Imports inside a workspace are absolute (`#src/…`, `#test/…`, or `@/…` in the app),
never `../`. `bun run boundaries` enforces all of this.

## 4. Making a change

1. **Branch** from `main`. Keep work small and focused on one domain.
2. **Order:** change contracts first, then the API, then client-core, then the app.
   A typical feature:
   - `packages/contracts`: schema, type and a v1 compatibility fixture
   - `apps/api/src/modules/<domain>/`: routes, use case and rules; chain the routes into
     `createApp()` so they appear in `AppType`; integration test with `createTestApp()`
   - `packages/client-core`: query/mutation factory (with `unwrap`) and a ViewModel if there is
     workflow state; tests with fakes
   - `apps/app`: a thin route in `src/app/` and a screen in `src/features/`; RNTL tests
3. **Commit** using `type(scope): subject`. Hooks explain any rejection. They also catch
   oversized files, a stale `bun.lock`, schema changes without a migration and Expo version drift,
   and they run `bun install` for you after a pull that changes `bun.lock`. Put a `- ` bullet
   summary in the body of multi-part commits.
4. **Verify:** hooks run the affected checks. Before opening a PR, run `bun run check`, plus
   `bun run test:integration` and `bun run smoke` when the API, auth or jobs changed.
5. **Open a PR.** Its title becomes the squash-merge commit and changelog entry, so it must follow
   the same convention (CI checks it). Fill in the template's human-review checklist.

## 5. Releases

`CHANGELOG.md` is generated at release time, never edited by hand:

```sh
bun run changelog:preview             # what the next release will contain
bun run release 0.2.0 --message "…"   # regenerates CHANGELOG.md, commits, tags v0.2.0 (local)
git push origin main --follow-tags    # CI verifies the tagged changelog
```

## 6. Upgrading dependencies

No update bots or Dependabot: they can't respect Expo's version pins and they flood PRs. Bun does
both jobs: `bun outdated`/`bun update` for upgrades and `bun audit` for advisories. Upgrade on purpose,
monthly or at each Expo SDK release, as one `build(deps): …` PR:

```sh
bun run deps:outdated                 # what's behind, across all workspaces and the catalog
bun update -i                         # pick updates (catalog entries update in one place)
cd apps/app && bunx expo install --check   # Expo-managed packages: only move via expo install
bun run check && bun run test:integration && bun run smoke
```

- `react`, `react-native` and `expo-*` must match the Expo SDK, even when `bun outdated` shows a
  newer "latest". Change them only with `bunx expo install --fix` during an SDK upgrade.
- Dependency changes need human review (ADR-018): tick the box in the PR template.
- Vulnerabilities: `bun run deps:audit` fails on high/critical advisories (`bun audit` lists
  everything). CI runs it on every push and weekly, so new advisories surface without bots.
  Moderates in Expo-pinned packages are fixed by the next SDK upgrade.

## 7. Troubleshooting

- **Import or boundary errors:** run `bun run boundaries`; the message names the rule.
- **Phantom dependency (`Cannot find module` in one workspace):** Bun's isolated linker requires
  every import to be declared in that workspace's `package.json`.
- **Expo version mismatch:** `cd apps/app && bun run deps:check`; install native modules with
  `bunx expo install <pkg>`.
- **Integration tests refuse to run:** they only run against a database whose name ends in
  `_test` (`TEST_DATABASE_URL`).
- **"Bun version check failed":** you're not on the pinned Bun. With mise: `mise install` and
  make sure mise is activated in your shell (`mise doctor`). Different Bun versions write
  `bun.lock` differently, and `bun check` follows the TypeScript version built into Bun.
- **Upgrading Bun for the repo:** change `packageManager` in `package.json` *and* `bun` in
  `mise.toml` in the same commit, then `mise install`. The typecheck gate may ask you to align
  `typescript@7` with the new Bun's built-in TypeScript.
- **A hook doesn't run** (e.g. no `bun install` after a pull): run `bun run hooks:install` again.
  It's needed after `lefthook.yml` adds a new hook type, because hooks never install themselves.
  Check with `lefthook run post-merge`.
- **Secret scan flags a test fixture:** if the value is fake and needed, append
  `// pragma: allowlist secret` on that line and say why in a comment. Never do this for a real
  credential: rotate it, then remove it from history.
- **Stuck emails:** is `bun run dev:worker` running? Check Mailpit at http://localhost:8025.
