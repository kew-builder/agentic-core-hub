---
name: add-angular-feature
description: Add a page or feature to the Angular frontend using standalone components, signals, the generated API client and tests. Use for any frontend work.
---

# Add an Angular feature

1. Make sure the backend endpoint exists and its OpenAPI is current, then
   `npm run api:generate`. Never hand-write DTOs.
2. Create `src/app/features/<feature>/` with:
   - a data service wrapping the generated client, exposing signals (or `resource`/`httpResource`),
   - standalone components with `ChangeDetectionStrategy.OnPush`,
   - typed reactive forms; validation messages for every rule the backend enforces,
   - a lazy route in `<feature>.routes.ts`, guarded if it needs auth.
3. Component tests (Vitest): render, interact, assert what the user sees.
   Mock only HTTP (`provideHttpClientTesting`), not your own services.
   Cover loading, empty, error and success states.
4. If this is a main user flow, add one Playwright test in `e2e/`.
5. No `any`, no `[innerHTML]` with user data, no `bypassSecurityTrust*`.
6. Run `node scripts/verify.mjs`.
