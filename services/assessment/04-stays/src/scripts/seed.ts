import bcrypt from 'bcrypt';
import { pool } from '../db.js';
import { demoSandboxAllowed } from '../lib/demoSandbox.js';
import { validatePassword } from '../lib/passwordPolicy.js';
import { ensureBulkListings, refreshDemoListingPhotos } from './seedListings.js';
import { ensureExperienceServiceListings } from './seedExperiences.js';

/** Shared sandbox password — 8+ chars, letter + digit (passwordPolicy). */
export const DEMO_PASSWORD = 'stays-demo1';

const demoPasswordCheck = validatePassword(DEMO_PASSWORD);
if (!demoPasswordCheck.ok) {
  throw new Error(`[stays] DEMO_PASSWORD fails policy: ${demoPasswordCheck.code}`);
}

/** Extra easy-login guest (pre-verified). Separate from demo_guest. */
const QUICK_GUEST = {
  email: 'testguest@stays.demo',
  username: 'testguest',
  full_name: 'Test Guest',
  password: 'Test1234',
};

/** Minimal sandbox: one guest + one host. Guest is pre-verified for checkout (no OTP/email). */
const DEMO_USERS = [
  { email: 'guest@stays.demo', username: 'demo_guest', full_name: 'Demo Guest', is_host: false },
  { email: 'host@stays.demo', username: 'demo_host', full_name: 'Arash Moradi', is_host: true },
];

async function catalogCount(hostId: number): Promise<number> {
  const row = await pool.query<{ c: number }>(
    `SELECT COUNT(*)::int AS c FROM stays.listings WHERE host_id = $1`,
    [hostId],
  );
  return row.rows[0]?.c ?? 0;
}

async function ensureCuratedCatalog(hostId: number, label: string): Promise<void> {
  const existing = await catalogCount(hostId);
  if (existing > 0) {
    console.log(`[stays] ${label} — catalog already present (${existing}), keeping messages/bookings`);
    await refreshDemoListingPhotos(hostId);
    return;
  }
  await ensureBulkListings(hostId);
  await refreshDemoListingPhotos(hostId);
  await ensureExperienceServiceListings(hostId);
  const after = await catalogCount(hostId);
  console.log(`[stays] ${label} — seeded curated catalog (${after} listings)`);
}

/**
 * Seeds demo users/listings. Hard-gated: PAYMENT_MODE=demo AND NODE_ENV≠production
 * (same as demoSandboxAllowed()). Never runs — and never prints the demo password —
 * in production.
 */
export async function seedDemoData(): Promise<void> {
  if (!demoSandboxAllowed()) {
    console.log(
      '[stays] demo seed skipped — requires PAYMENT_MODE=demo and NODE_ENV≠production',
    );
    return;
  }

  const testReset = await pool.query(
    `SELECT 1 FROM stays.users WHERE username = 'user_host_01' LIMIT 1`,
  );
  const isTestReset = (testReset.rowCount ?? 0) > 0;
  if (isTestReset) {
    const host = await pool.query<{ id: number }>(
      `SELECT id FROM stays.users WHERE is_host = true ORDER BY id LIMIT 1`,
    );
    const hostId = host.rows[0]?.id;
    if (hostId) {
      // Do NOT truncate on every boot — CASCADE wipes stays.messages / notifications history.
      await ensureCuratedCatalog(hostId, 'test-reset mode');
      const counts = await pool.query<{ offering_type: string; c: number }>(
        `SELECT offering_type, COUNT(*)::int AS c FROM stays.listings WHERE host_id = $1 GROUP BY offering_type`,
        [hostId],
      );
      console.log('[stays] test-reset mode — topped up listings:', counts.rows);
    } else {
      console.log('[stays] test-reset users present — no host found for listing seed');
    }
    return;
  }

  const hash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const userIds = new Map<string, number>();

  for (const u of DEMO_USERS) {
    const res = await pool.query<{ id: number }>(
      `INSERT INTO stays.users (email, password_hash, full_name, username, is_host)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (email) DO UPDATE SET
         password_hash = EXCLUDED.password_hash,
         full_name = EXCLUDED.full_name,
         username = COALESCE(stays.users.username, EXCLUDED.username),
         is_host = EXCLUDED.is_host
       RETURNING id`,
      [u.email, hash, u.full_name, u.username, u.is_host],
    );
    userIds.set(u.email, res.rows[0]!.id);
  }

  await pool.query(
    `UPDATE stays.users SET username = 'demo_guest' WHERE email = 'guest@stays.demo' AND username IS NULL`,
  );
  await pool.query(
    `UPDATE stays.users SET username = 'demo_host' WHERE email = 'host@stays.demo' AND username IS NULL`,
  );
  await pool.query(`UPDATE stays.users SET is_host = false WHERE email = 'guest@stays.demo'`);
  await pool.query(`UPDATE stays.users SET is_host = true WHERE email = 'host@stays.demo'`);

  // Pre-verify demo guest so checkout/booking skips email OTP and phone OTP.
  await pool.query(
    `UPDATE stays.users
     SET email_verified = true,
         email_verified_at = COALESCE(email_verified_at, NOW()),
         phone_verified = true,
         phone = COALESCE(NULLIF(BTRIM(phone), ''), '09120000001')
     WHERE email = 'guest@stays.demo'`,
  );

  {
    const quickCheck = validatePassword(QUICK_GUEST.password);
    if (!quickCheck.ok) throw new Error(`[stays] QUICK_GUEST password fails policy: ${quickCheck.code}`);
    const quickHash = await bcrypt.hash(QUICK_GUEST.password, 10);
    await pool.query(
      `INSERT INTO stays.users (email, password_hash, full_name, username, is_host)
       VALUES ($1, $2, $3, $4, false)
       ON CONFLICT (email) DO UPDATE SET
         password_hash = EXCLUDED.password_hash,
         full_name = EXCLUDED.full_name,
         username = COALESCE(stays.users.username, EXCLUDED.username),
         is_host = false
       RETURNING id`,
      [QUICK_GUEST.email, quickHash, QUICK_GUEST.full_name, QUICK_GUEST.username],
    );
    await pool.query(
      `UPDATE stays.users
       SET email_verified = true,
           email_verified_at = COALESCE(email_verified_at, NOW()),
           phone_verified = true,
           phone = COALESCE(NULLIF(BTRIM(phone), ''), '09121112233'),
           is_host = false
       WHERE email = $1`,
      [QUICK_GUEST.email],
    );
  }

  const hostId = userIds.get('host@stays.demo');
  if (hostId) {
    await ensureCuratedCatalog(hostId, 'demo ready');
    const counts = await pool.query<{ offering_type: string; c: number }>(
      `SELECT offering_type, COUNT(*)::int AS c
       FROM stays.listings WHERE host_id = $1
       GROUP BY offering_type ORDER BY offering_type`,
      [hostId],
    );
    const total = counts.rows.reduce((sum, r) => sum + r.c, 0);
    console.log('[stays] curated catalog:', counts.rows, `(total ${total})`);
  }

  console.log(
    `[stays] demo ready — guest ${QUICK_GUEST.email} / ${QUICK_GUEST.username} password: ${QUICK_GUEST.password} (pre-verified, sandbox only)`,
  );
}
