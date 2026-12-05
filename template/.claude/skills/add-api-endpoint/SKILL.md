---
name: add-api-endpoint
description: Add or change a REST endpoint in the ASP.NET Core backend following Clean Architecture, with validation, auth, migration and tests. Use for any backend API work.
---

# Add an API endpoint

Work inside-out, test-first. Run the named tests after each step.

1. **Domain** (`*.Domain`): add/extend the entity or value object and its rules.
   Unit-test the rules (invariants, state transitions) first.
2. **Application** (`*.Application/<Feature>/`):
   - `XxxCommand` / `XxxQuery` record + `sealed XxxHandler` class with `HandleAsync`,
     registered in `Application/DependencyInjection.cs`. Copy the shape of `TodoItems/`.
   - `XxxValidator` (FluentValidation) for every input field.
   - Handler returns `Result<T>` / a domain `Error` (add it to `<Feature>Errors.cs`); it does not
     throw for expected failures. Multi-step writes go through `db.ExecuteInTransactionAsync`.
   - Filter by owner inside the query (`t.OwnerId == user.UserId`) so other users' data is a 404.
   - Unit-test validators and domain rules. Handlers are tested through the API (step 5)
     because their logic is mostly queries that only a real database proves.
3. **Infrastructure**: EF configuration + migration if the schema changes:
   `dotnet ef migrations add <Intent> -p src/<Ns>.Infrastructure -s src/<Ns>.Api -o Persistence/Migrations`
   (from `backend/`, after `dotnet tool restore`).
   Check the generated migration by eye: no unexpected drops or renames.
4. **Api**: endpoint in `Endpoints/<Feature>Endpoints.cs` (copy `TodoItemEndpoints.cs`):
   - route `/api/v1/<plural-kebab>`, correct status codes (see CLAUDE.md §4),
   - the fallback policy already requires auth; add a named policy for roles, or explicit `.AllowAnonymous()`,
   - `.Validate<TCommand>()` for request bodies/query objects (→ 400), errors via `result.Error!.ToProblem()`
     (never build ProblemDetails by hand, never try/catch in endpoints),
   - `.WithName()`, `.WithSummary()`, `.Produces<T>()` for the success response,
     `.ProducesProblem()` for each error status.
5. **Integration test** (`*.IntegrationTests`, copy `TodoItemsApiTests.cs`): real HTTP + real
   SQL Server via the shared `ApiFactory`, a fresh user per test with `factory.CreateClientFor()`. Cover: happy path, 401 without token, 403/404
   for another user's resource (IDOR), 400 invalid input, 409 for conflicts. Assert error
   responses with `ProblemAssert.IsProblemAsync(response, status, code)`, and assert
   DB state, not just status code. At least one error case per endpoint.
6. The integration run fails `OpenApiContractTests` once and rewrites `backend/openapi/v1.json`.
   Read that diff (it is the API change reviewers see), commit it, and if the frontend exists
   regenerate its client: `cd frontend && npm run api:generate`.
7. Run `node scripts/verify.mjs`.
