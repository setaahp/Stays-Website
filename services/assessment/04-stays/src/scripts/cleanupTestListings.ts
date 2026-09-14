import 'dotenv/config';
import { ensureDatabaseReady, pool } from '../db.js';
import { describeTestListing, type ListingPhotoProbe, type TestListingMatch } from '../lib/testListingDetect.js';
import { upsertCuratedHomes, refreshDemoListingPhotos } from './seedListings.js';
import { upsertCuratedOfferings } from './seedExperiences.js';

async function countPublished(): Promise<number> {
  const row = await pool.query<{ c: number }>(
    `SELECT COUNT(*)::int AS c FROM stays.listings
     WHERE listing_status = 'published' AND is_active = true`,
  );
  return row.rows[0]?.c ?? 0;
}

async function findTestListings(): Promise<TestListingMatch[]> {
  const rows = await pool.query<ListingPhotoProbe>(
    `SELECT id, title, offering_type, listing_status, host_id, photos
     FROM stays.listings
     WHERE COALESCE(listing_status, 'published') <> 'deleted'
     ORDER BY id`,
  );
  return rows.rows
    .map(describeTestListing)
    .filter((m): m is TestListingMatch => m != null);
}

async function softDeleteTestListings(ids: number[]): Promise<number> {
  if (!ids.length) return 0;
  const res = await pool.query(
    `UPDATE stays.listings
     SET listing_status = 'deleted', is_active = false, updated_at = NOW()
     WHERE id = ANY($1::int[]) AND COALESCE(listing_status, 'published') <> 'deleted'`,
    [ids],
  );
  return res.rowCount ?? 0;
}

async function resolveDemoHostId(): Promise<number | null> {
  const row = await pool.query<{ id: number }>(
    `SELECT id FROM stays.users WHERE email = 'host@stays.demo' OR username = 'demo_host' ORDER BY id LIMIT 1`,
  );
  return row.rows[0]?.id ?? null;
}

async function restoreCuratedCatalog(hostId: number): Promise<void> {
  console.log(`[stays] restoring curated catalog for host ${hostId}…`);
  await upsertCuratedHomes(hostId);
  await refreshDemoListingPhotos(hostId);
  await upsertCuratedOfferings(hostId);
  const counts = await pool.query<{ offering_type: string; c: number }>(
    `SELECT offering_type, COUNT(*)::int AS c
     FROM stays.listings WHERE host_id = $1 AND listing_status = 'published'
     GROUP BY offering_type ORDER BY offering_type`,
    [hostId],
  );
  console.log('[stays] curated catalog restored:', counts.rows);
}

async function main(): Promise<void> {
  const apply = process.argv.includes('--apply');
  const restore = process.argv.includes('--restore-catalog');

  await ensureDatabaseReady();

  const beforePublished = await countPublished();
  const matches = await findTestListings();

  console.log(`[stays] published listings before: ${beforePublished}`);
  console.log(`[stays] test listings identified: ${matches.length}`);
  if (matches.length) {
    console.log('[stays] ——— matches ———');
    for (const m of matches) {
      console.log(
        `  id=${m.id} [${m.offering_type}] status=${m.listing_status} reason=${m.reason}`,
      );
      console.log(`    title: ${m.title}`);
      console.log(`    photos: ${m.photos_preview.join(', ') || '(none)'}`);
    }
  } else {
    console.log('[stays] no test listings matched');
  }

  if (!apply) {
    console.log('[stays] dry run — pass --apply to soft-delete, --restore-catalog to reseed curated demo');
    return;
  }

  const deleted = await softDeleteTestListings(matches.map((m) => m.id));
  const afterPublished = await countPublished();
  console.log(`[stays] soft-deleted: ${deleted}`);
  console.log(`[stays] published listings after cleanup: ${afterPublished}`);

  if (restore) {
    const hostId = await resolveDemoHostId();
    if (!hostId) {
      console.error('[stays] demo host not found — cannot restore curated catalog');
      process.exitCode = 1;
      return;
    }
    await restoreCuratedCatalog(hostId);
    console.log(`[stays] published listings after restore: ${await countPublished()}`);
  }
}

main()
  .catch((err) => {
    console.error('[stays] cleanup failed:', err);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
