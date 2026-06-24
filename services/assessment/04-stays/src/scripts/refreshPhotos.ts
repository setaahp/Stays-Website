import 'dotenv/config';
import { pool } from '../db.js';
import { refreshDemoListingPhotos } from './seedListings.js';

async function main() {
  const host = await pool.query<{ id: number }>(
    `SELECT id FROM stays.users WHERE email = 'host@stays.demo' LIMIT 1`,
  );
  const hostId = host.rows[0]?.id;
  if (!hostId) {
    console.error('demo_host not found');
    process.exit(1);
  }
  await refreshDemoListingPhotos(hostId);
  await pool.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
