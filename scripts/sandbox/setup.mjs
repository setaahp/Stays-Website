#!/usr/bin/env node
import { run } from './lib.mjs';

const steps = [
  ['up', 'scripts/sandbox/up.mjs'],
  ['init-databases', 'scripts/sandbox/init-databases.mjs'],
  ['seed-minimal', 'scripts/sandbox/seed-minimal.mjs'],
  ['apply-env', 'scripts/sandbox/apply-env.mjs'],
];

for (const [label, script] of steps) {
  console.log(`\n════════ ${label} ════════\n`);
  run('node', [script]);
}

console.log('\n✓ sandbox:setup کامل شد. حالا: npm run dev:stack\n');
