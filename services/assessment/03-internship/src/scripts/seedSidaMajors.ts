/**
 * بارگذاری/به‌روزرسانی internship.sida_majors از data/major_id.csv
 * Usage: npm run seed:sida-majors [-- --force]
 */
import '../loadEnv.js';
import { pool } from '../db/index.js';
import { ensureTimingPermissionTables } from '../db/index.js';
import { seedSidaMajorsFromCsv } from '../lib/sidaMajorsRepo.js';
import { resolveMajorIdCsvPath } from '../lib/sidaMajorsCsv.js';

const force = process.argv.includes('--force');

async function main() {
  await ensureTimingPermissionTables();
  console.log(`[seed:sida-majors] CSV: ${resolveMajorIdCsvPath()}`);
  const result = await seedSidaMajorsFromCsv(force);
  if (result.skipped) {
    console.log('[seed:sida-majors] table already populated — use --force to re-import');
  } else {
    console.log(`[seed:sida-majors] upserted ${result.inserted} rows`);
  }
}

main()
  .catch((e) => {
    console.error('[seed:sida-majors]', e);
    process.exit(1);
  })
  .finally(() => pool.end());
