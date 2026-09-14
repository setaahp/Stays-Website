import 'dotenv/config';
import { ensureDatabaseReady, pool } from '../db.js';
import { buildGeocodeQuery, forwardGeocode, hasGeocoderConfigured } from '../lib/geocoding.js';

const DELAY_MS = 200;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main(): Promise<void> {
  if (!hasGeocoderConfigured()) {
    console.error('[stays] NESHAN_API_KEY (or MAPBOX_ACCESS_TOKEN) is required for geocode backfill');
    process.exit(1);
  }

  const dryRun = process.argv.includes('--dry-run');
  await ensureDatabaseReady();

  const rows = await pool.query<{
    id: number;
    address: string | null;
    city: string;
    country: string;
  }>(`
    SELECT id, address, city, country
    FROM stays.listings
    WHERE latitude IS NULL OR longitude IS NULL
    ORDER BY id
  `);

  if (!rows.rows.length) {
    console.log('[stays] all listings already have coordinates');
    await pool.end();
    return;
  }

  console.log(`[stays] geocoding ${rows.rows.length} listing(s)${dryRun ? ' (dry run)' : ''}…`);

  let updated = 0;
  let failed = 0;

  for (const row of rows.rows) {
    const query = buildGeocodeQuery({
      address: row.address,
      city: row.city,
      country: row.country,
    });

    if (!query) {
      console.warn(`[stays] #${row.id}: skip — no address/city/country`);
      failed++;
      continue;
    }

    const coords = await forwardGeocode(query);
    if (!coords) {
      console.warn(`[stays] #${row.id}: no result for "${query}"`);
      failed++;
      await sleep(DELAY_MS);
      continue;
    }

    if (dryRun) {
      console.log(`[stays] #${row.id}: would set ${coords.lat}, ${coords.lng} ("${query}")`);
    } else {
      await pool.query(
        `UPDATE stays.listings SET latitude = $1, longitude = $2, updated_at = NOW() WHERE id = $3`,
        [coords.lat, coords.lng, row.id],
      );
      console.log(`[stays] #${row.id}: ${coords.lat}, ${coords.lng}`);
    }

    updated++;
    await sleep(DELAY_MS);
  }

  console.log(`[stays] done — ${updated} geocoded, ${failed} skipped/failed`);
  await pool.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
