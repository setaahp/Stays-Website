/** Calendar occupancy — confirmed blocks everyone; pending only blocks/selects for owning guest. */

export const CONFIRMED_CALENDAR_STATUSES = ['confirmed', 'paid', 'in_stay'] as const;

export const PENDING_CALENDAR_STATUSES = ['pending', 'pending_approval'] as const;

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

/** Nights occupied: [check_in, check_out) — checkout day is free. */
export function eachNightInRange(checkIn: string, checkOut: string): string[] {
  const days: string[] = [];
  let cur = asDateStr(checkIn);
  const end = asDateStr(checkOut);
  const toParts = (iso: string) => iso.split('-').map(Number);
  const addDay = (iso: string) => {
    const [y, m, d] = toParts(iso);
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
  const toParts = (iso: string) => iso.split('-').map(Number);
  const addDay = (iso: string) => {
    const [y, m, d] = toParts(iso);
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

/** Returns error message or null if stay nights are allowed on listing calendar rules. */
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

export type CalendarDayStatus = 'available' | 'blocked' | 'pending' | 'confirmed' | 'reserved';

export function buildAvailabilityDays(input: {
  from: string;
  to: string;
  blockedDates: string[];
  availableFrom: string | null;
  confirmedRanges: DateRange[];
  pendingRanges: DateRange[];
  reservedRanges: DateRange[];
  /** Other guests' pending holds — shown as reserved for everyone else. */
  foreignOccupiedRanges?: DateRange[];
}): Record<string, CalendarDayStatus> {
  const days: Record<string, CalendarDayStatus> = {};

  for (const d of eachDayInclusive(input.from, input.to)) {
    if (input.blockedDates.includes(d) || (input.availableFrom && d < input.availableFrom)) {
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

  for (const r of input.pendingRanges) {
    for (const d of eachNightInRange(r.check_in, r.check_out)) {
      if (days[d] === 'available') days[d] = 'pending';
    }
  }

  for (const r of input.reservedRanges) {
    for (const d of eachNightInRange(r.check_in, r.check_out)) {
      if (days[d] === 'available') days[d] = 'reserved';
    }
  }

  for (const r of input.foreignOccupiedRanges ?? []) {
    for (const d of eachNightInRange(r.check_in, r.check_out)) {
      if (days[d] === 'available' || days[d] === 'pending') days[d] = 'reserved';
    }
  }

  return days;
}
