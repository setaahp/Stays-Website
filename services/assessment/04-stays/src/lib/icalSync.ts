import { pool } from '../db.js';
import {
  eventsToBlockedNights,
  fetchExternalIcal,
  parseIcalEvents,
} from './ical.js';

/** Pull external iCal feeds into blocked_dates for all listings with an import URL. */
export async function syncAllIcalImports(): Promise<{ synced: number; failed: number }> {
  const rows = await pool.query<{ id: number; blocked_dates: string[]; ical_import_url: string }>(
    `SELECT id, blocked_dates, ical_import_url
     FROM stays.listings
     WHERE ical_import_url IS NOT NULL AND ical_import_url <> ''
       AND COALESCE(listing_status, 'published') <> 'deleted'`,
  );

  let synced = 0;
  let failed = 0;
  for (const row of rows.rows) {
    try {
      const ics = await fetchExternalIcal(row.ical_import_url);
      const nights = eventsToBlockedNights(parseIcalEvents(ics));
      const existing = Array.isArray(row.blocked_dates) ? row.blocked_dates : [];
      const merged = [...new Set([...existing, ...nights])].sort();
      await pool.query(
        `UPDATE stays.listings
         SET blocked_dates = $2::jsonb, ical_last_synced_at = NOW(), updated_at = NOW()
         WHERE id = $1`,
        [row.id, JSON.stringify(merged)],
      );
      synced++;
    } catch (err) {
      failed++;
      console.warn(`[ical] sync failed listing=${row.id}:`, err instanceof Error ? err.message : err);
    }
  }
  return { synced, failed };
}
