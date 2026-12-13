# agentic-core-hub

Copier template for an **agentic software factory**: AI agents do ~80% of the work
(break down specs, write code and tests, verify, open PRs); the human does ~20%
(specs, architecture decisions, review).

Stack: **Angular + ASP.NET Core (.NET 10 LTS), EF Core, SQL Server, Redis, xUnit v3**.

## Two versions (branches)

| Branch | Backend style | Use it with |
| --- | --- | --- |
| `main` | Clean Architecture: minimal API endpoints, one handler per use case, ProblemDetails, EF Core code-first migrations, sign-in through Keycloak (OIDC) | `copier copy --trust gh:kew-builder/agentic-core-hub my-app` |
| `company-style` | Controller → Service → Repository, every response `{ success, message, data }` (with real HTTP status), DB-first (SQL scripts + DbUp + `dotnet ef dbcontext scaffold`), the API issues its own JWT (login page, HttpOnly refresh cookie) | `copier copy --trust --vcs-ref company-style gh:kew-builder/agentic-core-hub my-app` |

Both keep the same guardrails (verify gate, hooks, coverage, architecture tests, contract test,
generated client). `copier update --trust --vcs-ref company-style` keeps a project on its branch.

## Use it

```sh
pipx install copier                        # or: uv tool install copier
copier copy --trust gh:kew-builder/agentic-core-hub my-app
cd my-app
cp .env.example .env && docker compose up -d
node scripts/verify.mjs
```

Pull template improvements into an existing project later:

```sh
cd my-app && copier update --trust
```

`--trust` is needed because the template runs `git init` and installs the git
hooks after generating. Read `copier.yml` `_tasks` if you want to check what runs.

## What a generated project gets

| Piece | Where | Why |
| --- | --- | --- |
| Agent rules | `CLAUDE.md` | Short, checkable rules: workflow, architecture, REST, DB, security, tests, commits |
| Skills | `.claude/skills/` | plan-from-spec, add-api-endpoint, add-angular-feature, fix-bug, open-pr |
| Guard hooks | `.claude/hooks/` | Agents cannot edit CI, thresholds, verify scripts, `.env`, or run `--no-verify` |
| One verify command | `scripts/verify.mjs` | Same gate locally, on pre-push, and in CI. Node, so it runs on Windows too |
| Test guards | `scripts/test-guard.mjs` | Fails on skipped/focused tests, EF InMemory/SQLite fakes, or a drop in test count |
| Coverage gate | `scripts/coverage-gate.mjs` + `quality.json` | Domain + Application only, so wiring code can't pad the number |
| Pre-push gate | `.githooks/pre-push` | GitHub Free can't enforce branch protection on private repos; this is the substitute |
| Backend | `backend/` | .NET 10 LTS, Controller → Service → Repository (Api/Services/Repositories/Domain), `{ success, message, data }` responses, DB-first SQL scripts (DbUp) + scaffolded EF Core, SQL Server, JWT, HybridCache |
| Backend tests | `backend/tests/` | xUnit v3: unit, architecture (NetArchTest), integration against real SQL Server/Redis via Testcontainers with real signed JWTs |
| CI | `.github/workflows/ci.yml` | Guards, gitleaks, backend verify; frontend jobs arrive with phase 3 |
| Human review | `docs/review-checklist.md` | 10-15 min per PR; tests first, then IDOR and design |
| Process | `docs/workflow.md`, `docs/specs/`, `docs/adr/` | Spec → plan → test-first → verify → PR → review |

## Roadmap

1. **Core** — rules, skills, hooks, guards, docs, CI skeleton ✅
2. **Backend** — .NET 10 solution (4 layers), sample `TodoItems` feature, JWT, unit/integration/architecture tests, backend CI *(this PR)*
3. **Frontend** — Angular app, generated API client, Vitest, Playwright e2e, frontend CI
4. **Security** — dependency audit, Roslyn security analyzers, weekly Stryker mutation run

## Developing the hub

```sh
pip install -r requirements-dev.txt
pytest -q      # renders the template with several answer sets and tests the output
```

CI also renders a project and runs its full `node scripts/verify.mjs`
(needs .NET 10 SDK and Docker if you do that locally).

Layout: everything under `template/` is rendered into new projects. Stack-specific
folders use Jinja names (`{% if include_frontend %}frontend{% endif %}`) so one
Copier template serves core + stacks and `copier update` keeps both in sync.
