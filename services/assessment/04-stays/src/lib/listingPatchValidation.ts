/**
 * Validation for host listing PATCH/PUT — never mutates booking snapshot rows.
 */

import {
  DEFAULT_CHECK_IN_TIME,
  DEFAULT_CHECK_OUT_TIME,
  normalizeClockTime,
} from './staySchedule.js';

export type ListingPatchError = { code: string; message: string };

function clockToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

/**
 * Overnight hospitality window: guests leave by check_out_time (morning) and
 * arrive from check_in_time (afternoon), so checkout clock is earlier than check-in.
 * Day-use (check_in < check_out on the same clock day) is also accepted.
 */
export function validateCheckInOutTimes(
  checkInRaw: unknown,
  checkOutRaw: unknown,
): ListingPatchError | null {
  const checkIn = normalizeClockTime(checkInRaw, DEFAULT_CHECK_IN_TIME);
  const checkOut = normalizeClockTime(checkOutRaw, DEFAULT_CHECK_OUT_TIME);
  if (checkIn === checkOut) {
    return {
      code: 'INVALID_CHECK_TIMES',
      message: 'Check-in and check-out times must differ (need a turnaround window).',
    };
  }
  const inMin = clockToMinutes(checkIn);
  const outMin = clockToMinutes(checkOut);
  // Valid windows: overnight (out < in) or day-use (in < out). Equal already rejected.
  if (inMin === outMin) {
    return {
      code: 'INVALID_CHECK_TIMES',
      message: 'Check-in and check-out times must differ.',
    };
  }
  void inMin;
  void outMin;
  return null;
}

export function validateListingPatch(body: Record<string, unknown>): ListingPatchError | null {
  if ('max_guests' in body && body.max_guests != null) {
    const n = Number(body.max_guests);
    if (!Number.isFinite(n) || n < 1) {
      return { code: 'INVALID_MAX_GUESTS', message: 'max_guests must be greater than 0' };
    }
  }

  if ('price_per_night' in body && body.price_per_night != null) {
    const n = Number(body.price_per_night);
    if (!Number.isFinite(n) || n < 0) {
      return { code: 'INVALID_PRICE', message: 'price_per_night must be a non-negative number' };
    }
  }

  if ('title' in body && body.title != null) {
    const t = String(body.title).trim();
    if (!t) {
      return { code: 'INVALID_TITLE', message: 'title cannot be empty' };
    }
  }

  const touchingTimes = 'check_in_time' in body || 'check_out_time' in body;
  if (touchingTimes) {
    // When only one side is patched, pair with the other from body or defaults for validation.
    const cin = 'check_in_time' in body ? body.check_in_time : DEFAULT_CHECK_IN_TIME;
    const cout = 'check_out_time' in body ? body.check_out_time : DEFAULT_CHECK_OUT_TIME;
    const err = validateCheckInOutTimes(cin, cout);
    if (err) return err;
  }

  if ('photos' in body && body.photos != null) {
    if (!Array.isArray(body.photos)) {
      return { code: 'INVALID_PHOTOS', message: 'photos must be an array of URLs' };
    }
  }

  if ('amenities' in body && body.amenities != null) {
    if (!Array.isArray(body.amenities)) {
      return { code: 'INVALID_AMENITIES', message: 'amenities must be an array of strings' };
    }
  }

  if ('blocked_dates' in body && body.blocked_dates != null) {
    if (!Array.isArray(body.blocked_dates)) {
      return { code: 'INVALID_BLOCKED_DATES', message: 'blocked_dates must be an array of YYYY-MM-DD' };
    }
  }

  return null;
}
