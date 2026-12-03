#!/usr/bin/env node
// PreToolUse hook for Bash: block commands that bypass the verification gate.
import { readFileSync } from 'node:fs';

const input = JSON.parse(readFileSync(0, 'utf8') || '{}');
const cmd = String(input?.tool_input?.command ?? '');

const rules = [
  [/--no-verify\b/, 'Skipping git hooks bypasses the verify gate. Fix the failure instead.'],
  [/\bgit\s+push\b.*\s(-f|--force)(\s|$)/, 'Force push is not allowed. Use --force-with-lease only on your own branch, and ask first.'],
  [/\bgit\s+config\b.*core\.hooksPath/, 'Changing hooksPath disables the verify gate.'],
  [/\bgit\s+push\b.*\b(main|master)\b/, 'Do not push to main. Open a PR from a feature branch.'],
  [/ALLOW_TEST_REMOVAL|GUARD_BASE=/, 'Test-guard overrides are set by CI from a human-applied PR label only.'],
];

for (const [pattern, reason] of rules) {
  if (pattern.test(cmd)) {
    process.stderr.write(`Blocked command: ${reason}\n`);
    process.exit(2);
  }
}
process.exit(0);
