/** Normalize API availability payload into AvailabilityModel. */

import { normalizeIso } from '../../utils/dates';
import { mapServerBookingStatus, mergeSettings } from './occupancy';
import type { AvailabilityModel, CalendarBooking, CalendarHold, CalendarSettings } from './types';

export type AvailabilityApiPayload = {
  available_from?: string | null;
  blocked?: string[];
  all_confirmed_bookings?: Array<{ check_in: string; check_out: string }>;
  my_pending_requests?: Array<{ check_in: string; check_out: string; status?: string }>;
  host_pending_requests?: Array<{ check_in: string; check_out: string; status?: string }>;
  bookings?: Array<{ check_in: string; check_out: string; status: string }>;
  holds?: Array<{ check_in: string; check_out: string }>;
  /** Soft locks previously folded into reserved day map. */
  reserved_ranges?: Array<{ check_in: string; check_out: string }>;
  settings?: Partial<CalendarSettings> & {
    lock_pending_bookings?: boolean;
    minimum_stay?: number;
    maximum_stay?: number | null;
    advance_notice_days?: number;
    allow_same_day_booking?: boolean;
    booking_window_days?: number | null;
  };
  days?: Record<string, string>;
};

function toBooking(r: { check_in: string; check_out: string; status?: string }, fallback: CalendarBooking['status']): CalendarBooking {
  return {
    checkIn: normalizeIso(r.check_in),
    checkOut: normalizeIso(r.check_out),
    status: r.status ? mapServerBookingStatus(r.status) : fallback,
  };
}

function parseSettings(raw?: AvailabilityApiPayload['settings']): CalendarSettings {
  if (!raw) return mergeSettings();
  return mergeSettings({
    lockPendingBookings: raw.lockPendingBookings ?? raw.lock_pending_bookings ?? false,
    minimumStay: raw.minimumStay ?? raw.minimum_stay ?? 1,
    maximumStay: raw.maximumStay ?? raw.maximum_stay ?? null,
    advanceNoticeDays: raw.advanceNoticeDays ?? raw.advance_notice_days ?? 0,
    allowSameDayBooking: raw.allowSameDayBooking ?? raw.allow_same_day_booking ?? true,
    bookingWindowDays: raw.bookingWindowDays ?? raw.booking_window_days ?? null,
  });
}

export function availabilityModelFromApi(data: AvailabilityApiPayload): AvailabilityModel {
  const settings = parseSettings(data.settings);
  const bookings: CalendarBooking[] = [];

  if (Array.isArray(data.bookings) && data.bookings.length) {
    for (const b of data.bookings) {
      const status = mapServerBookingStatus(b.status);
      if (status === 'cancelled') continue;
      bookings.push(toBooking(b, status));
    }
  } else {
    for (const b of data.all_confirmed_bookings ?? []) {
      bookings.push(toBooking(b, 'confirmed'));
    }
    for (const b of data.host_pending_requests ?? []) {
      bookings.push(toBooking({ ...b, status: 'pending' }, 'pending'));
    }
  }

  const myPending = (data.my_pending_requests ?? []).map((b) => toBooking({ ...b, status: b.status ?? 'pending' }, 'pending'));

  // Include foreign pending from legacy day map only when locking is on
  // (new API puts them in `bookings`).

  const holds: CalendarHold[] = [
    ...(data.holds ?? []),
    ...(data.reserved_ranges ?? []),
  ].map((h) => ({
    checkIn: normalizeIso(h.check_in),
    checkOut: normalizeIso(h.check_out),
  }));

  // Legacy: reserved days without ranges — skip, server now sends reserved_ranges.

  return {
    bookings,
    holds,
    blockedDates: (data.blocked ?? []).map(normalizeIso),
    availableFrom: data.available_from ? normalizeIso(data.available_from) : null,
    settings,
    myPending,
  };
}

/** Empty model for search / free date pickers (no listing occupancy). */
export function emptyAvailabilityModel(partial?: Partial<CalendarSettings>): AvailabilityModel {
  return {
    bookings: [],
    holds: [],
    blockedDates: [],
    availableFrom: null,
    settings: mergeSettings(partial),
    myPending: [],
  };
}
