#!/usr/bin/env node
// Fails when line coverage of the core layers is below the threshold.
// Only Domain + Application count for the backend: that is where business logic
// lives. Counting Api/Infrastructure would let trivial wiring code pad the number.
//
// Usage: node scripts/coverage-gate.mjs backend <minPercent>
//        node scripts/coverage-gate.mjs frontend <minPercent>
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [target, minArg] = process.argv.slice(2);
const min = Number(minArg);

function findFiles(dir, name, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir)) {
    const p = path.join(dir, entry);
    if (statSync(p).isDirectory()) {
      if (entry !== 'node_modules') findFiles(p, name, out);
    } else if (entry === name) out.push(p);
  }
  return out;
}

let covered = 0;
let valid = 0;

if (target === 'backend') {
  // Cobertura from coverlet; merge all reports, keep only Domain/Application packages.
  for (const file of findFiles(path.join(root, 'backend', 'TestResults'), 'coverage.cobertura.xml')) {
    const xml = readFileSync(file, 'utf8');
    for (const pkg of xml.matchAll(/<package\s+name="([^"]+)"[\s\S]*?<\/package>/g)) {
      if (!/\.(Domain|Application)$/.test(pkg[1])) continue;
      const seen = new Map();
      for (const cls of pkg[0].matchAll(/<class\s[^>]*filename="([^"]+)"[\s\S]*?<\/class>/g)) {
        for (const line of cls[0].matchAll(/<line\s+number="(\d+)"\s+hits="(\d+)"/g)) {
          const key = `${cls[1]}:${line[1]}`;
          seen.set(key, Math.max(seen.get(key) ?? 0, Number(line[2])));
        }
      }
      valid += seen.size;
      covered += [...seen.values()].filter((h) => h > 0).length;
    }
  }
} else if (target === 'frontend') {
  // Istanbul json-summary from Vitest (--coverage.reporter=json-summary)
  const [summary] = findFiles(path.join(root, 'frontend', 'coverage'), 'coverage-summary.json');
  if (summary) {
    const total = JSON.parse(readFileSync(summary, 'utf8')).total.lines;
    covered = total.covered;
    valid = total.total;
  }
} else {
  console.error('usage: coverage-gate.mjs <backend|frontend> <minPercent>');
  process.exit(2);
}

if (valid === 0) {
  console.error(`coverage-gate(${target}): no coverage data found. Did the tests run with coverage?`);
  process.exit(1);
}
const pct = (covered / valid) * 100;
console.log(`coverage-gate(${target}): ${pct.toFixed(1)}% lines (${covered}/${valid}), minimum ${min}%`);
process.exit(pct + 1e-9 >= min ? 0 : 1);
