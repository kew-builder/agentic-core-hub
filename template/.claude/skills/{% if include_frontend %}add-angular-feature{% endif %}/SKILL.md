---
name: add-angular-feature
description: Add a page or feature to the Angular frontend using standalone components, signals, the generated API client and tests. Use for any frontend work.
---

# Add an Angular feature

Copy the shape of `src/app/features/todo-items/`. Test-first where it is behaviour.

1. **API first.** The backend endpoint exists and `backend/openapi/v1.json` is current
   (the backend `OpenApiContractTests` rewrites it). Then `npm run api:generate`.
   Never edit `src/app/core/api/generated/`, never hand-write DTOs.
2. **Service** `features/<feature>/<feature>.service.ts`: thin wrapper over the generated
   functions (`api.invoke(listOrders, {...})`), returns Promises of generated types.
3. **Page/components**: standalone, `ChangeDetectionStrategy.OnPush`, signals.
   - Load data with `resource({ loader })`; render loading, error (with "Try again" →
     `reload()`), empty and success states.
   - Typed reactive form; client validators mirror every backend rule you know about, with a
     message under the field (`aria-describedby`).
   - Mutations: set a `saving` signal, `try { await ... } catch (e) { ... } finally { saving false }`.
   - In `catch`: `applyServerErrors(form, e)` for 400 field errors; otherwise show `e.title` for
     4xx that belong to this page (404/409). Do **not** handle 401/403/5xx/offline: the error
     interceptor already did and rethrew. Never swallow errors.
4. **Route**: lazy `features/<feature>/<feature>.routes.ts`, registered in `app.routes.ts`
   under the route guarded by `autoLoginPartialRoutesGuard` unless the page is public.
5. **Component tests** (Vitest, `*.spec.ts` next to the code): real component + real
   `HttpClient` + `errorInterceptor`, network faked with `provideHttpClientTesting`.
   Cover: loading, empty, load error + retry, success, 400 field error under the field,
   409/404 message. Assert what the user sees (DOM), not private state.
6. **E2E** (`e2e/<feature>.spec.ts`) only for a main user flow: one happy path through the real
   stack, plus its most likely error. Use `test` from `e2e/fixtures.ts` (fresh signed-in user).
7. No `any`, no `[innerHTML]` with user data, no `bypassSecurityTrust*`, no tokens in `localStorage`,
   no inline `style="..."`/`<script>` or third-party CDN URLs (the CSP blocks them; e2e fails).
   In unit tests fake the signed-in user with `provideFakeAuth()` from `src/testing/`.
8. Run `node scripts/verify.mjs` (or `--scope=frontend` while iterating; `npm run e2e` needs Docker).
