#!/usr/bin/env node
// One-time local setup: point git at the versioned hooks in .githooks/.
// Why versioned hooks: on GitHub Free, private repos cannot enforce branch
// protection, so the pre-push hook is the gate that runs verify before code leaves
// the machine.
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync } from 'node:fs';

const r = spawnSync('git', ['config', 'core.hooksPath', '.githooks'], { stdio: 'inherit' });
if (r.status !== 0) {
  console.error('setup: not a git repository yet. Run "git init -b main" first, then rerun.');
  process.exit(1);
}
if (existsSync('.githooks/pre-push')) {
  try { chmodSync('.githooks/pre-push', 0o755); } catch { /* Windows: not needed */ }
}
console.log('setup: git hooks installed (.githooks). Pushes now run "node scripts/verify.mjs --quick".');
