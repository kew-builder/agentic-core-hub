#!/usr/bin/env node
// Fails when src/app/core/api/generated is not what ng-openapi-gen produces from
// ../backend/openapi/v1.json, i.e. someone changed the API without regenerating the
// client (or edited generated code by hand). Fix: `npm run api:generate`.
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';

const committed = path.join('src', 'app', 'core', 'api', 'generated');
const fresh = mkdtempSync(path.join(tmpdir(), 'api-client-'));

function files(dir, base = dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = path.join(dir, name);
    return statSync(p).isDirectory() ? files(p, base) : [path.relative(base, p)];
  });
}

try {
  const r = spawnSync('npx', ['ng-openapi-gen', '--output', fresh], {
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  if (r.status !== 0) process.exit(r.status ?? 1);

  const expected = files(fresh).sort();
  const actual = files(committed).sort();
  const read = (dir, f) => readFileSync(path.join(dir, f), 'utf8').replace(/\r\n/g, '\n');
  const stale = [
    ...expected.filter((f) => !actual.includes(f) || read(fresh, f) !== read(committed, f)),
    ...actual.filter((f) => !expected.includes(f)),
  ];
  if (stale.length) {
    console.error(`API client is out of date (${stale.join(', ')}). Run: npm run api:generate`);
    process.exit(1);
  }
  console.log('API client matches backend/openapi/v1.json');
} finally {
  rmSync(fresh, { recursive: true, force: true });
}
