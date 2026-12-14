#!/usr/bin/env node
// PreToolUse hook: block agent edits to files that guard quality and secrets.
// Why a hook and not just a rule in CLAUDE.md: an agent stuck on a red build will
// eventually "fix" the gate instead of the code. A hook makes that impossible.
// Exit code 2 = block; stderr is shown to the agent as the reason.
import { readFileSync } from 'node:fs';
import path from 'node:path';

const input = JSON.parse(readFileSync(0, 'utf8') || '{}');
const filePath = input?.tool_input?.file_path ?? '';
if (!filePath) process.exit(0);

const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const rel = path.relative(root, path.resolve(root, filePath)).split(path.sep).join('/');

const rules = [
  [/^\.env(?!\.example$)(\..*)?$/, 'Secrets file. Put placeholders in .env.example instead.'],
  [/(^|\/)appsettings\.Production\.json$/, 'Production config is managed outside the repo.'],
  [/^\.github\/workflows\//, 'CI workflows are human-owned. Explain the needed change in the PR.'],
  [/^\.githooks\//, 'Git hooks are the verification gate. Human-owned.'],
  [/^scripts\/(verify|test-guard|coverage-gate|setup)\.mjs$/, 'Verification scripts are human-owned.'],
  [/^\.claude\/(settings\.json|hooks\/)/, 'Agent guardrails are human-owned.'],
  [/^backend\/stryker-config\.json$/, 'Mutation testing settings are human-owned.'],
  [/^quality\.json$/, 'Coverage thresholds are human-owned. Add tests instead of lowering them.'],
  [/^backend\/tests\/[^/]*ArchitectureTests\//, 'Architecture rules are human-owned. Fix the design, not the rule.'],
  [/^backend\/openapi\/v1\.json$/, 'API contract snapshot. Change the endpoints; the OpenAPI contract test rewrites this file.'],
  [/^frontend\/src\/app\/core\/api\/generated\//, 'Generated API client. Run `npm run api:generate` in frontend/ instead of editing.'],
  [/^backend\/src\/[^/]+\.(Domain\/Entities|Repositories\/Generated)\//, 'Scaffolded from the database. Add a script in backend/database/migrations/ and run `node scripts/db-scaffold.mjs`; put extra members in a partial class outside this folder.'],
];

for (const [pattern, reason] of rules) {
  if (pattern.test(rel)) {
    process.stderr.write(`Blocked edit to ${rel}: ${reason}\n`);
    process.exit(2);
  }
}
process.exit(0);
