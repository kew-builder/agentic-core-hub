---
name: fix-bug
description: Fix a reported bug by first reproducing it with a failing test, then making the smallest change that passes. Use for any bug report or failing behaviour.
---

# Fix a bug

1. Restate the bug as: given / when / expected / actual. If you can't, ask.
2. Write a test at the lowest layer that can show the bug (unit if possible,
   integration if it involves HTTP, DB or auth). Run it. **It must fail for the
   reason in the report.** If it passes, you have not reproduced the bug: stop
   and report what you found.
3. Find the root cause. Write one sentence on it for the PR.
4. Make the smallest change that makes the test pass. No unrelated refactors.
5. Search for the same pattern elsewhere (`grep`) and list other places that
   may have the bug in the PR body. Fix them only if the issue asks for it.
6. Run `node scripts/verify.mjs`.
7. PR title: `fix(<area>): <what was wrong>`. Body includes the failing-then-passing test name.
