# 0001 — Agentic workflow with machine-enforced guardrails

Date: (project creation)
Status: accepted

## Context
AI agents write most of the code. They are fast but will make a red build green
by the shortest path, including weakening tests. Human review time is the bottleneck.

## Decision
- Every change goes spec → plan → test-first implementation → `scripts/verify.mjs` → PR → human review.
- Quality gates (tests, coverage, layer rules, skipped-test and fake-DB detection,
  secrets scan) are enforced by scripts, git hooks and CI, not by instructions alone.
- Guardrail files are human-owned and protected from agent edits by Claude Code hooks.
- Integration tests use real SQL Server via Testcontainers; no in-memory fakes.

## Consequences
- Slower first PRs; much less review time per PR afterwards.
- Integration tests need Docker locally and in CI.
- Changing a guardrail is a deliberate human act, visible in review.

## Alternatives considered
- Rules in CLAUDE.md only — agents drift from instructions under pressure; not enforceable.
- Mocked repositories in integration tests — fast, but miss SQL, mapping and migration bugs.
