#!/usr/bin/env node
// The single verification gate. Agents run it before every PR; the pre-push hook
// and CI run the same steps. One command everywhere = no "works on my machine".
// Node (not make/bash) because it runs the same on Windows, macOS and Linux.
//
// Usage: node scripts/verify.mjs [--quick] [--scope=all|backend|frontend|guards]
//   --quick  skips integration tests, e2e and the backend coverage gate (pre-push)
//   --scope  limits to one side (CI runs backend and frontend as separate jobs);
//            guards = repo-wide checks only
import { existsSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const quick = process.argv.includes('--quick');
const scope = (process.argv.find((a) => a.startsWith('--scope=')) ?? '--scope=all').split('=')[1];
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
// Coverage is collected from unit AND integration runs and merged: handlers are
// tested against real SQL Server, so unit tests alone would undercount them.
// --quick skips integration tests and therefore the coverage gate as well.
const backend = path.join(root, 'backend');
if (existsSync(backend) && ['all', 'backend'].includes(scope)) {
  const testResultsDir = path.join(backend, 'TestResults');
  const testProject = (suffix) =>
    readdirSync(path.join(backend, 'tests')).find((d) => d.endsWith(suffix));
  const runTests = (name, suffix, withCoverage) => {
    const project = testProject(suffix);
    if (!project) return;
    step(name, 'dotnet', [
      'test', '--project', path.join('tests', project), '-c', 'Release', '--no-build',
      ...(withCoverage ? ['--coverage', '--coverage-output-format', 'cobertura', '--results-directory', testResultsDir] : []),
    ], backend);
  };

  rmSync(testResultsDir, { recursive: true, force: true });
  step('backend: format check', 'dotnet', ['format', '--verify-no-changes'], backend);
  step('backend: build (warnings = errors, analyzers, NuGet audit)', 'dotnet', ['build', '-c', 'Release'], backend);
  runTests('backend: unit tests', '.UnitTests', true);
  runTests('backend: architecture tests', '.ArchitectureTests', false);
  if (!quick) {
    runTests('backend: integration tests (Testcontainers SQL Server)', '.IntegrationTests', true);
    step('backend: coverage gate (Domain + Application)', 'node', [
      path.join('scripts', 'coverage-gate.mjs'), 'backend', String(quality.coverage.backend),
    ]);
  }
}

// 3. Frontend
const frontend = path.join(root, 'frontend');
if (existsSync(frontend) && ['all', 'frontend'].includes(scope)) {
  if (!existsSync(path.join(frontend, 'node_modules'))) step('frontend: install', 'npm', ['ci'], frontend);
  rmSync(path.join(frontend, 'coverage'), { recursive: true, force: true });
  step('frontend: lint + generated API client up to date', 'npm', ['run', 'lint'], frontend);
  // Shipped (non-dev) packages with a known high/critical vulnerability fail the gate,
  // like NuGet audit does for the backend. Dev-only advisories come in via Dependabot.
  step('frontend: dependency audit (runtime packages, high+)', 'npm', ['audit', '--omit=dev', '--audit-level=high'], frontend);
  step('frontend: build', 'npm', ['run', 'build'], frontend);
  if (step('frontend: unit tests + coverage', 'npm', ['run', 'test:ci'], frontend)) {
    step('frontend: coverage gate', 'node', [
      path.join('scripts', 'coverage-gate.mjs'), 'frontend', String(quality.coverage.frontend),
    ]);
  }
  // e2e builds and starts the whole stack in Docker (SQL Server, API, web).
  if (!quick) step('frontend: e2e (Playwright on docker compose)', 'npm', ['run', 'e2e'], frontend);
}

// Summary (agents paste this block into the PR body)
const failed = results.filter((r) => !r.ok);
console.log('\n```text');
console.log(`verify${quick ? ' --quick' : ''}: ${failed.length ? 'FAILED' : 'PASSED'}`);
for (const r of results) console.log(`${r.ok ? '✔' : '✘'} ${r.name} (${r.secs}s)`);
console.log('```');
process.exit(failed.length ? 1 : 0);
