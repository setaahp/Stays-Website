import { addDaysIso, compareIso, todayLocalIso } from './dates';
import {
  formatJalaliShort,
  isoToJalali,
  JALALI_MONTH_NAMES,
  jalaliMonthLength,
  jalaliToIso,
  nextJalaliMonth,
} from './jalaali';

export type FlexTrip = 'weekend' | 'week' | 'month' | null;
export type DatePanelTab = 'dates' | 'months' | 'flexible';

export type DateRange = { checkIn: string; checkOut: string };

/** Next Thu–Sat stay (common short break in Iran). */
export function nextWeekendRange(from = todayLocalIso()): DateRange {
  const base = new Date(parseParts(from).y, parseParts(from).m - 1, parseParts(from).d);
  const jsDay = base.getDay();
  const daysUntilThu = (4 - jsDay + 7) % 7 || 7;
  const checkIn = addDaysIso(from, daysUntilThu);
  return { checkIn, checkOut: addDaysIso(checkIn, 2) };
}

export function nextWeekRange(from = todayLocalIso()): DateRange {
  const checkIn = addDaysIso(from, 7);
  return { checkIn, checkOut: addDaysIso(checkIn, 7) };
}

export function nextMonthRange(from = todayLocalIso()): DateRange {
  const checkIn = addDaysIso(from, 14);
  return { checkIn, checkOut: addDaysIso(checkIn, 28) };
}

function parseParts(iso: string) {
  const [y, m, d] = iso.split('-').map(Number);
  return { y, m, d };
}

/** Pick a full Jalali month starting on the 1st (at least 7 days out). */
export function monthStayRange(jy: number, jm: number): DateRange {
  const today = todayLocalIso();
  let year = jy;
  let month = jm;
  let checkIn = jalaliToIso(year, month, 1);
  if (compareIso(checkIn, today) < 0) {
    const n = nextJalaliMonth(year, month);
    year = n.year;
    month = n.month;
    checkIn = jalaliToIso(year, month, 1);
  }
  const len = jalaliMonthLength(year, month);
  return { checkIn, checkOut: addDaysIso(jalaliToIso(year, month, len), 1) };
}

/** Compact summary segment e.g. «۱۲ تیر–۱۹ تیر» */
export function formatSummaryDates(checkIn: string, checkOut: string, locale: 'fa' | 'en'): string {
  if (!checkIn && !checkOut) return '';
  if (checkIn && checkOut) {
    if (locale === 'en') return `${formatEnShort(checkIn)}–${formatEnShort(checkOut)}`;
    return `${formatJalaliShort(checkIn)}–${formatJalaliShort(checkOut)}`;
  }
  return checkIn ? formatJalaliShort(checkIn) : formatJalaliShort(checkOut);
}

function formatEnShort(iso: string): string {
  const { y, m, d } = parseParts(iso);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function upcomingJalaliMonths(count = 12, from = todayLocalIso()) {
  const start = isoToJalali(from);
  const items: Array<{ year: number; month: number; label: string }> = [];
  let y = start.year;
  let m = start.month;
  for (let i = 0; i < count; i++) {
    items.push({
      year: y,
      month: m,
      label: `${JALALI_MONTH_NAMES[m - 1]} ${y}`,
    });
    const n = nextJalaliMonth(y, m);
    y = n.year;
    m = n.month;
  }
  return items;
}
