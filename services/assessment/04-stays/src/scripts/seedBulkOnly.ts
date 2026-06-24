import 'dotenv/config';
import { ensureDatabaseReady, pool } from '../db.js';
import { ensureBulkListings, refreshDemoListingPhotos } from './seedListings.js';
import { ensureExperienceServiceListings } from './seedExperiences.js';

async function seedListingsForHost(hostId: number, label: string): Promise<void> {
  console.log(`[stays] bulk seed for ${label} (id ${hostId})`);
  await ensureBulkListings(hostId);
  await refreshDemoListingPhotos(hostId);
  await ensureExperienceServiceListings(hostId);
}

async function main(): Promise<void> {
  await ensureDatabaseReady();

  const fresh = process.argv.includes('--fresh');
  if (fresh) {
    await pool.query(`
      TRUNCATE TABLE
        stays.booking_locks,
        stays.reviews,
        stays.bookings,
        stays.listing_sessions,
        stays.listings
      RESTART IDENTITY CASCADE
    `);
    console.log('[stays] cleared listings and related bookings');
  }

  const hosts = await pool.query<{ id: number; email: string }>(
    `SELECT id, email FROM stays.users WHERE is_host = true ORDER BY id`,
  );
  if (!hosts.rows.length) {
    console.error('[stays] no host users found — create users first');
    process.exit(1);
  }

  const preferred = hosts.rows.find((h) => h.email === 'host@stays.demo') ?? hosts.rows[0]!;
  await seedListingsForHost(preferred.id, preferred.email);

  const counts = await pool.query<{ offering_type: string; c: number }>(
    `SELECT offering_type, COUNT(*)::int AS c
     FROM stays.listings
     WHERE host_id = $1
     GROUP BY offering_type
     ORDER BY offering_type`,
    [preferred.id],
  );
  console.log('[stays] listing counts for host:', counts.rows);
}

main()
  .catch((err) => {
    console.error('[stays] bulk seed failed:', err);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
