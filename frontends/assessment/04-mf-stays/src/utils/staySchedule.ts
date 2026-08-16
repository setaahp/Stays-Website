/** Listing check-in / check-out clock helpers (mirrors server Asia/Tehran +03:30). */

export const DEFAULT_CHECK_IN_TIME = '15:00';
export const DEFAULT_CHECK_OUT_TIME = '11:00';

export function formatListingClock(
  value: string | null | undefined,
  fallback: string,
): string {
  if (!value) return fallback;
  const m = String(value).trim().match(/^(\d{1,2}):(\d{2})/);
  if (!m) return fallback;
  return `${m[1].padStart(2, '0')}:${m[2]}`;
}

function dateKey(value: string): string {
  return String(value).slice(0, 10);
}

/** Parse listing local wall time as Iran offset (+03:30). */
export function listingDateTimeMs(
  date: string,
  time: string | null | undefined,
  fallback: string,
): number {
  const d = dateKey(date);
  const t = formatListingClock(time, fallback);
  return new Date(`${d}T${t}:00+03:30`).getTime();
}

export function checkInDateTimeReached(
  checkIn: string,
  checkInTime?: string | null,
  checkInAtIso?: string | null,
  now = Date.now(),
): boolean {
  if (checkInAtIso) {
    const t = new Date(checkInAtIso).getTime();
    if (!Number.isNaN(t)) return now >= t;
  }
  return now >= listingDateTimeMs(checkIn, checkInTime, DEFAULT_CHECK_IN_TIME);
}

export function checkOutDateTimeReached(
  checkOut: string,
  checkOutTime?: string | null,
  checkOutAtIso?: string | null,
  now = Date.now(),
): boolean {
  if (checkOutAtIso) {
    const t = new Date(checkOutAtIso).getTime();
    if (!Number.isNaN(t)) return now >= t;
  }
  return now >= listingDateTimeMs(checkOut, checkOutTime, DEFAULT_CHECK_OUT_TIME);
}
