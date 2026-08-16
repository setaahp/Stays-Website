import bcrypt from 'bcrypt';
import { pool } from '../db.js';
import { demoSandboxAllowed } from '../lib/demoSandbox.js';
import { ensureBulkListings, refreshDemoListingPhotos } from './seedListings.js';
import { ensureExperienceServiceListings } from './seedExperiences.js';
import { ensureMockHostData } from './seedMockHosts.js';
import { ensureRichDemoData } from './seedRichData.js';
import { ensureDemoApprovalFlow } from './seedDemoApproval.js';

const DEMO_PASSWORD = 'stays-demo';

const DEMO_USERS = [
  { email: 'guest@stays.demo', username: 'demo_guest', full_name: 'Demo Guest', is_host: false },
  { email: 'host@stays.demo', username: 'demo_host', full_name: 'Arash Moradi', is_host: true },
  { email: 'host.maryam@stays.demo', username: 'host_maryam', full_name: 'Maryam Kazemi', is_host: true },
  { email: 'host.reza@stays.demo', username: 'host_reza', full_name: 'Reza Ahmadi', is_host: true },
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
 * Seeds demo users/listings. Hard-gated: PAYMENT_MODE=demo AND NODE_ENV≠production.
 * Never runs (and never prints stays-demo) in production.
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
  await pool.query(`UPDATE stays.users SET is_host = true WHERE email IN (
    'host@stays.demo', 'host.maryam@stays.demo', 'host.reza@stays.demo'
  )`);

  const hostId = userIds.get('host@stays.demo');
  const guestId = userIds.get('guest@stays.demo');
  if (hostId) {
    await ensureCuratedCatalog(hostId, 'demo ready');
    const demoListingId = await ensureDemoApprovalFlow(hostId);
    console.log(`[stays] demo approval listing #${demoListingId} (instant_book=false)`);
    const counts = await pool.query<{ offering_type: string; c: number }>(
      `SELECT offering_type, COUNT(*)::int AS c
       FROM stays.listings WHERE host_id = $1
       GROUP BY offering_type ORDER BY offering_type`,
      [hostId],
    );
    console.log('[stays] curated catalog:', counts.rows);
  }

  if (guestId) {
    await ensureMockHostData(hash, guestId);
    await ensureRichDemoData();
  }

  console.log('[stays] demo ready — password: stays-demo (sandbox only)');
}
