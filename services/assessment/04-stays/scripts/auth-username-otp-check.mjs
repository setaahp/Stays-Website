/**
 * Quick auth checks: required username, password login by username, email OTP login.
 * Run against local stays API (default http://127.0.0.1:4013).
 */
import { randomBytes } from 'node:crypto';

const BASE = process.env.STAYS_API_BASE || 'http://127.0.0.1:4013/api/v1/stays';
const suffix = randomBytes(4).toString('hex');

async function req(path, body, cookieJar) {
  const headers = { 'Content-Type': 'application/json' };
  if (cookieJar?.cookie) headers.Cookie = cookieJar.cookie;
  const res = await fetch(`${BASE}${path}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
  const setCookie = res.headers.getSetCookie?.() ?? [];
  if (cookieJar && setCookie.length) {
    cookieJar.cookie = setCookie.map((c) => c.split(';')[0]).join('; ');
  }
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

async function main() {
  console.log('[test] base', BASE);

  // 1) signup without username → reject
  const noUser = await req('/auth/register', {
    email: `nouser_${suffix}@test.local`,
    password: 'Test1234',
    full_name: 'No Username',
  });
  assert(noUser.status === 422, `expected 422 without username, got ${noUser.status} ${JSON.stringify(noUser.json)}`);
  assert(
    noUser.json.code === 'USERNAME_REQUIRED' || /username/i.test(String(noUser.json.error)),
    `expected USERNAME_REQUIRED, got ${JSON.stringify(noUser.json)}`,
  );
  console.log('ok 1 — signup without username rejected', noUser.status, noUser.json.code || noUser.json.error);

  // 2) register with username, then login by username+password
  const username = `u_${suffix}`;
  const email = `user_${suffix}@test.local`;
  const reg = await req('/auth/register', {
    email,
    password: 'Test1234',
    full_name: 'OTP Tester',
    username,
  });
  assert(reg.status === 201 && reg.json.ok, `register failed: ${reg.status} ${JSON.stringify(reg.json)}`);
  console.log('ok 2a — register with username', username);

  const login = await req('/auth/login', { login: username, password: 'Test1234' });
  assert(login.status === 200 && login.json.ok && login.json.token, `username login failed: ${JSON.stringify(login.json)}`);
  console.log('ok 2b — login with username+password');

  // 3) email OTP login
  const send = await req('/auth/email-otp/send', { email });
  assert(send.status === 200 && send.json.ok, `otp send failed: ${send.status} ${JSON.stringify(send.json)}`);
  console.log('ok 3a — email otp send', send.json.message);

  // Read code from DB via env DATABASE — or from stays logs. For sandbox without SMTP,
  // code is console.warn'd. Query DB directly with pg if available.
  const { default: pg } = await import('pg');
  const url = process.env.STAYS_DATABASE_URL || 'postgresql://postgres:sandbox-dev@127.0.0.1:5433/stays_assessment';
  const pool = new pg.Pool({ connectionString: url });
  // We can't recover plaintext from bcrypt; in dev SMTP logs the code.
  // Issue a known code by inserting? Better: use a test helper path.
  // Instead re-issue after patching: read latest otp and use bcrypt.compare with candidates — no.
  // Approach: temporarily call issue with mocked send by reading console — fragile.
  // Practical approach for this script: use SQL to replace hash with known bcrypt of 123456.
  const bcrypt = (await import('bcrypt')).default;
  const known = '123456';
  const hash = await bcrypt.hash(known, 10);
  await pool.query(
    `UPDATE stays.otp_codes
     SET code_hash = $2, attempts = 0, consumed_at = NULL,
         expires_at = NOW() + interval '5 minutes'
     WHERE email = $1 AND purpose = 'email_login' AND consumed_at IS NULL`,
    [email.toLowerCase(), hash],
  );
  await pool.end();

  const jar = { cookie: '' };
  const verify = await req('/auth/email-otp/verify', { email, code: known }, jar);
  assert(
    verify.status === 200 && verify.json.ok && verify.json.token,
    `otp verify failed: ${verify.status} ${JSON.stringify(verify.json)}`,
  );
  assert(verify.json.user?.email === email.toLowerCase(), 'verify user email mismatch');
  console.log('ok 3b — login with email+code');

  // Anti-enumeration: unknown email still 200
  const ghost = await req('/auth/email-otp/send', { email: `ghost_${suffix}@test.local` });
  assert(ghost.status === 200 && ghost.json.ok, `ghost send should be 200: ${JSON.stringify(ghost.json)}`);
  console.log('ok 3c — unknown email same response');

  console.log('\nALL AUTH CHECKS PASSED');
}

main().catch((err) => {
  console.error('FAILED', err);
  process.exitCode = 1;
});
