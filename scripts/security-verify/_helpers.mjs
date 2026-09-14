/**
 * Shared helpers for security-verify scripts.
 */
import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import bcrypt from 'bcrypt';
import pg from 'pg';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const STAYS_ROOT = resolve(ROOT, 'services/assessment/04-stays');

export const STAYS_BASE = (process.env.STAYS_VERIFY_URL || 'http://127.0.0.1:4013').replace(/\/$/, '');
export const STAYS_API = `${STAYS_BASE}/api/v1/stays`;
export const BE_BASE = (process.env.BASE_ENTITY_VERIFY_URL || 'http://127.0.0.1:4001').replace(/\/$/, '');
export const BE_API = `${BE_BASE}/api/v1/base-entity`;

function readEnvKey(fileRel, key) {
  const envPath = resolve(ROOT, fileRel);
  if (!existsSync(envPath)) return null;
  const m = readFileSync(envPath, 'utf8').match(new RegExp(`^${key}=(.*)$`, 'm'));
  return m ? m[1].trim() : null;
}

function readStaysDatabaseUrl() {
  return process.env.STAYS_DATABASE_URL || readEnvKey('services/assessment/04-stays/.env', 'STAYS_DATABASE_URL');
}

export function pass(name, detail = '') {
  console.log(`PASS ${name}${detail ? ` — ${detail}` : ''}`);
}

export function fail(name, detail) {
  console.error(`FAIL ${name} — ${detail}`);
  process.exitCode = 1;
  throw new Error(`${name}: ${detail}`);
}

export async function staysFetch(path, opts = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(opts.headers || {}),
  };
  if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
  const res = await fetch(`${STAYS_API}${path}`, {
    credentials: 'include',
    ...opts,
    headers,
    body: opts.body != null && typeof opts.body !== 'string' ? JSON.stringify(opts.body) : opts.body,
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }
  const setCookies =
    typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
  return { res, json, status: res.status, setCookies };
}

export async function ensureStaysUp() {
  try {
    const res = await fetch(`${STAYS_BASE}/health`, { signal: AbortSignal.timeout(4000) });
    if (!res.ok) fail('stays-health', `status ${res.status}`);
  } catch (e) {
    fail('stays-health', `Stays not reachable at ${STAYS_BASE}: ${e.message}`);
  }
}

export async function ensureBaseEntityUp() {
  try {
    const res = await fetch(`${BE_BASE}/health`, { signal: AbortSignal.timeout(4000) });
    if (!res.ok) fail('be-health', `status ${res.status}`);
  } catch (e) {
    fail('be-health', `base-entity not reachable at ${BE_BASE}: ${e.message}`);
  }
}

export function uniqueEmail(tag) {
  return `secverify_${tag}_${Date.now()}_${Math.random().toString(16).slice(2, 8)}@example.test`;
}

/** Insert user + mint tokens via issueTokenPair (no register/login rate-limit burn). */
export async function createFixtureUser({
  email,
  password = 'VerifyPass1!',
  full_name = 'Security Verify',
}) {
  // Ensure JWT secret is loaded for issueTokenPair before import.
  const jwt = readEnvKey('services/assessment/04-stays/.env', 'STAYS_JWT_SECRET');
  if (jwt) process.env.STAYS_JWT_SECRET = jwt;
  if (!process.env.STAYS_DATABASE_URL) {
    const db = readStaysDatabaseUrl();
    if (db) process.env.STAYS_DATABASE_URL = db;
  }

  const dbUrl = readStaysDatabaseUrl();
  if (!dbUrl) fail('fixture', 'STAYS_DATABASE_URL missing');

  const pool = new pg.Pool({ connectionString: dbUrl });
  let userRow;
  try {
    const hash = await bcrypt.hash(password, 10);
    const username = `u_${email.replace(/[^a-z0-9]/gi, '').slice(0, 18)}_${Math.random().toString(16).slice(2, 6)}`;
    const ins = await pool.query(
      `INSERT INTO stays.users (email, password_hash, full_name, username, is_host, is_admin)
       VALUES ($1, $2, $3, $4, false, false)
       ON CONFLICT (email) DO UPDATE
         SET password_hash = EXCLUDED.password_hash, full_name = EXCLUDED.full_name
       RETURNING id, email, full_name, is_host, is_admin, username`,
      [email.toLowerCase(), hash, full_name, username],
    );
    userRow = ins.rows[0];
  } finally {
    await pool.end();
  }

  const { issueTokenPair } = await import(
    pathToFileURL(resolve(STAYS_ROOT, 'src/middleware/auth.ts')).href
  );
  const tokens = await issueTokenPair({
    id: userRow.id,
    email: userRow.email,
    full_name: userRow.full_name,
    is_host: Boolean(userRow.is_host),
  });

  return {
    ...tokens,
    user: {
      id: userRow.id,
      email: userRow.email,
      full_name: userRow.full_name,
      is_host: Boolean(userRow.is_host),
      is_admin: Boolean(userRow.is_admin),
      username: userRow.username,
    },
    email,
    password,
  };
}

/** Prefer API register (asserts role flags ignored); fall back to fixture mint. */
export async function registerUser(opts) {
  const { email, password = 'VerifyPass1!', full_name = 'Security Verify' } = opts;
  const { status, json } = await staysFetch('/auth/register', {
    method: 'POST',
    body: { email, password, full_name, is_admin: true, is_host: true },
  });
  if (status === 201 && json?.token) {
    return { ...json, email, password };
  }
  if (status === 429 || status === 409) {
    return createFixtureUser({ email, password, full_name });
  }
  fail('register', `status=${status} body=${JSON.stringify(json)}`);
}

export async function findBookableListing(guestToken) {
  const { status, json } = await staysFetch('/listings?limit=40', { token: guestToken });
  if (status !== 200) fail('listings', `status=${status}`);
  const rows = Array.isArray(json?.data) ? json.data : [];
  const stay = rows.find((l) => {
    const ot = String(l.offering_type || 'home').toLowerCase();
    return (ot === 'home' || ot === 'stay' || ot === 'property' || !l.offering_type) && l.id;
  });
  if (!stay) fail('listings', 'no stay listing available — seed demo data first');
  return stay;
}

export function futureDateRange(dayOffset = 40, nights = 2) {
  const start = new Date();
  start.setUTCDate(start.getUTCDate() + dayOffset);
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + nights);
  const iso = (d) => d.toISOString().slice(0, 10);
  return { check_in: iso(start), check_out: iso(end) };
}
