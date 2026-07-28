/**
 * @deprecated Import from `../bookingCalendar` instead.
 * Thin adapters kept for older call sites during migration.
 */

import {
  availabilityModelFromApi,
  buildNightIndex,
  canSelectDate as engineCanSelect,
  getDayStatus,
  isAvailable,
  isBookedNight,
  isCheckoutAllowed,
  isPendingNight,
  isRangeValid,
  type AvailabilityModel,
} from '../bookingCalendar';
import { normalizeIso } from './dates';

export type DateRange = { check_in: string; check_out: string };

export type AvailabilitySnapshot = {
  days: Record<string, 'available' | 'blocked' | 'pending' | 'confirmed' | 'reserved'>;
  all_confirmed_bookings: DateRange[];
  my_pending_requests: Array<DateRange & { status?: string }>;
  model?: AvailabilityModel;
};

export function asDateStr(value: string): string {
  return normalizeIso(value);
}

export { normalizeIso } from './dates';
export { eachNightIso as eachNightInRange } from './dates';

export function calendarDaysFromServer(data: {
  days: AvailabilitySnapshot['days'];
}): AvailabilitySnapshot['days'] {
  return { ...data.days };
}

export function snapshotToModel(snapshot: AvailabilitySnapshot): AvailabilityModel {
  if (snapshot.model) return snapshot.model;
  return availabilityModelFromApi({
    all_confirmed_bookings: snapshot.all_confirmed_bookings,
    my_pending_requests: snapshot.my_pending_requests,
    blocked: Object.entries(snapshot.days)
      .filter(([, s]) => s === 'blocked')
      .map(([d]) => d),
  });
}

export function isDateAvailableForSelection(date: string, snapshot: AvailabilitySnapshot): boolean {
  const model = snapshotToModel(snapshot);
  return engineCanSelect(date, { checkIn: '', checkOut: '' }, model);
}

export function isDateAvailableForCheckout(
  date: string,
  checkIn: string,
  snapshot: AvailabilitySnapshot,
): boolean {
  const model = snapshotToModel(snapshot);
  return engineCanSelect(date, { checkIn, checkOut: '' }, model);
}

export function stayRangeConflicts(
  checkIn: string,
  checkOut: string,
  snapshot: AvailabilitySnapshot,
): boolean {
  const model = snapshotToModel(snapshot);
  const index = buildNightIndex(model);
  return !isRangeValid(checkIn, checkOut, index, model.settings, model.availableFrom);
}

export {
  isBookedNight,
  isPendingNight,
  isAvailable,
  isCheckoutAllowed,
  isRangeValid,
  getDayStatus,
  buildNightIndex,
};
