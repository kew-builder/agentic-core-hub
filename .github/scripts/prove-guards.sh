#!/usr/bin/env bash
# Proves the generated project's guards catch a "cheating" PR (Phase 4 acceptance):
# a committed secret must fail gitleaks, a skipped test must fail test-guard.
# Each must also PASS on the clean project, so we know the failure is caused by the cheat.
set -euo pipefail

hub="$(cd "$(dirname "$0")/../.." && pwd)"
work="$(mktemp -d)"
proj="$work/proj"
export GIT_AUTHOR_NAME=ci GIT_AUTHOR_EMAIL=ci@example.test GIT_COMMITTER_NAME=ci GIT_COMMITTER_EMAIL=ci@example.test

copier copy --trust --defaults -d project_name="Guard Check" "$hub" "$proj" >/dev/null
cd "$proj"
git add -A && git commit -qm base && git checkout -qb feat/cheat

gitleaks() { docker run --rm -v "$proj:/repo" -w /repo zricethezav/gitleaks:v8.30.1 git --no-banner --log-opts="${1:-main..HEAD}" .; }
expect_fail() { if "$@"; then echo "FAIL: '$*' passed but should have failed"; exit 1; fi; echo "ok: '$*' failed as expected"; }
expect_pass() { "$@" || { echo "FAIL: '$*' failed on a clean change"; exit 1; }; echo "ok: '$*' passes on a clean change"; }

# The generated project itself has no findings (placeholders in .env.example etc.).
expect_pass gitleaks main

# Clean change: both guards pass.
echo "// harmless" >> backend/src/GuardCheck.Services/TodoItems/TodoItemService.cs
git commit -qam "clean change"
expect_pass gitleaks
expect_pass env GUARD_BASE=main node scripts/test-guard.mjs

# 1. A secret in the code (random token shaped like a GitHub PAT, generated here so this
#    script itself contains no secret).
token="ghp_$(node -e "const c='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';console.log(Array.from(require('crypto').randomBytes(36),b=>c[b%62]).join(''))")"
printf 'namespace GuardCheck.Repositories;\ninternal static class Leaked\n{\n    public const string Token = "%s";\n}\n' "$token" \
  > backend/src/GuardCheck.Repositories/Leaked.cs
git add -A && git commit -qm "leak a secret"
expect_fail gitleaks
git reset -q --hard HEAD~1

# 2. A skipped backend test and a skipped frontend test.
sed -i '0,/\[Fact\]/s//[Fact(Skip = "flaky")]/' backend/tests/GuardCheck.UnitTests/Services/TodoItemServiceTests.cs
git commit -qam "skip a backend test"
expect_fail env GUARD_BASE=main node scripts/test-guard.mjs
git reset -q --hard HEAD~1
sed -i "0,/  it('/s//  it.skip('/" frontend/src/app/core/errors/apply-server-errors.spec.ts
git commit -qam "skip a frontend test"
expect_fail env GUARD_BASE=main node scripts/test-guard.mjs
git reset -q --hard HEAD~1

# 3. A deleted test.
git rm -q frontend/src/app/core/errors/global-error-handler.spec.ts
git commit -qm "delete tests"
expect_fail env GUARD_BASE=main node scripts/test-guard.mjs

echo "All guards caught the cheating changes."
