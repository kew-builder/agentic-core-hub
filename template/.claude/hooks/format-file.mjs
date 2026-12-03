#!/usr/bin/env node
// PostToolUse hook: format only the file the agent just changed.
// Formatting per-file keeps diffs small and avoids reformatting unrelated code.
// Never fails the tool call: formatting problems surface later in verify.
import { readFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const input = JSON.parse(readFileSync(0, 'utf8') || '{}');
const filePath = input?.tool_input?.file_path;
if (!filePath || !existsSync(filePath)) process.exit(0);

const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const abs = path.resolve(root, filePath);
const run = (cmd, args, cwd) => spawnSync(cmd, args, { cwd, stdio: 'ignore', shell: process.platform === 'win32' });

if (abs.endsWith('.cs')) {
  const backend = path.join(root, 'backend');
  if (existsSync(backend)) run('dotnet', ['format', '--include', path.relative(backend, abs)], backend);
} else if (/\.(ts|html|scss|json)$/.test(abs) && abs.includes(`${path.sep}frontend${path.sep}`)) {
  const frontend = path.join(root, 'frontend');
  if (existsSync(path.join(frontend, 'node_modules'))) {
    run('npx', ['prettier', '--write', abs], frontend);
    if (abs.endsWith('.ts')) run('npx', ['eslint', '--fix', abs], frontend);
  }
}
process.exit(0);
