import bcrypt from 'bcrypt';
import { pool } from '../db.js';
import { ensureBulkListings, localizeExistingHomeListings, refreshDemoListingPhotos } from './seedListings.js';
import { ensureExperienceServiceListings, localizeExistingOfferings } from './seedExperiences.js';
import { ensureMockHostData } from './seedMockHosts.js';
import { ensureRichDemoData } from './seedRichData.js';
import { ensureDemoApprovalFlow } from './seedDemoApproval.js';

const DEMO_PASSWORD = 'stays-demo';

const DEMO_USERS = [
  { email: 'guest@stays.demo', username: 'demo_guest', full_name: 'مهمان نمونه', is_host: false },
  { email: 'host@stays.demo', username: 'demo_host', full_name: 'محمد رضایی', is_host: true },
  { email: 'host.maryam@stays.demo', username: 'host_maryam', full_name: 'مریم کاظمی', is_host: true },
  { email: 'host.reza@stays.demo', username: 'host_reza', full_name: 'رضا احمدی', is_host: true },
];

export async function seedDemoData(): Promise<void> {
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
      await ensureBulkListings(hostId);
      await localizeExistingHomeListings(hostId);
      await refreshDemoListingPhotos(hostId);
      await ensureExperienceServiceListings(hostId);
      await localizeExistingOfferings(hostId);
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
    await ensureBulkListings(hostId);
    await localizeExistingHomeListings(hostId);
    await refreshDemoListingPhotos(hostId);
    await ensureExperienceServiceListings(hostId);
    await localizeExistingOfferings(hostId);
    const demoListingId = await ensureDemoApprovalFlow(hostId);
    console.log(`[stays] demo approval listing #${demoListingId} (instant_book=false)`);
  }

  if (guestId) {
    await ensureMockHostData(hash, guestId);
    await ensureRichDemoData();
  }

  const total = await pool.query('SELECT COUNT(*)::int AS c FROM stays.listings');
  if ((total.rows[0]?.c ?? 0) > 0) {
    console.log('[stays] demo ready — password: stays-demo');
  }
}
