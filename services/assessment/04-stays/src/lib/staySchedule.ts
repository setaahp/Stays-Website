/**
 * Listing check-in / check-out clock times combined with booking dates.
 * Times are interpreted in Asia/Tehran (Iran listings default).
 */

export const DEFAULT_CHECK_IN_TIME = '15:00';
export const DEFAULT_CHECK_OUT_TIME = '11:00';
export const STAY_TZ = 'Asia/Tehran';

/** Normalize DB TIME / "HH:MM" / "HH:MM:SS" → "HH:MM". */
export function normalizeClockTime(
  value: unknown,
  fallback: string = DEFAULT_CHECK_IN_TIME,
): string {
  if (value == null || value === '') return fallback;
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    const hh = String(value.getUTCHours()).padStart(2, '0');
    const mm = String(value.getUTCMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
  }
  const s = String(value).trim();
  const m = s.match(/^(\d{1,2}):(\d{2})(?::\d{2})?/);
  if (!m) return fallback;
  const hh = Math.min(23, Math.max(0, Number(m[1])));
  const mm = Math.min(59, Math.max(0, Number(m[2])));
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

/** Accept wizard/API payloads; returns "HH:MM:SS" for Postgres TIME or null if invalid empty. */
export function parseClockTimeInput(
  value: unknown,
  fallback?: string,
): string | null {
  if (value === undefined) return null;
  if (value === null || value === '') {
    return fallback != null ? `${normalizeClockTime(fallback)}:00` : null;
  }
  const t = normalizeClockTime(value, fallback ?? DEFAULT_CHECK_IN_TIME);
  return `${t}:00`;
}

function dateKey(value: string | Date): string {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  const s = String(value);
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const parsed = new Date(s);
  if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10);
  return s.slice(0, 10);
}

/**
 * Instant when stay check-in / check-out opens (Tehran wall clock).
 * Uses fixed +03:30 offset (Iran currently has no DST).
 */
export function listingDateTime(
  date: string | Date,
  time: unknown,
  fallback: string,
): Date {
  const d = dateKey(date);
  const t = normalizeClockTime(time, fallback);
  return new Date(`${d}T${t}:00+03:30`);
}

export function checkInDateTimeReached(
  checkIn: string | Date,
  checkInTime: unknown,
  now = new Date(),
): boolean {
  return now.getTime() >= listingDateTime(checkIn, checkInTime, DEFAULT_CHECK_IN_TIME).getTime();
}

export function checkOutDateTimeReached(
  checkOut: string | Date,
  checkOutTime: unknown,
  now = new Date(),
): boolean {
  return now.getTime() >= listingDateTime(checkOut, checkOutTime, DEFAULT_CHECK_OUT_TIME).getTime();
}

/** SQL fragment: (booking_date + listing_time) as timestamptz in Asia/Tehran. */
export function sqlListingDateTime(
  dateCol: string,
  timeCol: string,
  fallbackTime: string,
): string {
  return `((${dateCol} + COALESCE(${timeCol}, TIME '${fallbackTime}')) AT TIME ZONE '${STAY_TZ}')`;
}
