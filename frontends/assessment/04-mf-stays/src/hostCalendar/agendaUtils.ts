import { addDaysIso, parseIso, toIsoDate, todayLocalIso } from '../utils/dates';
import {
  isoToJalali,
  jalaliMonthLength,
  jalaliToIso,
  jalaliWeekdayIndex,
  JALALI_MONTH_NAMES,
  toPersianDigits,
} from '../utils/jalaali';

export type CalView = 'day' | 'week' | 'month';

export type DayStatus = 'available' | 'blocked' | 'pending' | 'confirmed' | 'reserved';

export type AvailabilityFilterKey = 'available' | 'partial' | 'booked' | 'private';

export const DEFAULT_AVAIL_FILTERS: Record<AvailabilityFilterKey, boolean> = {
  available: true,
  partial: true,
  booked: true,
  private: true,
};

export function statusMatchesFilters(
  status: DayStatus,
  filters: Record<AvailabilityFilterKey, boolean>,
): boolean {
  if (status === 'available') return filters.available;
  if (status === 'pending') return filters.partial;
  if (status === 'confirmed' || status === 'reserved') return filters.booked;
  if (status === 'blocked') return filters.private;
  return true;
}

/** Week starts Saturday (matches rest of host calendar). */
export function startOfWeekIso(iso: string): string {
  const j = isoToJalali(iso);
  const idx = jalaliWeekdayIndex(j.year, j.month, j.day);
  return addDaysIso(iso, -idx);
}

export function weekDates(anchorIso: string): string[] {
  const start = startOfWeekIso(anchorIso);
  return Array.from({ length: 7 }, (_, i) => addDaysIso(start, i));
}

export function monthGridDates(jy: number, jm: number): string[] {
  const firstIso = jalaliToIso(jy, jm, 1);
  const start = startOfWeekIso(firstIso);
  const len = jalaliMonthLength(jy, jm);
  const lastIso = jalaliToIso(jy, jm, len);
  const endWeekStart = startOfWeekIso(lastIso);
  const end = addDaysIso(endWeekStart, 6);
  const out: string[] = [];
  let cur = start;
  while (cur <= end) {
    out.push(cur);
    cur = addDaysIso(cur, 1);
  }
  return out;
}

export function shiftAnchor(iso: string, view: CalView, dir: -1 | 1): string {
  if (view === 'day') return addDaysIso(iso, dir);
  if (view === 'week') return addDaysIso(iso, dir * 7);
  const j = isoToJalali(iso);
  let y = j.year;
  let m = j.month + dir;
  if (m < 1) {
    m = 12;
    y -= 1;
  } else if (m > 12) {
    m = 1;
    y += 1;
  }
  const day = Math.min(j.day, jalaliMonthLength(y, m));
  return jalaliToIso(y, m, day);
}

export function visibleRange(anchorIso: string, view: CalView): { from: string; to: string } {
  if (view === 'day') return { from: anchorIso, to: addDaysIso(anchorIso, 1) };
  if (view === 'week') {
    const days = weekDates(anchorIso);
    return { from: days[0]!, to: addDaysIso(days[6]!, 1) };
  }
  const j = isoToJalali(anchorIso);
  const grid = monthGridDates(j.year, j.month);
  return { from: grid[0]!, to: addDaysIso(grid[grid.length - 1]!, 1) };
}

export function formatMonthLabel(iso: string, locale: string): string {
  const j = isoToJalali(iso);
  if (locale === 'fa') {
    return `${JALALI_MONTH_NAMES[j.month - 1]} ${toPersianDigits(j.year)}`;
  }
  const { y, m } = parseIso(iso);
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

export function formatDayHeader(iso: string, locale: string): { weekday: string; day: string } {
  const j = isoToJalali(iso);
  if (locale === 'fa') {
    const names = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'];
    const idx = jalaliWeekdayIndex(j.year, j.month, j.day);
    return { weekday: names[idx]!, day: toPersianDigits(j.day) };
  }
  const { y, m, d } = parseIso(iso);
  const dt = new Date(y, m - 1, d);
  return {
    weekday: dt.toLocaleDateString('en-US', { weekday: 'short' }),
    day: String(d),
  };
}

export function hourLabel(hour: number, locale: string): string {
  if (locale === 'fa') {
    return toPersianDigits(`${String(hour).padStart(2, '0')}:۰۰`);
  }
  const suffix = hour < 12 ? 'AM' : 'PM';
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${h12} ${suffix}`;
}

export function nowMinutes(): number {
  const n = new Date();
  return n.getHours() * 60 + n.getMinutes();
}

export function todayIso(): string {
  return todayLocalIso();
}

export function monthChoicesAround(iso: string, count = 8): Array<{ iso: string; label: string; jy: number; jm: number }> {
  const j = isoToJalali(iso);
  const out: Array<{ iso: string; label: string; jy: number; jm: number }> = [];
  for (let i = -Math.floor(count / 2); i < Math.ceil(count / 2); i++) {
    let y = j.year;
    let m = j.month + i;
    while (m < 1) {
      m += 12;
      y -= 1;
    }
    while (m > 12) {
      m -= 12;
      y += 1;
    }
    out.push({
      iso: jalaliToIso(y, m, 1),
      label: `${JALALI_MONTH_NAMES[m - 1]} ${toPersianDigits(y)}`,
      jy: y,
      jm: m,
    });
  }
  return out;
}

export function gregorianMonthChoices(iso: string, count = 8): Array<{ iso: string; label: string }> {
  const { y, m } = parseIso(iso);
  const out: Array<{ iso: string; label: string }> = [];
  for (let i = -Math.floor(count / 2); i < Math.ceil(count / 2); i++) {
    const dt = new Date(y, m - 1 + i, 1);
    out.push({
      iso: toIsoDate(dt.getFullYear(), dt.getMonth() + 1, 1),
      label: dt.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
    });
  }
  return out;
}
