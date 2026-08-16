#!/usr/bin/env node
/**
 * Run all security verification scripts and print a summary table.
 */
import { spawn } from 'node:child_process';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = dirname(fileURLToPath(import.meta.url));
const root = resolve(dir, '../..');

const scripts = [
  'verify-login-rate-limit.mjs',
  'verify-user-enumeration.mjs',
  'verify-admin-role.mjs',
  'verify-server-logout.mjs',
  'verify-forged-gateway-header.mjs',
  'verify-booking-race-condition.mjs',
  'verify-payment-amount-tampering.mjs',
  'verify-demo-endpoints-in-prod.mjs',
];

function runOne(file) {
  return new Promise((resolvePromise) => {
    // tsx so scripts can import Stays .ts modules when needed
    const child = spawn(
      process.platform === 'win32' ? 'npx.cmd' : 'npx',
      ['--yes', 'tsx', resolve(dir, file)],
      {
        cwd: root,
        stdio: ['ignore', 'pipe', 'pipe'],
        env: process.env,
        shell: process.platform === 'win32',
      },
    );
    child.stdout.on('data', (d) => process.stdout.write(d));
    child.stderr.on('data', (d) => process.stderr.write(d));
    child.on('close', (code) => {
      resolvePromise({ file, ok: code === 0, code });
    });
  });
}

console.log('══ Security verification suite ══\n');
const results = [];
for (const file of scripts) {
  console.log(`\n── ${file} ──`);
  results.push(await runOne(file));
}

console.log('\n══ Summary ══');
console.log('Script'.padEnd(42) + 'Result');
console.log('-'.repeat(52));
let failed = 0;
for (const r of results) {
  const mark = r.ok ? 'PASS' : 'FAIL';
  if (!r.ok) failed += 1;
  console.log(r.file.padEnd(42) + mark);
}
console.log('-'.repeat(52));
console.log(failed === 0 ? 'ALL PASSED' : `${failed} FAILED`);
process.exit(failed === 0 ? 0 : 1);
