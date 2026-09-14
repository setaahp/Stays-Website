/**
 * Align curated demo home prices with realistic toman amounts (seedListings.ts).
 * Usage: npx tsx src/scripts/updateCuratedHomePrices.ts [--dry-run]
 */
import 'dotenv/config';
import { ensureDatabaseReady, pool } from '../db.js';
import { CURATED_HOMES } from './seedListings.js';

async function main(): Promise<void> {
  const dryRun = process.argv.includes('--dry-run');
  await ensureDatabaseReady();

  for (const home of CURATED_HOMES) {
    if (dryRun) {
      console.log(`[stays] would set "${home.title}" → ${home.price_per_night}`);
      continue;
    }
    const r = await pool.query(
      `UPDATE stays.listings
       SET price_per_night = $2, cleaning_fee = $3, updated_at = NOW()
       WHERE title = $1
       RETURNING id, title, price_per_night`,
      [home.title, home.price_per_night, home.cleaning_fee],
    );
    if (!r.rows.length) {
      console.warn(`[stays] no row for "${home.title}"`);
    } else {
      for (const row of r.rows) {
        console.log(`[stays] #${row.id} ${row.title} → ${row.price_per_night}`);
      }
    }
  }

  await pool.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
