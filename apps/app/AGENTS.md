# AGENTS.md — apps/app

Expo SDK 58 / React Native 0.88 / Expo Router app (ADR-002). Presentation only (ADR-003).

- Views render `useSnapshot(viewModel.state)` and call ViewModel methods. No business rules, fetch
  calls, or server-data copies in components. Read server data via `useQuery(<factory from client-core>)`.
- Route files in `src/app/` stay thin: wire navigation callbacks into feature screens in `src/features/`.
- Platform adapters (`src/adapters/`) implement client-core ports: Better Auth Expo client + SecureStore,
  expo-application, expo-network, AppState. The composition root is `src/core/app-core.ts`.
- Never import `@mobile-stack/api`, server libraries, or Node builtins (`bun run boundaries`).
- Install native modules with `bunx expo install <pkg>` so versions match SDK 58; run `bun run deps:check`.
- Forms: TanStack Form + contracts Zod schemas at the UI edge (ADR-006).
- Not yet adopted, add only with a task that needs it: animation, charting and list-recycling
  libraries (e.g. FlashList). React Compiler is **off** until Valtio interaction is verified (ADR-002/005).
- Product UI/visual design is unspecified; keep `src/ui/primitives.tsx` minimal and accessible.
- Imports: `@/…` for anything under `src/` (tsconfig `paths`, mapped for Jest in `jest.config.js`);
  never `../`.
- Tests: Jest (`jest-expo`) + React Native Testing Library 14 (async `render`/`fireEvent`). Only
  `__tests__/**/*.test.ts(x)` are tests; shared helpers live in `__tests__/helpers/` (e.g.
  `test-core.tsx`: real client-core with fake adapters). Maestro/BrowserStack device
  journeys (ADR-016) are not set up yet.
- Gates: `bun run typecheck && bun run test` here; `CI=1 bunx expo export --platform ios` proves bundling.
