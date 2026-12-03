#!/usr/bin/env node
// The single verification gate. Agents run it before every PR; the pre-push hook
// and CI run the same steps. One command everywhere = no "works on my machine".
// Node (not make/bash) because it runs the same on Windows, macOS and Linux.
//
// Usage: node scripts/verify.mjs [--quick]   (--quick skips integration + e2e)
import { existsSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const quick = process.argv.includes('--quick');
const quality = JSON.parse(readFileSync(path.join(root, 'quality.json'), 'utf8'));
const results = [];

function step(name, cmd, args, cwd = root) {
  process.stdout.write(`\n▶ ${name}\n`);
  const started = Date.now();
  const r = spawnSync(cmd, args, { cwd, stdio: 'inherit', shell: process.platform === 'win32' });
  const ok = r.status === 0;
  results.push({ name, ok, secs: ((Date.now() - started) / 1000).toFixed(1) });
  return ok;
}

// 1. Repo-wide guards (always)
step('test-guard', 'node', [path.join('scripts', 'test-guard.mjs')]);

// 2. Backend
const backend = path.join(root, 'backend');
if (existsSync(backend)) {
  step('backend: format check', 'dotnet', ['format', '--verify-no-changes'], backend);
  step('backend: build', 'dotnet', ['build', '-c', 'Release', '-warnaserror'], backend);
  step('backend: unit + architecture tests', 'dotnet', [
    'test', '-c', 'Release', '--no-build', '--filter', 'Category!=Integration',
    '--collect:XPlat Code Coverage', '--results-directory', 'TestResults',
  ], backend);
  step('backend: coverage gate', 'node', [path.join('scripts', 'coverage-gate.mjs'), 'backend', String(quality.coverage.backend)]);
  if (!quick) {
    step('backend: integration tests (Testcontainers)', 'dotnet', [
      'test', '-c', 'Release', '--no-build', '--filter', 'Category=Integration',
    ], backend);
  }
}

// 3. Frontend
const frontend = path.join(root, 'frontend');
if (existsSync(frontend)) {
  step('frontend: lint', 'npm', ['run', 'lint'], frontend);
  step('frontend: build', 'npm', ['run', 'build'], frontend);
  step('frontend: unit tests + coverage', 'npm', ['run', 'test:ci'], frontend);
  if (!quick) step('frontend: e2e', 'npm', ['run', 'e2e'], frontend);
}

// Summary (agents paste this block into the PR body)
const failed = results.filter((r) => !r.ok);
console.log('\n```text');
console.log(`verify${quick ? ' --quick' : ''}: ${failed.length ? 'FAILED' : 'PASSED'}`);
for (const r of results) console.log(`${r.ok ? '✔' : '✘'} ${r.name} (${r.secs}s)`);
console.log('```');
process.exit(failed.length ? 1 : 0);
