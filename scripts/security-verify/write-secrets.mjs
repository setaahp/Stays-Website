#!/usr/bin/env node
/**
 * Upsert strong local secrets into service .env files.
 * Does NOT print secret values — only file paths and match confirmation hashes.
 */
import { randomBytes, createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');

function hex32() {
  return randomBytes(32).toString('hex');
}

function fingerprint(value) {
  return createHash('sha256').update(value).digest('hex').slice(0, 12);
}

function upsertEnv(filePath, updates) {
  const abs = join(ROOT, filePath);
  let text = existsSync(abs) ? readFileSync(abs, 'utf8') : '';
  if (existsSync(abs)) {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    copyFileSync(abs, `${abs}.backup-${stamp}`);
  }
  for (const [key, value] of Object.entries(updates)) {
    const line = `${key}=${value}`;
    const re = new RegExp(`^${key}=.*$`, 'm');
    if (re.test(text)) {
      text = text.replace(re, line);
    } else {
      if (text.length && !text.endsWith('\n')) text += '\n';
      text += `${line}\n`;
    }
  }
  writeFileSync(abs, text, 'utf8');
  return abs;
}

function readKey(filePath, key) {
  const abs = join(ROOT, filePath);
  if (!existsSync(abs)) return null;
  const m = readFileSync(abs, 'utf8').match(new RegExp(`^${key}=(.*)$`, 'm'));
  return m ? m[1].trim() : null;
}

const STAYS_JWT_SECRET = hex32();
const GATEWAY_INTERNAL_SECRET = hex32();
const SESSION_SECRET = hex32();

/** Services that verify gateway HMAC (must share GATEWAY_INTERNAL_SECRET). */
const gatewayHmacTargets = [
  'apps/gateway/.env',
  'services/general/02-base-entity/.env',
  'services/general/00-iam/.env',
  'services/general/03-1-flow-admin/.env',
  'services/general/03-2-flow-runtime/.env',
  'services/assessment/03-internship/.env',
];

/** SESSION_SECRET must match gateway ↔ SSO. */
const sessionTargets = ['apps/gateway/.env', 'services/general/00-sso/.env'];

const staysEnv = 'services/assessment/04-stays/.env';

const touched = [];

touched.push(
  upsertEnv(staysEnv, {
    STAYS_JWT_SECRET,
    NODE_ENV: 'development',
    PAYMENT_MODE: 'demo',
  }),
);

for (const f of gatewayHmacTargets) {
  touched.push(upsertEnv(f, { GATEWAY_INTERNAL_SECRET }));
}

for (const f of sessionTargets) {
  touched.push(upsertEnv(f, { SESSION_SECRET }));
}

// SSO also benefits from GATEWAY_INTERNAL_SECRET if present as fallback path via other services;
// keep SESSION_SECRET as primary for cookie signing. Optionally set GATEWAY on SSO for consistency.
touched.push(upsertEnv('services/general/00-sso/.env', { GATEWAY_INTERNAL_SECRET, SESSION_SECRET }));

const uniqueTouched = [...new Set(touched.map((p) => p.replace(ROOT + '\\', '').replace(ROOT + '/', '')))];

console.log('Touched .env files:');
for (const f of uniqueTouched) console.log(' -', f);

const gwFp = fingerprint(GATEWAY_INTERNAL_SECRET);
const sessFp = fingerprint(SESSION_SECRET);
const jwtFp = fingerprint(STAYS_JWT_SECRET);

console.log('\nFingerprints (sha256[:12], not secrets):');
console.log(' STAYS_JWT_SECRET         ', jwtFp);
console.log(' GATEWAY_INTERNAL_SECRET  ', gwFp);
console.log(' SESSION_SECRET           ', sessFp);

let mismatch = false;
for (const f of [...gatewayHmacTargets, 'services/general/00-sso/.env']) {
  const v = readKey(f, 'GATEWAY_INTERNAL_SECRET');
  const fp = v ? fingerprint(v) : null;
  const ok = fp === gwFp;
  console.log(` GATEWAY match ${ok ? 'OK' : 'FAIL'} ${f} fp=${fp}`);
  if (!ok) mismatch = true;
}
for (const f of sessionTargets) {
  const v = readKey(f, 'SESSION_SECRET');
  const fp = v ? fingerprint(v) : null;
  const ok = fp === sessFp;
  console.log(` SESSION match ${ok ? 'OK' : 'FAIL'} ${f} fp=${fp}`);
  if (!ok) mismatch = true;
}
{
  const v = readKey(staysEnv, 'STAYS_JWT_SECRET');
  const n = readKey(staysEnv, 'NODE_ENV');
  const p = readKey(staysEnv, 'PAYMENT_MODE');
  console.log(` STAYS_JWT match ${fingerprint(v) === jwtFp ? 'OK' : 'FAIL'} ${staysEnv}`);
  console.log(` NODE_ENV=${n} PAYMENT_MODE=${p}`);
  if (n !== 'development' || p !== 'demo') mismatch = true;
}

if (mismatch) {
  console.error('FAIL secret consistency check');
  process.exit(1);
}
console.log('\nOK secrets written and GATEWAY_INTERNAL_SECRET identical across HMAC consumers');
