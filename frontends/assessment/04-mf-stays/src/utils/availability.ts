/** Client-side calendar availability — selection (tempRange) is separate from server booking data. */

import { compareIso, eachNightIso, normalizeIso } from './dates';

export type DateRange = { check_in: string; check_out: string };

export type AvailabilitySnapshot = {
  days: Record<string, 'available' | 'blocked' | 'pending' | 'confirmed' | 'reserved'>;
  all_confirmed_bookings: DateRange[];
  my_pending_requests: Array<DateRange & { status?: string }>;
};

export function asDateStr(value: string): string {
  return normalizeIso(value);
}

export { normalizeIso } from './dates';
export { eachNightIso as eachNightInRange } from './dates';
export function rangesOverlap(a: DateRange, b: DateRange): boolean {
  return compareIso(a.check_in, b.check_out) < 0 && compareIso(a.check_out, b.check_in) > 0;
}

export function dateInOccupiedRange(date: string, range: DateRange): boolean {
  const d = normalizeIso(date);
  return compareIso(d, normalizeIso(range.check_in)) >= 0 && compareIso(d, normalizeIso(range.check_out)) < 0;
}

/** Rule 1 — confirmed bookings block everyone. */
export function isDateDisabledByConfirmed(date: string, confirmed: DateRange[]): boolean {
  return confirmed.some((r) => dateInOccupiedRange(date, r));
}

/** Soft locks / holds from other guests and foreign pending requests. */
export function isDateDisabledByReserved(
  date: string,
  dayStatus: string | undefined,
): boolean {
  return dayStatus === 'reserved' || dayStatus === 'blocked' || dayStatus === 'pending';
}

export function isDateAvailableForCheckout(
  date: string,
  checkIn: string,
  snapshot: AvailabilitySnapshot,
): boolean {
  const picked = normalizeIso(date);
  const start = normalizeIso(checkIn);
  if (!start || compareIso(picked, start) <= 0) return false;
  if (snapshot.days[picked] === 'blocked') return false;
  return !stayRangeConflicts(start, picked, snapshot);
}

export function isDateAvailableForSelection(
  date: string,
  snapshot: AvailabilitySnapshot,
): boolean {
  const d = normalizeIso(date);
  const day = snapshot.days[d] ?? snapshot.days[date];
  if (isDateDisabledByConfirmed(d, snapshot.all_confirmed_bookings)) return false;
  if (day === 'pending') {
    const isOwnPending = snapshot.my_pending_requests.some((r) => dateInOccupiedRange(d, r));
    if (!isOwnPending) return false;
  }
  if (isDateDisabledByReserved(d, day === 'pending' ? undefined : day)) return false;
  return true;
}
export function stayRangeConflicts(
  checkIn: string,
  checkOut: string,
  snapshot: AvailabilitySnapshot,
): boolean {
  const start = normalizeIso(checkIn);
  const end = normalizeIso(checkOut);
  if (!start || !end || compareIso(end, start) <= 0) return true;
  const stay: DateRange = { check_in: start, check_out: end };
  if (snapshot.all_confirmed_bookings.some((r) => rangesOverlap(stay, r))) return true;
  for (const d of eachNightIso(start, end)) {
    const dayStatus = snapshot.days[d];
    if (dayStatus === 'reserved' || dayStatus === 'blocked') return true;
    if (dayStatus === 'pending') {
      const own = snapshot.my_pending_requests.some((r) => dateInOccupiedRange(d, r));
      if (!own) return true;
    }
  }
  return false;
}

/** Display map from server only — never merge tempRange selection into this. */
export function calendarDaysFromServer(data: {
  days: AvailabilitySnapshot['days'];
}): AvailabilitySnapshot['days'] {
  return { ...data.days };
}
