/**
 * Maintenance: report listing photo URLs that reference /media/files/* but have
 * no file on disk. Does not mutate the database.
 *
 *   npm run media:orphans   (from services/assessment/04-stays)
 */
import { ensureDatabaseReady, pool } from '../db.js';
import { collectOrphanMedia } from '../lib/mediaStore.js';

async function main(): Promise<void> {
  await ensureDatabaseReady();
  const report = await collectOrphanMedia(pool);

  console.log(`uploads dir: ${report.dir}`);
  console.log(`dir exists: ${report.dirExists}`);
  console.log(`files on disk: ${report.filesOnDisk}`);
  console.log(`distinct /media/files URLs in listings (photos + offering_profile): ${report.dbMediaRefs}`);
  console.log(`orphans (DB row, file missing): ${report.orphans.length}`);

  if (report.orphans.length === 0) {
    console.log('No orphaned media records.');
    return;
  }

  const byListing = new Map<number, typeof report.orphans>();
  for (const row of report.orphans) {
    const list = byListing.get(row.listing_id) ?? [];
    list.push(row);
    byListing.set(row.listing_id, list);
  }

  console.log('\nAffected listings:');
  for (const [id, rows] of [...byListing.entries()].sort((a, b) => a[0] - b[0])) {
    const first = rows[0]!;
    console.log(
      `  listing ${id} [${first.listing_status}] "${first.title}" — ${rows.length} missing file(s)`,
    );
    for (const r of rows) {
      console.log(`    - ${r.file_url}`);
    }
  }
}

main()
  .catch((err) => {
    console.error('[stays] media:orphans failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
