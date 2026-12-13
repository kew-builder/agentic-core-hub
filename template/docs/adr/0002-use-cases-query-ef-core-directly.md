# 0002 — Use cases query EF Core directly (no repository layer)

Date: (project creation)
Status: superseded by 0004

## Context
Clean Architecture is often implemented with a repository interface per entity in
Application and an implementation in Infrastructure. With EF Core that layer mostly
re-wraps `DbSet<T>` and makes every new query a three-file change.

## Decision
- Application defines `IAppDbContext` exposing `DbSet<T>` and `SaveChangesAsync`.
  Infrastructure's `AppDbContext` implements it. Handlers write LINQ directly.
- Application may reference `Microsoft.EntityFrameworkCore` (the abstraction package),
  never a provider (`.SqlServer`) or ASP.NET Core. `ArchitectureTests` enforce this.
- Handlers are tested through the API against real SQL Server (Testcontainers), not
  with mocked `DbSet`s or the InMemory provider.

## Consequences
- Fewer files per feature; queries are visible where they are used.
- Swapping EF Core for another ORM would touch handlers. Accepted: not a realistic need.
- Handler logic needs integration tests, which are slower than unit tests. Coverage is
  measured across unit + integration runs for that reason.

## Alternatives considered
- Repository per aggregate — more indirection, little benefit with EF Core.
- Unit-testing handlers with InMemory/SQLite — passes on queries SQL Server would reject.
