/**
 * Night occupancy engine.
 * A booking occupies nights in [checkIn, checkOut) — checkout day is never occupied.
 */

import { addDaysIso, compareIso, eachNightIso, normalizeIso, todayLocalIso } from '../../utils/dates';
import type {
  AvailabilityModel,
  CalendarBooking,
  CalendarHold,
  CalendarSettings,
  DayStatus,
  NightOccupancy,
} from './types';
import { DEFAULT_CALENDAR_SETTINGS } from './types';

export function occupiedNights(checkIn: string, checkOut: string): string[] {
  return eachNightIso(checkIn, checkOut);
}

export function isNightInBooking(night: string, booking: { checkIn: string; checkOut: string }): boolean {
  const d = normalizeIso(night);
  return compareIso(d, normalizeIso(booking.checkIn)) >= 0 && compareIso(d, normalizeIso(booking.checkOut)) < 0;
}

/** Map server booking status → engine status (calendar depends only on FSM state). */
export function mapServerBookingStatus(status: string): CalendarBooking['status'] {
  const s = status.toLowerCase();
  if (
    s === 'confirmed' ||
    s === 'paid' ||
    s === 'in_stay' ||
    s === 'checked_in' ||
    s === 'checked_out'
  ) {
    return 'confirmed';
  }
  if (s === 'waiting_for_payment') return 'waiting_payment';
  if (
    s === 'pending' ||
    s === 'pending_approval' ||
    s === 'waiting_for_host_approval' ||
    s === 'request_submitted'
  ) {
    return 'pending';
  }
  return 'cancelled';
}

/**
 * Build night → occupancy index.
 * Priority: blocked listing > confirmed > pending (if locking) > soft hold.
 * Cancelled bookings never enter the index.
 */
export function buildNightIndex(model: AvailabilityModel): Map<string, NightOccupancy> {
  const index = new Map<string, NightOccupancy>();

  for (const d of model.blockedDates) {
    index.set(normalizeIso(d), 'blocked');
  }

  // Confirmed (red) → waiting payment (orange) → pending (yellow).
  for (const b of model.bookings) {
    if (b.status !== 'confirmed') continue;
    for (const night of occupiedNights(b.checkIn, b.checkOut)) {
      const prev = index.get(night);
      if (prev === 'blocked') continue;
      index.set(night, 'confirmed');
    }
  }

  for (const b of model.bookings) {
    if (b.status !== 'waiting_payment') continue;
    for (const night of occupiedNights(b.checkIn, b.checkOut)) {
      const prev = index.get(night);
      if (prev === 'blocked' || prev === 'confirmed') continue;
      index.set(night, 'waiting_payment');
    }
  }

  for (const b of [...model.bookings, ...model.myPending]) {
    if (b.status !== 'pending') continue;
    for (const night of occupiedNights(b.checkIn, b.checkOut)) {
      const prev = index.get(night);
      if (prev === 'blocked' || prev === 'confirmed' || prev === 'waiting_payment') continue;
      index.set(night, 'pending');
    }
  }

  for (const hold of model.holds) {
    for (const night of occupiedNights(hold.checkIn, hold.checkOut)) {
      if (!index.has(night)) index.set(night, 'hold');
    }
  }

  return index;
}

export function getNightStatus(night: string, index: Map<string, NightOccupancy>): NightOccupancy | null {
  return index.get(normalizeIso(night)) ?? null;
}

export function isBookedNight(night: string, index: Map<string, NightOccupancy>): boolean {
  return getNightStatus(night, index) === 'confirmed';
}

export function isPendingNight(night: string, index: Map<string, NightOccupancy>): boolean {
  return getNightStatus(night, index) === 'pending';
}

export function isHoldNight(night: string, index: Map<string, NightOccupancy>): boolean {
  return getNightStatus(night, index) === 'hold';
}

function earliestBookableDay(settings: CalendarSettings, today = todayLocalIso()): string {
  let day = today;
  if (!settings.allowSameDayBooking) day = addDaysIso(day, 1);
  if (settings.advanceNoticeDays > 0) day = addDaysIso(today, settings.advanceNoticeDays);
  return day;
}

function latestBookableDay(settings: CalendarSettings, today = todayLocalIso()): string | null {
  if (settings.bookingWindowDays == null) return null;
  return addDaysIso(today, settings.bookingWindowDays);
}

export type StayRuleFailure =
  | { code: 'MIN_STAY'; message: string; count?: number }
  | { code: 'MAX_STAY'; message: string; count?: number }
  | { code: 'ADVANCE_NOTICE'; message: string }
  | { code: 'SAME_DAY_FORBIDDEN'; message: string }
  | { code: 'OUTSIDE_BOOKING_WINDOW'; message: string }
  | { code: 'INVALID_DATES'; message: string }
  | { code: 'DATE_CONFLICT'; message: string };

/** Clear reason when check-in is blocked by stay rules (not inventory). */
export function explainCheckInRuleFailure(
  iso: string,
  settings: CalendarSettings,
  today = todayLocalIso(),
): StayRuleFailure | null {
  const day = normalizeIso(iso);
  if (compareIso(day, today) < 0) {
    return { code: 'INVALID_DATES', message: 'نمی‌توان برای گذشته رزرو کرد' };
  }
  if (!settings.allowSameDayBooking && day === today) {
    return { code: 'SAME_DAY_FORBIDDEN', message: 'رزرو همان‌روز برای این آگهی مجاز نیست' };
  }
  const earliest = earliestBookableDay(settings, today);
  if (compareIso(day, earliest) < 0) {
    return {
      code: 'ADVANCE_NOTICE',
      message:
        settings.advanceNoticeDays > 0
          ? `ورود باید حداقل ${settings.advanceNoticeDays} روز جلوتر باشد`
          : 'این تاریخ برای ورود خیلی زود است',
    };
  }
  const latest = latestBookableDay(settings, today);
  if (latest && compareIso(day, latest) > 0) {
    return {
      code: 'OUTSIDE_BOOKING_WINDOW',
      message: `فقط تا ${settings.bookingWindowDays} روز آینده می‌توان رزرو کرد`,
    };
  }
  return null;
}

/** Clear reason when a check-in→check-out range fails stay rules or conflicts. */
export function explainRangeFailure(
  checkIn: string,
  checkOut: string,
  index: Map<string, NightOccupancy>,
  settings: CalendarSettings = DEFAULT_CALENDAR_SETTINGS,
  availableFrom: string | null = null,
): StayRuleFailure | null {
  const start = normalizeIso(checkIn);
  const end = normalizeIso(checkOut);
  if (!start || !end || compareIso(end, start) <= 0) {
    return { code: 'INVALID_DATES', message: 'تاریخ خروج باید بعد از ورود باشد' };
  }

  const nights = occupiedNights(start, end);
  if (nights.length < settings.minimumStay) {
    return {
      code: 'MIN_STAY',
      message: `${settings.minimumStay} night minimum`,
      count: settings.minimumStay,
    };
  }
  if (settings.maximumStay != null && nights.length > settings.maximumStay) {
    return {
      code: 'MAX_STAY',
      message: `${settings.maximumStay} night maximum`,
      count: settings.maximumStay,
    };
  }

  const checkInRule = explainCheckInRuleFailure(start, settings);
  if (checkInRule) return checkInRule;

  if (availableFrom && compareIso(end, normalizeIso(availableFrom)) < 0) {
    return { code: 'DATE_CONFLICT', message: 'این بازه هنوز برای رزرو باز نشده است' };
  }
  if (compareIso(end, todayLocalIso()) < 0) {
    return { code: 'INVALID_DATES', message: 'تاریخ خروج نمی‌تواند در گذشته باشد' };
  }

  for (const night of nights) {
    if (nightBlocksSelection(getNightStatus(night, index), settings)) {
      return { code: 'DATE_CONFLICT', message: 'بازه انتخابی با شب‌های رزروشده تداخل دارد' };
    }
    if (availableFrom && compareIso(night, normalizeIso(availableFrom)) < 0) {
      return { code: 'DATE_CONFLICT', message: 'این بازه هنوز برای رزرو باز نشده است' };
    }
  }

  return null;
}

/**
 * Day-level status for rendering (not selection).
 * Checkout day of a booking is available unless another booking occupies that night.
 */
export function getDayStatus(
  iso: string,
  index: Map<string, NightOccupancy>,
  settings: CalendarSettings = DEFAULT_CALENDAR_SETTINGS,
  availableFrom: string | null = null,
  today = todayLocalIso(),
): DayStatus {
  const day = normalizeIso(iso);
  if (compareIso(day, today) < 0) return 'past';

  if (availableFrom && compareIso(day, normalizeIso(availableFrom)) < 0) return 'blocked';

  const earliest = earliestBookableDay(settings, today);
  if (compareIso(day, earliest) < 0) return 'disabled';

  const latest = latestBookableDay(settings, today);
  if (latest && compareIso(day, latest) > 0) return 'disabled';

  const occ = getNightStatus(day, index);
  if (occ === 'blocked') return 'blocked';
  if (occ === 'confirmed') return 'confirmed';
  if (occ === 'waiting_payment') return 'waiting_payment';
  if (occ === 'pending') return 'pending';
  if (occ === 'hold') return 'hold';

  if (day === today) return 'today';
  return 'available';
}

function nightBlocksSelection(
  occ: NightOccupancy | null,
  settings: CalendarSettings,
): boolean {
  if (!occ) return false;
  if (occ === 'confirmed' || occ === 'waiting_payment' || occ === 'blocked' || occ === 'hold') {
    return true;
  }
  if (occ === 'pending') return settings.lockPendingBookings;
  return false;
}

export function isAvailable(
  iso: string,
  index: Map<string, NightOccupancy>,
  settings: CalendarSettings = DEFAULT_CALENDAR_SETTINGS,
  availableFrom: string | null = null,
): boolean {
  const day = normalizeIso(iso);
  const status = getDayStatus(iso, index, settings, availableFrom);
  if (status === 'past' || status === 'disabled' || status === 'blocked') return false;
  if (nightBlocksSelection(getNightStatus(day, index), settings)) return false;
  // Pending may paint yellow but stay selectable when lock is off
  return status === 'available' || status === 'today' || status === 'pending';
}

/** Whether this day can be chosen as check-in. */
export function isCheckInAllowed(
  iso: string,
  index: Map<string, NightOccupancy>,
  settings: CalendarSettings,
  availableFrom: string | null,
): boolean {
  return isAvailable(iso, index, settings, availableFrom);
}

/**
 * Checkout day must be after check-in and every occupied night in the stay
 * must be free. The checkout day itself may be another booking's check-in
 * (it is not an occupied night of this stay).
 */
export function isCheckoutAllowed(
  checkIn: string,
  checkOut: string,
  index: Map<string, NightOccupancy>,
  settings: CalendarSettings,
  availableFrom: string | null,
): boolean {
  return isRangeValid(checkIn, checkOut, index, settings, availableFrom);
}

export function isRangeValid(
  checkIn: string,
  checkOut: string,
  index: Map<string, NightOccupancy>,
  settings: CalendarSettings = DEFAULT_CALENDAR_SETTINGS,
  availableFrom: string | null = null,
): boolean {
  const start = normalizeIso(checkIn);
  const end = normalizeIso(checkOut);
  if (!start || !end || compareIso(end, start) <= 0) return false;

  const nights = occupiedNights(start, end);
  if (nights.length < settings.minimumStay) return false;
  if (settings.maximumStay != null && nights.length > settings.maximumStay) return false;

  if (!isCheckInAllowed(start, index, settings, availableFrom)) return false;

  // Checkout day may be past booking window edge as long as nights are ok,
  // but must not be before earliest bookable and not a host-blocked calendar day.
  if (availableFrom && compareIso(end, normalizeIso(availableFrom)) < 0) return false;
  if (compareIso(end, todayLocalIso()) < 0) return false;

  for (const night of nights) {
    if (nightBlocksSelection(getNightStatus(night, index), settings)) return false;
    if (availableFrom && compareIso(night, normalizeIso(availableFrom)) < 0) return false;
  }

  return true;
}

export function mergeSettings(partial?: Partial<CalendarSettings> | null): CalendarSettings {
  return { ...DEFAULT_CALENDAR_SETTINGS, ...partial };
}

export function bookingsFromHolds(holds: CalendarHold[]): CalendarHold[] {
  return holds.map((h) => ({
    checkIn: normalizeIso(h.checkIn),
    checkOut: normalizeIso(h.checkOut),
  }));
}
