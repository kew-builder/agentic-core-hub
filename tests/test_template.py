"""Render the template and check the generated project actually works.

Run: pip install copier pytest pyyaml && pytest -q
"""
from __future__ import annotations

import json
import os
import re
import subprocess
from pathlib import Path

import pytest
import yaml
from copier import run_copy

HUB = Path(__file__).resolve().parents[1]
BASE = {"project_name": "Acme Orders"}


def render(tmp_path: Path, **data) -> Path:
    dst = tmp_path / "proj"
    run_copy(
        str(HUB), dst, data={**BASE, **data}, defaults=True, unsafe=True,
        quiet=True, vcs_ref="HEAD" if os.environ.get("HUB_USE_HEAD") else None,
    )
    return dst


def node(script: Path, cwd: Path, stdin: dict | None = None, env: dict | None = None):
    return subprocess.run(
        ["node", str(script)], cwd=cwd, input=json.dumps(stdin) if stdin else "",
        capture_output=True, text=True, env={**os.environ, **(env or {})},
    )


def git(cwd: Path, *args: str):
    subprocess.run(["git", *args], cwd=cwd, check=True, capture_output=True,
                   env={**os.environ, "GIT_AUTHOR_NAME": "t", "GIT_AUTHOR_EMAIL": "t@t",
                        "GIT_COMMITTER_NAME": "t", "GIT_COMMITTER_EMAIL": "t@t"})


@pytest.fixture
def proj(tmp_path: Path) -> Path:
    return render(tmp_path)


# --- rendering ---------------------------------------------------------------

def test_core_files_exist(proj: Path):
    for rel in [
        "CLAUDE.md", "README.md", ".copier-answers.yml", "quality.json",
        ".claude/settings.json", ".claude/hooks/protect-files.mjs",
        ".claude/skills/plan-from-spec/SKILL.md", ".claude/skills/add-angular-feature/SKILL.md",
        ".github/workflows/ci.yml", ".github/pull_request_template.md", ".github/CODEOWNERS",
        ".githooks/pre-push", "scripts/verify.mjs", "docker-compose.yml", ".env.example",
        "docs/workflow.md", "docs/review-checklist.md", "docs/specs/_template.md",
        "docs/adr/0001-agentic-workflow-and-guardrails.md", "docs/architecture.md",
        "docs/adr/0002-use-cases-query-ef-core-directly.md",
        "docs/adr/0004-controller-service-repository-db-first.md",
        "scripts/db-scaffold.mjs", "backend/database/migrations/0001_create_todo_items.sql",
        "backend/AcmeOrders.slnx", "backend/global.json", "backend/Directory.Packages.props",
        "backend/src/AcmeOrders.Domain/Entities/TodoItem.cs",
        "backend/src/AcmeOrders.Repositories/Generated/AppDbContext.cs",
        "backend/src/AcmeOrders.Repositories/TodoItems/TodoItemRepository.cs",
        "backend/src/AcmeOrders.Services/TodoItems/TodoItemService.cs",
        "backend/src/AcmeOrders.Api/Controllers/TodoItemsController.cs",
        "backend/src/AcmeOrders.Api/Common/ApiResponse.cs",
        "backend/src/AcmeOrders.Api/Program.cs",
        "backend/tests/AcmeOrders.IntegrationTests/Infrastructure/ApiFactory.cs",
        "backend/tests/AcmeOrders.ArchitectureTests/LayerTests.cs",
    ]:
        assert (proj / rel).is_file(), rel


def test_no_unrendered_jinja(proj: Path):
    for f in proj.rglob("*"):
        if f.is_file() and ".git" not in f.parts and f.suffix not in {".ico", ".png"}:
            text = f.read_text(encoding="utf-8")
            assert "{%" not in text, f
            # Angular templates use {{ }} themselves: only check files that are not Angular code.
            if not ("frontend" in f.parts and f.suffix in {".ts", ".html"}):
                assert not re.search(r"(?<!\$)\{\{", text), f
            assert not f.name.endswith(".jinja"), f


def test_values_are_substituted(proj: Path):
    claude = (proj / "CLAUDE.md").read_text()
    assert "AcmeOrders.Services" in claude and "AcmeOrders.Repositories" in claude
    assert "SQL Server" in claude and "Postgres" not in claude
    assert json.loads((proj / "quality.json").read_text()) == {
        "coverage": {"backend": 80, "frontend": 70}, "mutation": {"backend": 50}}
    assert "@kew-builder" in (proj / ".github/CODEOWNERS").read_text()
    assert "name: acme-orders" in (proj / "docker-compose.yml").read_text()


def test_frontend_and_api_contract(proj: Path):
    fe = proj / "frontend"
    for rel in [
        "package.json", "package-lock.json", "angular.json", "playwright.config.ts", "Dockerfile",
        "e2e/run.mjs", "e2e/todo-items.spec.ts", "src/app/app.config.ts",
        "src/app/core/errors/error.interceptor.ts", "src/app/core/errors/apply-server-errors.ts",
        "src/app/core/errors/global-error-handler.ts", "src/app/core/api/generated/functions.ts",
        "src/app/features/todo-items/todo-items-page.ts",
    ]:
        assert (fe / rel).is_file(), rel
    assert "<title>Acme Orders</title>" in (fe / "src/index.html").read_text()
    assert "provideBrowserGlobalErrorListeners()" in (fe / "src/app/app.config.ts").read_text()
    contract = json.loads((proj / "backend/openapi/v1.json").read_text())
    assert contract["info"]["title"] == "AcmeOrders.Api | v1"
    assert "/api/v1/todo-items" in contract["paths"]
    assert "ApiResponseOfTodoItemDto" in contract["components"]["schemas"]
    assert "application/problem+json" not in json.dumps(contract)
    compose = yaml.safe_load((proj / "docker-compose.yml").read_text())
    assert compose["services"]["web"]["profiles"] == ["app"]
    assert "environment" not in compose["services"]["web"]
    assert not (fe / "public/auth-config.json").exists()
    assert "angular-auth-oidc-client" not in (fe / "package.json").read_text()
    assert 'ngCspNonce="CSP_NONCE"' in (fe / "src/index.html").read_text()
    csp = (fe / "default.conf.template").read_text()
    assert "'nonce-$request_id'" in csp and "unsafe-inline" not in csp
    assert "connect-src 'self';" in csp
    assert compose["services"]["api"]["build"] == "./backend"
    ci = yaml.safe_load((proj / ".github/workflows/ci.yml").read_text())
    assert "frontend" in ci["jobs"]


def test_own_jwt_auth_and_security_workflows(proj: Path):
    assert not (proj / "keycloak").exists()
    settings = json.loads((proj / "backend/src/AcmeOrders.Api/appsettings.json").read_text())
    assert settings["Jwt"] == {
        "Issuer": "acme-orders-api", "Audience": "acme-orders", "SigningKey": None, "AccessTokenMinutes": 15}
    dev = json.loads((proj / "backend/src/AcmeOrders.Api/appsettings.Development.json").read_text())
    assert "Authentication" not in dev and "Jwt" not in dev  # the key comes from user-secrets
    compose = yaml.safe_load((proj / "docker-compose.yml").read_text())
    assert "keycloak" not in compose["services"]
    assert compose["services"]["api"]["environment"]["Jwt__SigningKey"].startswith("${JWT_SIGNING_KEY:?")
    env_example = (proj / ".env.example").read_text()
    assert "JWT_SIGNING_KEY=" in env_example and "KEYCLOAK" not in env_example
    sql = (proj / "backend/database/migrations/0002_create_users_and_refresh_tokens.sql").read_text()
    assert "CREATE TABLE dbo.Users" in sql and "CREATE TABLE dbo.RefreshTokens" in sql
    contract = json.loads((proj / "backend/openapi/v1.json").read_text())
    assert {"/api/v1/auth/login", "/api/v1/auth/refresh", "/api/v1/auth/logout"} <= set(contract["paths"])
    fixtures = (proj / "frontend/e2e/fixtures.ts").read_text()
    assert "'AcmeOrders.Api.dll'" in fixtures and "'--create-user'" in fixtures
    mutation = yaml.safe_load((proj / ".github/workflows/mutation.yml").read_text())
    assert mutation["jobs"]["stryker"]["strategy"]["matrix"]["project"] == [
        "AcmeOrders.Services.csproj"]
    stryker = json.loads((proj / "backend/stryker-config.json").read_text())["stryker-config"]
    assert stryker["test-runner"] == "mtp" and stryker["solution"] == "AcmeOrders.slnx"
    assert "--omit=dev" in (proj / "scripts/verify.mjs").read_text()


def test_yaml_and_json_files_parse(proj: Path):
    for f in [*proj.glob(".github/**/*.yml"), proj / "docker-compose.yml", proj / ".copier-answers.yml"]:
        yaml.safe_load(f.read_text())
    json.loads((proj / ".claude/settings.json").read_text())


def test_optional_features_off_by_default(proj: Path):
    assert not (proj / ".github/workflows/claude.yml").exists()
    assert not (proj / ".github/workflows/codeql.yml").exists()


def test_optional_features_on(tmp_path: Path):
    p = render(tmp_path, enable_claude_action=True, enable_codeql=True)
    claude_wf = yaml.safe_load((p / ".github/workflows/claude.yml").read_text())
    assert "github.actor == 'kew-builder'" in claude_wf["jobs"]["claude"]["if"]
    assert (p / ".github/workflows/codeql.yml").is_file()


def test_backend_only(tmp_path: Path):
    p = render(tmp_path, include_frontend=False, use_redis=False)
    assert not (p / ".claude/skills/add-angular-feature").exists()
    claude = (p / "CLAUDE.md").read_text()
    assert "Angular" not in claude and "Redis" not in claude
    assert "redis" not in (p / "docker-compose.yml").read_text()
    assert not (p / "frontend").exists()
    compose = yaml.safe_load((p / "docker-compose.yml").read_text())
    assert "web" not in compose["services"] and "api" in compose["services"]
    assert "frontend" not in yaml.safe_load((p / ".github/workflows/ci.yml").read_text())["jobs"]
    assert "api:generate" not in (p / "backend/tests/AcmeOrders.IntegrationTests/Contract/OpenApiContractTests.cs").read_text()
    assert "npm" not in (p / ".github/dependabot.yml").read_text()
    repositories = (p / "backend/src/AcmeOrders.Repositories/AcmeOrders.Repositories.csproj").read_text()
    assert "StackExchangeRedis" not in repositories
    assert "Redis" not in (p / "backend/tests/AcmeOrders.IntegrationTests/Infrastructure/ApiFactory.cs").read_text()
    assert "Testcontainers.Redis" not in (p / "backend/tests/AcmeOrders.IntegrationTests/AcmeOrders.IntegrationTests.csproj").read_text()


def test_namespace_flows_into_paths_and_code(tmp_path: Path):
    p = render(tmp_path, dotnet_namespace="Contoso.Billing")
    program = p / "backend/src/Contoso.Billing.Api/Program.cs"
    assert program.is_file()
    assert "using Contoso.Billing.Services;" in program.read_text()
    context = p / "backend/src/Contoso.Billing.Repositories/Generated/AppDbContext.cs"
    assert "namespace Contoso.Billing.Repositories.Generated;" in context.read_text()
    assert "const ns = 'Contoso.Billing';" in (p / "scripts/db-scaffold.mjs").read_text()


@pytest.mark.parametrize("answer", ["Bad Slug", "1abc"])
def test_slug_validation(tmp_path: Path, answer: str):
    with pytest.raises(Exception):
        render(tmp_path, project_slug=answer)


# --- guard hooks ---------------------------------------------------------------

@pytest.mark.parametrize("path,blocked", [
    (".github/workflows/ci.yml", True),
    (".env", True),
    ("quality.json", True),
    ("scripts/verify.mjs", True),
    (".claude/settings.json", True),
    ("backend/tests/AcmeOrders.ArchitectureTests/LayerTests.cs", True),
    ("backend/openapi/v1.json", True),
    ("backend/stryker-config.json", True),
    ("frontend/src/app/core/api/generated/functions.ts", True),
    ("frontend/src/app/features/orders/orders-page.ts", False),
    ("backend/src/AcmeOrders.Services/Orders/OrderService.cs", False),
    ("backend/src/AcmeOrders.Domain/Entities/TodoItem.cs", True),
    ("backend/src/AcmeOrders.Repositories/Generated/AppDbContext.cs", True),
    ("backend/src/AcmeOrders.Repositories/AppDbContext.Partial.cs", False),
    (".env.example", False),
    ("docs/specs/0001-x.md", False),
])
def test_protect_files_hook(proj: Path, path: str, blocked: bool):
    r = node(proj / ".claude/hooks/protect-files.mjs", proj,
             {"tool_input": {"file_path": str(proj / path)}}, {"CLAUDE_PROJECT_DIR": str(proj)})
    assert r.returncode == (2 if blocked else 0), r.stderr


@pytest.mark.parametrize("cmd,blocked", [
    ("git push --no-verify origin feat/x", True),
    ("git push -f origin feat/x", True),
    ("git push origin main", True),
    ("ALLOW_TEST_REMOVAL=1 node scripts/test-guard.mjs", True),
    ("git config core.hooksPath /dev/null", True),
    ("git push -u origin feat/x", False),
    ("dotnet test", False),
])
def test_guard_bash_hook(proj: Path, cmd: str, blocked: bool):
    r = node(proj / ".claude/hooks/guard-bash.mjs", proj, {"tool_input": {"command": cmd}})
    assert r.returncode == (2 if blocked else 0), r.stderr


# --- test-guard + verify -------------------------------------------------------

@pytest.fixture
def repo(proj: Path) -> Path:
    (proj / "tests").mkdir()
    (proj / "tests/OrderTests.cs").write_text("[Fact]\npublic void A() {}\n[Fact]\npublic void B() {}\n")
    (proj / "app.spec.ts").write_text("it('works', () => {});\n")
    git(proj, "init", "-q", "-b", "main")
    git(proj, "add", "-A")
    git(proj, "commit", "-qm", "init")
    git(proj, "checkout", "-qb", "feat/x")
    return proj


def guard(repo: Path, **env):
    return node(repo / "scripts/test-guard.mjs", repo, env={"GUARD_BASE": "main", **env})


def test_guard_passes_clean_repo(repo: Path):
    r = guard(repo)
    assert r.returncode == 0, r.stdout + r.stderr


@pytest.mark.parametrize("file,content", [
    ("tests/OrderTests.cs", '[Fact(Skip = "flaky")]\npublic void A() {}\n[Fact]\npublic void B() {}\n'),
    ("app.spec.ts", "it.skip('works', () => {});\n"),
    ("app.spec.ts", "fit('works', () => {});\n"),
    ("tests/Db.cs", "[Fact]\nvoid C() { o.UseInMemoryDatabase(\"x\"); }\n"),
])
def test_guard_catches_cheating(repo: Path, file: str, content: str):
    (repo / file).write_text(content)
    git(repo, "add", "-A")
    r = guard(repo)
    assert r.returncode == 1, r.stdout + r.stderr


def test_guard_catches_deleted_test_unless_labelled(repo: Path):
    (repo / "tests/OrderTests.cs").write_text("[Fact]\npublic void A() {}\n")
    assert guard(repo).returncode == 1
    assert guard(repo, ALLOW_TEST_REMOVAL="1").returncode == 0


def test_verify_guards_pass_on_fresh_project(repo: Path):
    # Full verify (dotnet build/test) runs in template-ci's generated-project job.
    r = subprocess.run(["node", "scripts/verify.mjs", "--scope=guards"], cwd=repo, capture_output=True,
                       text=True, env={**os.environ, "GUARD_BASE": "main"})
    assert r.returncode == 0, r.stdout + r.stderr
    assert "verify: PASSED" in r.stdout


def test_coverage_gate_backend(proj: Path):
    report = proj / "backend/TestResults/x/coverage.cobertura.xml"
    report.parent.mkdir(parents=True)
    report.write_text("""<coverage><packages>
      <package name="AcmeOrders.Services"><classes><class filename="a.cs"><lines>
        <line number="1" hits="1"/><line number="2" hits="0"/><line number="3" hits="2"/><line number="4" hits="1"/>
      </lines></class></classes></package>
      <package name="AcmeOrders.Api"><classes><class filename="b.cs"><lines>
        <line number="1" hits="0"/><line number="2" hits="0"/>
      </lines></class></classes></package>
    </packages></coverage>""")
    gate = proj / "scripts/coverage-gate.mjs"
    ok = subprocess.run(["node", str(gate), "backend", "75"], cwd=proj, capture_output=True, text=True)
    bad = subprocess.run(["node", str(gate), "backend", "80"], cwd=proj, capture_output=True, text=True)
    assert ok.returncode == 0, ok.stdout  # 3/4 = 75%, Api ignored
    assert bad.returncode == 1, bad.stdout
