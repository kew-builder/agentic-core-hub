#!/usr/bin/env node
// Guards against the most common ways AI agents make a build green without
// making the code right: skipped/focused tests, in-memory DB fakes, and
// silently deleted tests.
//
// Test-count check compares against GUARD_BASE (default origin/main) when that
// ref exists. A deliberate removal is allowed only when CI sets
// ALLOW_TEST_REMOVAL=1 (from the human-applied PR label "tests-removed-ok").
import { spawnSync } from 'node:child_process';

const git = (...args) => spawnSync('git', args, { encoding: 'utf8' });
const errors = [];

// 1. Forbidden patterns in tracked files
const forbidden = [
  { re: /\[(Fact|Theory)\s*\([^)]*Skip\s*=/, glob: '*.cs', why: 'skipped xUnit test' },
  { re: /\b(it|test|describe)\.(skip|only|todo)\s*\(/, glob: '*.ts', why: 'skipped/focused test' },
  { re: /\b(xit|xdescribe|fit|fdescribe)\s*\(/, glob: '*.ts', why: 'skipped/focused test' },
  { re: /Microsoft\.EntityFrameworkCore\.InMemory/, glob: '*.csproj', why: 'EF InMemory provider (use Testcontainers)' },
  { re: /\bUseInMemoryDatabase\s*\(/, glob: '*.cs', why: 'EF InMemory provider (use Testcontainers)' },
  { re: /\bUseSqlite\s*\(/, glob: '*Tests*/*.cs', why: 'SQLite stand-in for SQL Server in tests' },
];

for (const { re, glob, why } of forbidden) {
  const r = git('grep', '-n', '-E', re.source, '--', glob, `**/${glob}`);
  if (r.stdout.trim()) {
    for (const line of r.stdout.trim().split('\n')) errors.push(`${why}: ${line}`);
  }
}

// 2. Test count must not drop vs base
const base = process.env.GUARD_BASE ?? 'origin/main';
const testPatterns = [
  { re: '\\[(Fact|Theory)\\b', glob: '*.cs' },
  { re: '\\b(it|test)\\s*\\(', glob: '*.spec.ts' },
];
function countTests(ref) {
  let total = 0;
  for (const { re, glob } of testPatterns) {
    const args = ['grep', '-c', '-E', re];
    if (ref) args.push(ref);
    args.push('--', glob, `**/${glob}`);
    const r = git(...args);
    for (const line of r.stdout.trim().split('\n').filter(Boolean)) {
      total += Number(line.split(':').pop()) || 0;
    }
  }
  return total;
}

const hasBase = git('rev-parse', '--verify', '--quiet', base).status === 0;
if (hasBase) {
  const before = countTests(base);
  const after = countTests(null);
  console.log(`test-guard: tests ${before} (${base}) -> ${after} (working tree)`);
  if (after < before && process.env.ALLOW_TEST_REMOVAL !== '1') {
    errors.push(
      `test count dropped from ${before} to ${after}. If intentional, a human adds the "tests-removed-ok" label to the PR.`,
    );
  }
} else {
  console.log(`test-guard: base ${base} not found, skipping test-count check`);
}

if (errors.length) {
  console.error('test-guard FAILED:\n' + errors.map((e) => `  - ${e}`).join('\n'));
  process.exit(1);
}
console.log('test-guard: OK');
