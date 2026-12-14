# 0004 — Controller → Service → Repository, `{ success, message, data }`, DB-first

Date: 2026-12-13
Status: accepted (supersedes 0002)

## Context
The person who owns this code reviews AI-written PRs and must be able to change any line
by hand. Their team writes ASP.NET Core as Controller + Service + Repository, wraps every
response in `{ success, message, data }`, and designs the database first. Code in a style
the owner has never written (minimal APIs, one handler class per use case, ProblemDetails,
EF Core code-first migrations) is code they cannot own, however clean it is.

## Decision
- `Api` controllers (thin, inherit `BaseApiController`) → `Services` (business rules,
  `I<Feature>Service`) → `Repositories` (data access, `I<Feature>Repository`, `IUnitOfWork`).
- Every response body is `ApiResponse` / `ApiResponse<T>`, **with the real HTTP status**
  (201, 400, 404, 409, 500). Errors add `code`, `errors` (per field) and `traceId`.
- Services keep returning `Result`/`Error` for expected failures (ADR-level decision of
  2026-12-05); `BaseApiController` is the only place that maps them to HTTP.
- DB-first: numbered T-SQL scripts in `backend/database/migrations/` run by DbUp; entities and
  `AppDbContext` are scaffolded with `dotnet ef dbcontext scaffold` (`scripts/db-scaffold.mjs`).

## Consequences
- Familiar shape: the owner can read, review and fix every layer.
- Services are unit-testable with fake repositories (faster than the old handler tests).
- More files per feature (interface + class for service and repository).
- Entities are scaffolded data holders, so every business rule lives in a service; services
  grow and must be kept focused (one per feature).
- The wrapper is a team convention, not a standard like ProblemDetails (RFC 9457): generic
  tools will not understand error bodies. Keeping real status codes limits the damage.
- Schema is reviewed as SQL; a stale scaffold fails `ScaffoldUpToDateTests`.

## Alternatives considered
- Keep Clean Architecture (main branch of the hub) — better isolation, unfamiliar to the owner.
- Always HTTP 200 with `success: false` — common in company code, but breaks interceptors,
  retries, logs and monitoring that rely on status codes. Rejected.
- EF Core code-first migrations — less manual SQL, but not how the team manages schema.
