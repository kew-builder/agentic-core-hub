---
name: add-api-endpoint
description: Add or change a REST endpoint in the ASP.NET Core backend (Controller → Service → Repository, DB-first SQL scripts, { success, message, data } responses) with validation, auth and tests. Use for any backend API work.
---

# Add an API endpoint

Work from the database out, test-first. Copy the shape of `TodoItems` at every step.
Run the named tests after each step.

1. **Schema** (only if it changes): add the next numbered script in `backend/database/migrations/`
   (`0002_add_orders.sql`), plain T-SQL. Every table: `Id uniqueidentifier` PK, `CreatedAt`,
   `UpdatedAt` (`datetime2`), `RowVersion rowversion`, an index for each common filter.
   Never edit a merged script. Then run `node scripts/db-scaffold.mjs` and read the diff of
   `Domain/Entities/` and `Repositories/Generated/` (never edit those by hand).
2. **Repository** (`*.Repositories/<Feature>/`): `I<Feature>Repository` (public) +
   `internal sealed class <Feature>Repository`, registered in `Repositories/DependencyInjection.cs`.
   Queries only: filter by owner in every query by id (`t.OwnerId == ownerId`), `AsNoTracking()`
   for reads. No business rules. Saving is `IUnitOfWork.SaveChangesAsync` (called by the service).
3. **Service** (`*.Services/<Feature>/`):
   - request records + `AbstractValidator<TRequest>` for every input field, DTO records
     (never return an entity), `<Feature>Errors.cs` with every expected failure.
   - `I<Feature>Service` + `public sealed class <Feature>Service`, registered in
     `Services/DependencyInjection.cs`. All business rules live here. Return `Result<T>` /
     an `Error`; do not throw for expected failures. Multi-step writes go through
     `unitOfWork.ExecuteInTransactionAsync`.
   - Unit-test every rule and branch with a fake repository (copy `TodoItemServiceTests.cs`),
     and the validators (`ValidatorTests.cs`). Write the failing test first.
4. **Controller** (`*.Api/Controllers/<Feature>Controller.cs`, copy `TodoItemsController.cs`):
   - `public sealed class <Feature>Controller : BaseApiController`, `[Route("api/v1/<plural-kebab>")]`, `[Authorize]`
     (or a named policy for roles; `[AllowAnonymous]` only on purpose).
   - Each action: XML `<summary>`, `[HttpGet(Name = "...")]` etc., calls ONE service method and
     returns `Respond(result)` / `RespondCreated(result, dto => location)`. Never pick an error
     status by hand, never try/catch, never touch a repository.
   - `[ProducesResponseType<ApiResponse<T>>(200 or 201)]` + `[ProducesResponseType<ApiResponse>(status)]`
     for each error status the service can return.
5. **Integration test** (`*.IntegrationTests`, copy `TodoItemsApiTests.cs`): real HTTP + real
   SQL Server via the shared `ApiFactory`, a fresh user per test with `factory.CreateClientFor()`.
   Cover: happy path, 401 without token, 404 for another user's resource (IDOR), 400 invalid
   input, 409 for conflicts. Assert with `ApiResponseAssert.IsSuccessAsync<T>` /
   `IsErrorAsync(response, status, code)`, and assert DB state, not just the status code.
6. The integration run fails `OpenApiContractTests` once and rewrites `backend/openapi/v1.json`.
   Read that diff (it is the API change reviewers see), commit it, and if the frontend exists
   regenerate its client: `cd frontend && npm run api:generate`.
7. Run `node scripts/verify.mjs`.
