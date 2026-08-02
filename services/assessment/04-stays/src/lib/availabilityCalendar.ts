/**
 * Calendar occupancy engine (server).
 * Occupied nights are always [check_in, check_out) — checkout day is never blocked by that booking.
 */

/** Confirmed / paid inventory — calendar red (checkout day never occupied). */
export const CONFIRMED_CALENDAR_STATUSES = [
  'confirmed',
  'checked_in',
  'checked_out',
  'paid',
  'in_stay',
] as const;

/** Pending host approval — calendar yellow (lock only if platform setting). */
export const PENDING_CALENDAR_STATUSES = [
  'waiting_for_host_approval',
  'request_submitted',
  'pending',
  'pending_approval',
] as const;

/** Waiting for guest payment after host approval — calendar orange; always locks. */
export const WAITING_PAYMENT_CALENDAR_STATUSES = ['waiting_for_payment'] as const;

export type DateRange = { check_in: string; check_out: string };

function toIsoDate(y: number, m: number, d: number): string {
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function asDateStr(value: unknown): string {
  if (value instanceof Date) {
    return toIsoDate(value.getFullYear(), value.getMonth() + 1, value.getDate());
  }
  return String(value).slice(0, 10);
}

/** Manual host blocks ∪ last iCal import blocks. */
export function mergeListingBlockedDates(listing: {
  blocked_dates?: unknown;
  ical_blocked_dates?: unknown;
}): string[] {
  const manual = Array.isArray(listing.blocked_dates)
    ? listing.blocked_dates.map((d) => asDateStr(d))
    : [];
  const ical = Array.isArray(listing.ical_blocked_dates)
    ? listing.ical_blocked_dates.map((d) => asDateStr(d))
    : [];
  return [...new Set([...manual, ...ical])].sort();
}

/** Buffer nights after checkout before the next stay can begin. */
export function preparationBufferRanges(
  bookings: DateRange[],
  preparationDays: number,
): DateRange[] {
  if (!preparationDays || preparationDays <= 0) return [];
  return bookings.map((b) => {
    const start = asDateStr(b.check_out);
    let cur = start;
    for (let i = 0; i < preparationDays; i++) {
      const [y, m, d] = cur.split('-').map(Number);
      const dt = new Date(y!, m! - 1, d! + 1);
      cur = toIsoDate(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
    }
    return { check_in: start, check_out: cur };
  });
}

/** Nights occupied: [check_in, check_out) — checkout day is free. */
export function eachNightInRange(checkIn: string, checkOut: string): string[] {
  const days: string[] = [];
  let cur = asDateStr(checkIn);
  const end = asDateStr(checkOut);
  const addDay = (iso: string) => {
    const [y, m, d] = iso.split('-').map(Number);
    const dt = new Date(y, m - 1, d + 1);
    return toIsoDate(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
  };
  while (cur < end) {
    days.push(cur);
    cur = addDay(cur);
  }
  return days;
}

export function eachDayInclusive(start: string, end: string): string[] {
  const days: string[] = [];
  let cur = asDateStr(start);
  const last = asDateStr(end);
  const addDay = (iso: string) => {
    const [y, m, d] = iso.split('-').map(Number);
    const dt = new Date(y, m - 1, d + 1);
    return toIsoDate(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
  };
  while (cur <= last) {
    days.push(cur);
    cur = addDay(cur);
  }
  return days;
}

export function rangesOverlap(a: DateRange, b: DateRange): boolean {
  const aIn = asDateStr(a.check_in);
  const aOut = asDateStr(a.check_out);
  const bIn = asDateStr(b.check_in);
  const bOut = asDateStr(b.check_out);
  return aIn < bOut && aOut > bIn;
}

export function dateInOccupiedRange(date: string, range: DateRange): boolean {
  const d = asDateStr(date);
  return d >= asDateStr(range.check_in) && d < asDateStr(range.check_out);
}

export function isDateBlockedByConfirmed(date: string, confirmed: DateRange[]): boolean {
  return confirmed.some((r) => dateInOccupiedRange(date, r));
}

export function isDateInMyPending(date: string, pending: DateRange[]): boolean {
  return pending.some((r) => dateInOccupiedRange(date, r));
}

export function stayRangeConflicts(
  checkIn: string,
  checkOut: string,
  confirmed: DateRange[],
  extraBlocked?: DateRange[],
): boolean {
  const stay: DateRange = { check_in: checkIn, check_out: checkOut };
  const blockers = [...confirmed, ...(extraBlocked ?? [])];
  return blockers.some((r) => rangesOverlap(stay, r));
}

export function isListingNightBlocked(
  date: string,
  blockedDates: string[],
  availableFrom: string | null,
): boolean {
  const d = asDateStr(date);
  if (blockedDates.map(asDateStr).includes(d)) return true;
  if (availableFrom && d < asDateStr(availableFrom)) return true;
  return false;
}

export function validateListingStayDates(
  checkIn: string,
  checkOut: string,
  blockedDates: string[],
  availableFrom: string | null,
): string | null {
  for (const night of eachNightInRange(checkIn, checkOut)) {
    if (isListingNightBlocked(night, blockedDates, availableFrom)) {
      return 'Selected dates include blocked or unavailable nights';
    }
  }
  return null;
}

/** Day map statuses. `reserved` = soft hold. Pending is never rendered as confirmed. */
export type CalendarDayStatus =
  | 'available'
  | 'blocked'
  | 'pending'
  | 'waiting_payment'
  | 'confirmed'
  | 'reserved';

export function buildAvailabilityDays(input: {
  from: string;
  to: string;
  blockedDates: string[];
  availableFrom: string | null;
  confirmedRanges: DateRange[];
  /** Pending ranges shown yellow (and blocking when lockPending). */
  pendingRanges: DateRange[];
  /** Waiting for payment — orange; always blocks. */
  waitingPaymentRanges?: DateRange[];
  reservedRanges: DateRange[];
  lockPendingBookings?: boolean;
}): Record<string, CalendarDayStatus> {
  const days: Record<string, CalendarDayStatus> = {};
  const blockedSet = new Set(input.blockedDates.map(asDateStr));

  for (const d of eachDayInclusive(input.from, input.to)) {
    if (blockedSet.has(d) || (input.availableFrom && d < asDateStr(input.availableFrom))) {
      days[d] = 'blocked';
    } else {
      days[d] = 'available';
    }
  }

  for (const r of input.confirmedRanges) {
    for (const d of eachNightInRange(r.check_in, r.check_out)) {
      if (days[d] !== undefined) days[d] = 'confirmed';
    }
  }

  for (const r of input.waitingPaymentRanges ?? []) {
    for (const d of eachNightInRange(r.check_in, r.check_out)) {
      if (days[d] === 'available' || days[d] === 'reserved' || days[d] === 'pending') {
        days[d] = 'waiting_payment';
      }
    }
  }

  for (const r of input.pendingRanges) {
    for (const d of eachNightInRange(r.check_in, r.check_out)) {
      if (days[d] === 'available' || days[d] === 'reserved') days[d] = 'pending';
    }
  }

  for (const r of input.reservedRanges) {
    for (const d of eachNightInRange(r.check_in, r.check_out)) {
      if (days[d] === 'available') days[d] = 'reserved';
    }
  }

  return days;
}
