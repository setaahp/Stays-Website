/** Shared check-in / check-out range selection (Airbnb-style). Selection is tempRange only — not persisted as bookings. */
import type { AvailabilitySnapshot } from './availability';
import { isDateAvailableForCheckout, isDateAvailableForSelection, stayRangeConflicts } from './availability';
import { compareIso, normalizeIso } from './dates';

export function selectDateRange(
  date: string,
  checkIn: string,
  checkOut: string,
  snapshot?: AvailabilitySnapshot | null,
): { checkIn: string; checkOut: string; completed: boolean; error?: string } {
  const picked = normalizeIso(date);
  const start = checkIn ? normalizeIso(checkIn) : '';
  const end = checkOut ? normalizeIso(checkOut) : '';

  if (!start || (start && end)) {
    if (snapshot && !isDateAvailableForSelection(picked, snapshot)) {
      return { checkIn: start, checkOut: end, completed: false, error: 'Those dates are not available' };
    }
    return { checkIn: picked, checkOut: '', completed: false };
  }
  if (compareIso(picked, start) <= 0) {
    if (snapshot && !isDateAvailableForSelection(picked, snapshot)) {
      return { checkIn: start, checkOut: end, completed: false, error: 'Those dates are not available' };
    }
    return { checkIn: picked, checkOut: '', completed: false };
  }

  if (snapshot && !isDateAvailableForCheckout(picked, start, snapshot)) {
    return { checkIn: start, checkOut: '', completed: false, error: 'Selected range conflicts with existing bookings' };
  }

  return { checkIn: start, checkOut: picked, completed: true };
}
