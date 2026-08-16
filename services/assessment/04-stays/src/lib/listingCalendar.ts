/**
 * listing_calendar_days — source of truth for per-day availability / price / selective IB.
 */
import type pg from 'pg';
import { pool } from '../db.js';
import { asDateStr } from './availabilityCalendar.js';

export type CalendarAvailability = 'available' | 'blocked_manual' | 'blocked_ical';

export type CalendarDayRow = {
  listing_id: number;
  day: string;
  availability: CalendarAvailability;
  price_override: number | null;
  instant_book_eligible: boolean;
};

type Queryable = pg.Pool | pg.PoolClient;

export async function loadCalendarDays(
  listingId: number,
  fromDay?: string,
  toDay?: string,
  client: Queryable = pool,
): Promise<CalendarDayRow[]> {
  const params: unknown[] = [listingId];
  let sql = `SELECT listing_id, day::text, availability, price_override, instant_book_eligible
             FROM stays.listing_calendar_days WHERE listing_id = $1`;
  if (fromDay) {
    params.push(fromDay);
    sql += ` AND day >= $${params.length}::date`;
  }
  if (toDay) {
    params.push(toDay);
    sql += ` AND day <= $${params.length}::date`;
  }
  sql += ' ORDER BY day';
  const rows = await client.query(sql, params);
  return rows.rows.map((r) => ({
    listing_id: Number(r.listing_id),
    day: asDateStr(r.day),
    availability: String(r.availability) as CalendarAvailability,
    price_override: r.price_override != null ? Number(r.price_override) : null,
    instant_book_eligible: Boolean(r.instant_book_eligible),
  }));
}

/** Blocked nights (manual ∪ iCal). */
export async function loadBlockedDates(
  listingId: number,
  client: Queryable = pool,
): Promise<string[]> {
  const rows = await client.query<{ day: string }>(
    `SELECT day::text AS day FROM stays.listing_calendar_days
     WHERE listing_id = $1 AND availability IN ('blocked_manual', 'blocked_ical')
     ORDER BY day`,
    [listingId],
  );
  return rows.rows.map((r) => asDateStr(r.day));
}

export async function loadPriceOverridesMap(
  listingId: number,
  client: Queryable = pool,
): Promise<Record<string, number>> {
  const rows = await client.query<{ day: string; price_override: number }>(
    `SELECT day::text AS day, price_override FROM stays.listing_calendar_days
     WHERE listing_id = $1 AND price_override IS NOT NULL AND price_override > 0`,
    [listingId],
  );
  const out: Record<string, number> = {};
  for (const r of rows.rows) out[asDateStr(r.day)] = Number(r.price_override);
  return out;
}

export async function loadInstantBookDates(
  listingId: number,
  client: Queryable = pool,
): Promise<string[]> {
  const rows = await client.query<{ day: string }>(
    `SELECT day::text AS day FROM stays.listing_calendar_days
     WHERE listing_id = $1 AND instant_book_eligible = true
     ORDER BY day`,
    [listingId],
  );
  return rows.rows.map((r) => asDateStr(r.day));
}

export async function upsertCalendarDay(
  listingId: number,
  day: string,
  patch: {
    availability?: CalendarAvailability;
    price_override?: number | null;
    instant_book_eligible?: boolean;
  },
  client: Queryable = pool,
): Promise<void> {
  const d = asDateStr(day);
  await client.query(
    `INSERT INTO stays.listing_calendar_days (
       listing_id, day, availability, price_override, instant_book_eligible
     ) VALUES ($1, $2::date, $3, $4, $5)
     ON CONFLICT (listing_id, day) DO UPDATE SET
       availability = COALESCE($3, stays.listing_calendar_days.availability),
       price_override = CASE WHEN $6 THEN $4 ELSE stays.listing_calendar_days.price_override END,
       instant_book_eligible = COALESCE($5, stays.listing_calendar_days.instant_book_eligible),
       updated_at = NOW()`,
    [
      listingId,
      d,
      patch.availability ?? 'available',
      patch.price_override ?? null,
      patch.instant_book_eligible ?? false,
      patch.price_override !== undefined,
    ],
  );
}

/** Replace host manual blocks for a listing (preserves iCal blocks + price/IB flags). */
export async function replaceManualBlockedDates(
  listingId: number,
  days: string[],
  client: Queryable = pool,
): Promise<void> {
  const unique = [...new Set(days.map(asDateStr))];
  await client.query(
    `DELETE FROM stays.listing_calendar_days
     WHERE listing_id = $1 AND availability = 'blocked_manual'
       AND (price_override IS NULL AND instant_book_eligible = false)`,
    [listingId],
  );
  // Clear manual flag on days that remain for other reasons
  await client.query(
    `UPDATE stays.listing_calendar_days
     SET availability = 'available', updated_at = NOW()
     WHERE listing_id = $1 AND availability = 'blocked_manual'`,
    [listingId],
  );
  for (const day of unique) {
    await client.query(
      `INSERT INTO stays.listing_calendar_days (listing_id, day, availability)
       VALUES ($1, $2::date, 'blocked_manual')
       ON CONFLICT (listing_id, day) DO UPDATE
         SET availability = 'blocked_manual', updated_at = NOW()`,
      [listingId, day],
    );
  }
}

/** Swap iCal-sourced blocks; leave manual blocks intact. */
export async function replaceIcalBlockedDates(
  listingId: number,
  nights: string[],
  client: Queryable = pool,
): Promise<void> {
  await client.query(
    `DELETE FROM stays.listing_calendar_days
     WHERE listing_id = $1 AND availability = 'blocked_ical'
       AND price_override IS NULL AND instant_book_eligible = false`,
    [listingId],
  );
  await client.query(
    `UPDATE stays.listing_calendar_days
     SET availability = CASE
           WHEN availability = 'blocked_ical' THEN 'available'
           ELSE availability
         END,
         updated_at = NOW()
     WHERE listing_id = $1 AND availability = 'blocked_ical'`,
    [listingId],
  );
  for (const night of [...new Set(nights.map(asDateStr))]) {
    await client.query(
      `INSERT INTO stays.listing_calendar_days (listing_id, day, availability)
       VALUES ($1, $2::date, 'blocked_ical')
       ON CONFLICT (listing_id, day) DO UPDATE SET
         availability = CASE
           WHEN stays.listing_calendar_days.availability = 'blocked_manual' THEN 'blocked_manual'
           ELSE 'blocked_ical'
         END,
         updated_at = NOW()`,
      [listingId, night],
    );
  }
}

export async function replacePriceOverrides(
  listingId: number,
  overrides: Record<string, number>,
  client: Queryable = pool,
): Promise<void> {
  await client.query(
    `UPDATE stays.listing_calendar_days
     SET price_override = NULL, updated_at = NOW()
     WHERE listing_id = $1 AND price_override IS NOT NULL`,
    [listingId],
  );
  for (const [day, price] of Object.entries(overrides)) {
    if (!(price > 0)) continue;
    await upsertCalendarDay(listingId, day, { price_override: Math.floor(price) }, client);
  }
  // Cleanup empty available rows
  await client.query(
    `DELETE FROM stays.listing_calendar_days
     WHERE listing_id = $1
       AND availability = 'available'
       AND price_override IS NULL
       AND instant_book_eligible = false`,
    [listingId],
  );
}

export async function replaceInstantBookDates(
  listingId: number,
  days: string[],
  client: Queryable = pool,
): Promise<void> {
  await client.query(
    `UPDATE stays.listing_calendar_days
     SET instant_book_eligible = false, updated_at = NOW()
     WHERE listing_id = $1 AND instant_book_eligible = true`,
    [listingId],
  );
  for (const day of [...new Set(days.map(asDateStr))]) {
    await upsertCalendarDay(listingId, day, { instant_book_eligible: true }, client);
  }
  await client.query(
    `DELETE FROM stays.listing_calendar_days
     WHERE listing_id = $1
       AND availability = 'available'
       AND price_override IS NULL
       AND instant_book_eligible = false`,
    [listingId],
  );
}

/** Compat shape formerly returned from listings JSON columns. */
export async function listingCalendarCompat(listingId: number, client: Queryable = pool) {
  const [blocked, ical, overrides, ibDates] = await Promise.all([
    client.query<{ day: string }>(
      `SELECT day::text AS day FROM stays.listing_calendar_days
       WHERE listing_id = $1 AND availability = 'blocked_manual'`,
      [listingId],
    ),
    client.query<{ day: string }>(
      `SELECT day::text AS day FROM stays.listing_calendar_days
       WHERE listing_id = $1 AND availability = 'blocked_ical'`,
      [listingId],
    ),
    loadPriceOverridesMap(listingId, client),
    loadInstantBookDates(listingId, client),
  ]);
  return {
    blocked_dates: blocked.rows.map((r) => asDateStr(r.day)).sort(),
    ical_blocked_dates: ical.rows.map((r) => asDateStr(r.day)).sort(),
    price_overrides: overrides,
    instant_book_dates: ibDates,
  };
}
