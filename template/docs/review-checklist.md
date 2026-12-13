# Review checklist (human)

Target: 10-15 minutes per PR. Things CI already checks are not listed here.
If CI is red, stop: send it back.

## 1. Scope (1 min)
- [ ] The PR does what the spec/issue asks, and nothing else.
- [ ] Size is reviewable (≤ ~400 changed lines excluding migrations/generated code).

## 2. Tests first (5 min) — read these BEFORE the implementation
- [ ] Every acceptance criterion has a named test, and the name describes the behaviour.
- [ ] Failure paths are tested: invalid input, unauthenticated, another user's
      resource (IDOR), not found, conflict.
- [ ] Assertions check outcomes (response body, rows in DB, emitted events),
      not just "no exception" or "mock was called".
- [ ] Integration tests hit real SQL Server via Testcontainers.
- [ ] Would the test fail if the feature were broken? Pick one and imagine
      deleting the key line of code. If the test still passes, it is too weak.

## 3. Design (3 min)
- [ ] Logic sits in the right layer: rules in the Service, queries in the Repository, controller only calls the service and `Respond(...)`.
- [ ] Schema change = a new numbered script in `backend/database/migrations/` + regenerated scaffold; no merged script was edited.
- [ ] No new abstraction that has only one use and no ADR.
- [ ] New packages are justified and their licence is acceptable.

## 4. Data and security (3 min)
- [ ] Migration is safe on existing data and reversible; no long table locks.
- [ ] Every new endpoint has the right auth policy and checks ownership.
- [ ] Nothing sensitive is logged or returned.

## 5. Decide
- [ ] Merge, or leave specific comments (file:line + expected behaviour).
- [ ] If the agent made a mistake a rule could prevent, add that rule
      (prefer a test/hook/CI check over more CLAUDE.md text).

The two things agents get wrong most and machines can't catch:
**tests that check the wrong thing** and **missing ownership checks (IDOR)**.
Spend your time there.
