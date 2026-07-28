/** @deprecated Prefer `selectDateRange` from `../bookingCalendar`. */

import { selectDateRange as engineSelect, type AvailabilityModel } from '../bookingCalendar';
import { snapshotToModel, type AvailabilitySnapshot } from './availability';
import { normalizeIso } from './dates';

export function selectDateRange(
  date: string,
  checkIn: string,
  checkOut: string,
  snapshot?: AvailabilitySnapshot | AvailabilityModel | null,
): { checkIn: string; checkOut: string; completed: boolean; error?: string } {
  const model: AvailabilityModel =
    snapshot && 'bookings' in snapshot
      ? (snapshot as AvailabilityModel)
      : snapshot
        ? snapshotToModel(snapshot as AvailabilitySnapshot)
        : {
            bookings: [],
            holds: [],
            blockedDates: [],
            availableFrom: null,
            settings: {
              lockPendingBookings: false,
              minimumStay: 1,
              maximumStay: null,
              advanceNoticeDays: 0,
              allowSameDayBooking: true,
              bookingWindowDays: null,
            },
            myPending: [],
          };

  return engineSelect(
    normalizeIso(date),
    { checkIn: checkIn ? normalizeIso(checkIn) : '', checkOut: checkOut ? normalizeIso(checkOut) : '' },
    model,
  );
}
