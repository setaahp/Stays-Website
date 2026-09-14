/**
 * Backfill null latitude/longitude from a city catalog (no geocoder API required).
 * Usage: npx tsx src/scripts/backfillListingCoordsFromCity.ts [--dry-run]
 */
import 'dotenv/config';
import { ensureDatabaseReady, pool } from '../db.js';

/** Approximate city centers — Farsi + Latin aliases used in seeds/wizard. */
const CITY_COORDS: Record<string, { lat: number; lng: number }> = {
  تهران: { lat: 35.6892, lng: 51.389 },
  tehran: { lat: 35.6892, lng: 51.389 },
  اصفهان: { lat: 32.6546, lng: 51.668 },
  isfahan: { lat: 32.6546, lng: 51.668 },
  شیراز: { lat: 29.5918, lng: 52.5837 },
  shiraz: { lat: 29.5918, lng: 52.5837 },
  مشهد: { lat: 36.2605, lng: 59.6168 },
  mashhad: { lat: 36.2605, lng: 59.6168 },
  تبریز: { lat: 38.08, lng: 46.2919 },
  tabriz: { lat: 38.08, lng: 46.2919 },
  یزد: { lat: 31.8974, lng: 54.3569 },
  yazd: { lat: 31.8974, lng: 54.3569 },
  کرمان: { lat: 30.2839, lng: 57.0834 },
  kerman: { lat: 30.2839, lng: 57.0834 },
  رشت: { lat: 37.2808, lng: 49.5832 },
  rasht: { lat: 37.2808, lng: 49.5832 },
  قم: { lat: 34.6416, lng: 50.8746 },
  qom: { lat: 34.6416, lng: 50.8746 },
  کیش: { lat: 26.557, lng: 53.98 },
  kish: { lat: 26.557, lng: 53.98 },
  ماسوله: { lat: 37.155, lng: 48.991 },
  masuleh: { lat: 37.155, lng: 48.991 },
  masouleh: { lat: 37.155, lng: 48.991 },
  کرج: { lat: 35.84, lng: 50.9391 },
  karaj: { lat: 35.84, lng: 50.9391 },
  'بندر عباس': { lat: 27.1865, lng: 56.2808 },
  'bandar abbas': { lat: 27.1865, lng: 56.2808 },
  بوشهر: { lat: 28.9234, lng: 50.8203 },
  bushehr: { lat: 28.9234, lng: 50.8203 },
  همدان: { lat: 34.799, lng: 48.5146 },
  hamadan: { lat: 34.799, lng: 48.5146 },
  اهواز: { lat: 31.3183, lng: 48.6706 },
  ahvaz: { lat: 31.3183, lng: 48.6706 },
  قزوین: { lat: 36.2688, lng: 50.0041 },
  qazvin: { lat: 36.2688, lng: 50.0041 },
  اسلامشهر: { lat: 35.5446, lng: 51.2302 },
};

function coordsForCity(city: string | null | undefined): { lat: number; lng: number } | null {
  const raw = (city ?? '').trim();
  if (!raw) return null;
  const direct = CITY_COORDS[raw] ?? CITY_COORDS[raw.toLowerCase()];
  if (direct) return direct;
  for (const [name, coords] of Object.entries(CITY_COORDS)) {
    if (raw.includes(name) || name.includes(raw.toLowerCase())) return coords;
  }
  return null;
}

async function main(): Promise<void> {
  const dryRun = process.argv.includes('--dry-run');
  await ensureDatabaseReady();

  const rows = await pool.query<{
    id: number;
    city: string;
    title: string;
  }>(`
    SELECT id, city, title
    FROM stays.listings
    WHERE latitude IS NULL OR longitude IS NULL
    ORDER BY id
  `);

  if (!rows.rows.length) {
    console.log('[stays] all listings already have coordinates');
    await pool.end();
    return;
  }

  let updated = 0;
  let skipped = 0;

  for (const row of rows.rows) {
    const coords = coordsForCity(row.city);
    if (!coords) {
      console.warn(`[stays] #${row.id}: no city coords for "${row.city}" (${row.title})`);
      skipped++;
      continue;
    }
    if (dryRun) {
      console.log(`[stays] #${row.id}: would set ${coords.lat}, ${coords.lng} (${row.city})`);
    } else {
      await pool.query(
        `UPDATE stays.listings SET latitude = $1, longitude = $2, updated_at = NOW() WHERE id = $3`,
        [coords.lat, coords.lng, row.id],
      );
      console.log(`[stays] #${row.id}: ${coords.lat}, ${coords.lng} (${row.city})`);
    }
    updated++;
  }

  console.log(`[stays] done — ${updated} filled, ${skipped} skipped${dryRun ? ' (dry run)' : ''}`);
  await pool.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
