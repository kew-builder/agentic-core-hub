---
name: add-api-endpoint
description: Add or change a REST endpoint in the ASP.NET Core backend following Clean Architecture, with validation, auth, migration and tests. Use for any backend API work.
---

# Add an API endpoint

Work inside-out, test-first. Run the named tests after each step.

1. **Domain** (`*.Domain`): add/extend the entity or value object and its rules.
   Unit-test the rules (invariants, state transitions) first.
2. **Application** (`*.Application/<Feature>/`):
   - `XxxCommand` / `XxxQuery` record + `XxxHandler` class, registered in DI.
   - `XxxValidator` (FluentValidation) for every input field.
   - Handler returns a result or a domain error; it does not throw for expected failures.
   - Unit-test the handler: success, each validation failure, not found, conflict, not owner.
3. **Infrastructure**: EF configuration + migration if the schema changes:
   `dotnet ef migrations add <Intent> -p src/*.Infrastructure -s src/*.Api`.
   Check the generated migration by eye: no unexpected drops or renames.
4. **Api**: endpoint in `Endpoints/<Feature>Endpoints.cs`:
   - route `/api/v1/<plural-kebab>`, correct status codes (see CLAUDE.md §4),
   - `.RequireAuthorization(<policy>)` or explicit `.AllowAnonymous()`,
   - `.WithSummary()`, `.Produces<T>()`, `.ProducesValidationProblem()`, `.ProducesProblem()`.
5. **Integration test** (`*.IntegrationTests`): real HTTP + real SQL Server via
   the shared Testcontainers fixture. Cover: happy path, 401 without token, 403/404
   for another user's resource (IDOR), 422 invalid input. Assert response body and
   DB state, not just status code.
6. If the frontend exists, regenerate its API client: `cd frontend && npm run api:generate`.
7. Run `node scripts/verify.mjs`.
