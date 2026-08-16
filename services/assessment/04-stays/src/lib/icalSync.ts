import { pool } from '../db.js';
import {
  eventsToBlockedNights,
  fetchExternalIcal,
  parseIcalEvents,
} from './ical.js';
import {
  listingCalendarCompat,
  replaceIcalBlockedDates,
} from './listingCalendar.js';

export type IcalSyncResult = {
  listingId: number;
  imported_nights: number;
  blocked_dates: string[];
  ical_blocked_dates: string[];
};

/**
 * Replace iCal-sourced blocks for one listing in listing_calendar_days.
 * Host-managed blocked_manual rows are preserved.
 */
export async function syncListingIcalImport(listingId: number): Promise<IcalSyncResult> {
  const row = await pool.query<{
    id: number;
    ical_import_url: string | null;
  }>(
    `SELECT id, ical_import_url FROM stays.listings WHERE id = $1`,
    [listingId],
  );
  const listing = row.rows[0];
  if (!listing?.ical_import_url) {
    throw new Error('No import URL configured');
  }

  const ics = await fetchExternalIcal(listing.ical_import_url);
  const nights = eventsToBlockedNights(parseIcalEvents(ics));

  await replaceIcalBlockedDates(listingId, nights);
  await pool.query(
    `UPDATE stays.listings SET ical_last_synced_at = NOW(), updated_at = NOW() WHERE id = $1`,
    [listingId],
  );

  const compat = await listingCalendarCompat(listingId);
  return {
    listingId,
    imported_nights: nights.length,
    blocked_dates: compat.blocked_dates,
    ical_blocked_dates: compat.ical_blocked_dates,
  };
}

/** Pull external iCal feeds into listing_calendar_days for all listings with an import URL. */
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
