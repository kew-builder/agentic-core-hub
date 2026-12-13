---
name: plan-from-spec
description: Turn a spec in docs/specs/ into small, verifiable implementation tasks before writing any code. Use when starting work on a new spec or feature request.
---

# Plan from spec

Goal: a plan the human can approve in 2 minutes. No code in this step.

1. Read the spec file and every ADR it links. Read `docs/architecture.md`.
2. If an acceptance criterion is ambiguous or untestable, list it under
   **Questions** and stop there. Do not invent requirements.
3. Break the work into tasks. Each task:
   - fits in one PR of at most ~400 changed lines,
   - names the layer(s) it touches (SQL script / Repository / Service / Controller / Web),
   - lists the acceptance criteria it covers, by number from the spec,
   - names the tests that will prove it (`Cancel_shipped_order_returns_409`),
   - says if it needs a migration or a new package (and why).
4. Order tasks so each one leaves `main` releasable (migrations before code that
   needs them; backend before the UI that calls it).
5. Flag anything that needs an architecture decision as **Needs ADR**.
6. Output the plan as a markdown checklist. If working from a GitHub issue, post
   it as a comment on that issue and wait for approval before implementing.
