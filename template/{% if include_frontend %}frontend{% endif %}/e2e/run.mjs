#!/usr/bin/env node
// `npm run e2e`: start the whole stack with docker compose (SQL Server, API, web),
// run Playwright against it, then stop the app containers.
// A fresh random JWT signing key per run: nothing secret is stored anywhere.
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { copyFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const frontend = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const root = path.resolve(frontend, '..');
const baseUrl = process.env.E2E_BASE_URL ?? 'http://localhost:8080';
const env = {
  ...process.env,
  E2E_BASE_URL: baseUrl,
  LOCAL_JWT_SIGNING_KEY: process.env.LOCAL_JWT_SIGNING_KEY ?? randomBytes(32).toString('base64'),
};
// docker compose needs MSSQL_SA_PASSWORD. On a fresh clone or in CI there is no .env yet:
// create it from .env.example (same as the README's first-run step). Not random on purpose:
// the SQL Server volume keeps the password it was first started with.
if (!env.MSSQL_SA_PASSWORD && !existsSync(path.join(root, '.env'))) {
  copyFileSync(path.join(root, '.env.example'), path.join(root, '.env'));
  console.log('e2e: created .env from .env.example');
}

const run = (cmd, args, cwd) =>
  spawnSync(cmd, args, { cwd, env, stdio: 'inherit', shell: process.platform === 'win32' })
    .status ?? 1;
const compose = (...args) => run('docker', ['compose', '--profile', 'app', ...args], root);

async function waitForApi(timeoutMs = 180_000) {
  const until = Date.now() + timeoutMs;
  while (Date.now() < until) {
    try {
      if ((await fetch(`${baseUrl}/health/ready`)).ok) return true;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 2000));
  }
  return false;
}

let status = compose('up', '--build', '--detach', '--wait');
if (status === 0 && !(await waitForApi())) {
  console.error(`e2e: ${baseUrl}/health/ready did not answer 200 in time. API logs:`);
  compose('logs', '--tail', '100', 'api');
  status = 1;
}
if (status === 0) status = run('npx', ['playwright', 'test', ...process.argv.slice(2)], frontend);
if (!process.env.E2E_KEEP_UP) compose('rm', '--stop', '--force', 'api', 'web');
process.exit(status);
