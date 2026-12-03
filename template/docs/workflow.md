# Workflow: human 20%, agent 80%

```
 Human                         Agent                              Machine
 ─────                         ─────                              ───────
 1. Write spec ───────────────▶ 2. plan-from-spec
                                   (tasks + tests per criterion)
 3. Approve / fix plan ◀──────────┘
                               4. Per task: failing test → code
                                  → node scripts/verify.mjs ────▶ unit, arch, lint, coverage, guards
                               5. open-pr (push) ───────────────▶ pre-push hook (verify --quick)
                                                                  CI: full verify, secrets, deps
 6. Review with checklist ◀────────────────────────────────────── all green?
 7. Merge, or comment ────────▶ 8. Address comments → back to 4
```

## What each side owns

| Human owns | Agent owns |
| --- | --- |
| Specs and acceptance criteria (`docs/specs/`) | Breaking specs into tasks |
| Architecture decisions (`docs/adr/`) | Code, tests, migrations inside those decisions |
| Guardrails: CI, hooks, thresholds, CLAUDE.md | Following them; proposing changes in PR text |
| Review and merge | Making verify green and writing an honest PR body |

## Why it is set up this way

- **Specs are the leverage point.** An agent executes ambiguity confidently. Ten
  minutes on clear acceptance criteria saves an hour of review and rework.
- **Machines check what machines can check.** Build, tests, coverage, layer rules,
  secrets and skipped tests are enforced by CI and hooks, so review time goes to
  what only a human can judge: is this the right behaviour and the right design?
- **Guardrails are human-owned files.** An agent stuck on a red build will try to
  change the gate. Hooks block edits to CI, thresholds and verify scripts.
- **GitHub Free limitation.** Private repos on Free cannot require checks before
  merge. The pre-push hook plus "merge only on green" is the substitute.

## Daily loop with Claude Code (local)

1. Write `docs/specs/NNNN-short-name.md` from `_template.md`.
2. `claude` → "Use plan-from-spec on docs/specs/NNNN-short-name.md".
3. Approve the plan, then "Implement task 1".
4. When it opens the PR: review with `docs/review-checklist.md`.
5. After merge, note any agent mistake that a rule could have prevented and add
   that rule to `CLAUDE.md` (or better: to a test, hook or CI check).
