import { pool } from '../db.js';
import {
  eventsToBlockedNights,
  fetchExternalIcal,
  parseIcalEvents,
} from './ical.js';

export type IcalSyncResult = {
  listingId: number;
  imported_nights: number;
  blocked_dates: string[];
  ical_blocked_dates: string[];
};

/**
 * Replace iCal-sourced blocks for one listing.
 * Host-managed `blocked_dates` are preserved; previous `ical_blocked_dates` are swapped out.
 */
export async function syncListingIcalImport(listingId: number): Promise<IcalSyncResult> {
  const row = await pool.query<{
    id: number;
    blocked_dates: string[];
    ical_blocked_dates: string[];
    ical_import_url: string | null;
  }>(
    `SELECT id, blocked_dates, ical_blocked_dates, ical_import_url
     FROM stays.listings WHERE id = $1`,
    [listingId],
  );
  const listing = row.rows[0];
  if (!listing?.ical_import_url) {
    throw new Error('No import URL configured');
  }

  const ics = await fetchExternalIcal(listing.ical_import_url);
  const nights = eventsToBlockedNights(parseIcalEvents(ics));
  const manual = Array.isArray(listing.blocked_dates)
    ? listing.blocked_dates.map(String)
    : [];
  // Keep host manual blocks only (do not re-merge old ical nights into manual)
  const prevIcal = new Set(
    Array.isArray(listing.ical_blocked_dates) ? listing.ical_blocked_dates.map(String) : [],
  );
  const cleanedManual = manual.filter((d) => !prevIcal.has(d));

  await pool.query(
    `UPDATE stays.listings
     SET blocked_dates = $2::jsonb,
         ical_blocked_dates = $3::jsonb,
         ical_last_synced_at = NOW(),
         updated_at = NOW()
     WHERE id = $1`,
    [listingId, JSON.stringify(cleanedManual), JSON.stringify(nights)],
  );

  return {
    listingId,
    imported_nights: nights.length,
    blocked_dates: cleanedManual,
    ical_blocked_dates: nights,
  };
}

/** Pull external iCal feeds into ical_blocked_dates for all listings with an import URL. */
export async function syncAllIcalImports(): Promise<{ synced: number; failed: number }> {
  const rows = await pool.query<{ id: number }>(
    `SELECT id
     FROM stays.listings
     WHERE ical_import_url IS NOT NULL AND ical_import_url <> ''
       AND COALESCE(listing_status, 'published') <> 'deleted'`,
  );

  let synced = 0;
  let failed = 0;
  for (const row of rows.rows) {
    try {
      await syncListingIcalImport(Number(row.id));
      synced++;
    } catch (err) {
      failed++;
      console.warn(`[ical] sync failed listing=${row.id}:`, err instanceof Error ? err.message : err);
    }
  }
  return { synced, failed };
}
