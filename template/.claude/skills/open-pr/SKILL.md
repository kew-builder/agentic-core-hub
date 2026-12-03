---
name: open-pr
description: Verify the change and open a pull request with a complete, honest description. Use when implementation is done and before asking for review.
---

# Open a PR

1. `git status` / `git diff main...HEAD --stat`: only files in scope. Over ~400
   changed lines (excluding migrations and generated client)? Split the branch.
2. Run `node scripts/verify.mjs`. If it fails, fix and rerun. Never open a PR on red.
3. Commits follow Conventional Commits. Squash fixups.
4. Push your feature branch (`git push -u origin <branch>`). The pre-push hook runs verify again.
5. Open the PR with `.github/pull_request_template.md` filled in completely:
   - **What / Why**: link the spec or issue.
   - **Acceptance criteria → tests**: one line per criterion with the test name.
   - **Verify output**: paste the summary block printed by verify.
   - **Risks**: migrations, breaking API changes, new packages (with reason), security-relevant changes.
   - **Reviewer focus**: the 1-3 places where a human should look hardest.
6. Do not claim anything you did not run. If something could not be verified, say so.
