#!/usr/bin/env node
// `npm run e2e`: start the whole stack with docker compose (SQL Server, Keycloak, API, web),
// run Playwright against it, then stop the app containers.
// Tests create their own Keycloak users with random passwords (admin password from .env).
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const frontend = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const root = path.resolve(frontend, '..');
const baseUrl = process.env.E2E_BASE_URL ?? 'http://localhost:8080';
// docker compose reads passwords from .env. On a fresh clone or in CI there is none yet:
// create it from .env.example (same as the README's first-run step). Not random on purpose:
// the SQL Server volume keeps the password it was first started with.
const dotenv = path.join(root, '.env');
if (!existsSync(dotenv)) {
  copyFileSync(path.join(root, '.env.example'), dotenv);
  console.log('e2e: created .env from .env.example');
}
// Playwright needs the Keycloak admin password too (to create test users).
const fromDotenv = Object.fromEntries(
  readFileSync(dotenv, 'utf8')
    .split(/\r?\n/)
    .map((line) => line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/))
    .filter((m) => m !== null)
    .map((m) => [m[1], m[2]]),
);
const env = { ...fromDotenv, ...process.env, E2E_BASE_URL: baseUrl };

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
