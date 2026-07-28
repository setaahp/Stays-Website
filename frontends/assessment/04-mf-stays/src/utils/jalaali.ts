/**
 * Jalali ↔ Gregorian helpers via jalaali-js.
 * Storage/API stays Gregorian ISO (YYYY-MM-DD); display uses Jalali.
 */
// @ts-expect-error — no official @types
import jalaali from 'jalaali-js';
import { parseIso, toIsoDate, todayLocalIso } from './dates';

export type JalaliParts = { year: number; month: number; day: number };

export const JALALI_MONTH_NAMES = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
] as const;

/** Week starts Saturday (شنبه). */
export const JALALI_WEEKDAYS_SHORT = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'] as const;

export const JALALI_WEEKDAYS = [
  'شنبه',
  'یکشنبه',
  'دوشنبه',
  'سه‌شنبه',
  'چهارشنبه',
  'پنجشنبه',
  'جمعه',
] as const;

export function toPersianDigits(value: string | number): string {
  return String(value).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]!);
}

export function gregorianToJalali(gy: number, gm: number, gd: number): JalaliParts {
  const j = jalaali.toJalaali(gy, gm, gd);
  return { year: j.jy, month: j.jm, day: j.jd };
}

export function jalaliToGregorian(jy: number, jm: number, jd: number): { year: number; month: number; day: number } {
  const g = jalaali.toGregorian(jy, jm, jd);
  return { year: g.gy, month: g.gm, day: g.gd };
}

export function jalaliMonthLength(jy: number, jm: number): number {
  return jalaali.jalaaliMonthLength(jy, jm);
}

export function isoToJalali(iso: string): JalaliParts {
  const { y, m, d } = parseIso(iso);
  return gregorianToJalali(y, m, d);
}

export function jalaliToIso(jy: number, jm: number, jd: number): string {
  const g = jalaliToGregorian(jy, jm, jd);
  return toIsoDate(g.year, g.month, g.day);
}

export function todayJalali(): JalaliParts {
  return isoToJalali(todayLocalIso());
}

/** Index 0 = Saturday … 6 = Friday for a Jalali date. */
export function jalaliWeekdayIndex(jy: number, jm: number, jd: number): number {
  const g = jalaliToGregorian(jy, jm, jd);
  const jsDay = new Date(g.year, g.month - 1, g.day).getDay(); // 0=Sun … 6=Sat
  return (jsDay + 1) % 7;
}

export function nextJalaliMonth(year: number, month: number): JalaliParts {
  if (month >= 12) return { year: year + 1, month: 1, day: 1 };
  return { year, month: month + 1, day: 1 };
}

export function prevJalaliMonth(year: number, month: number): JalaliParts {
  if (month <= 1) return { year: year - 1, month: 12, day: 1 };
  return { year, month: month - 1, day: 1 };
}

/** Short label e.g. «۲۹ تیر» */
export function formatJalaliShort(iso: string): string {
  const j = isoToJalali(iso);
  return `${toPersianDigits(j.day)} ${JALALI_MONTH_NAMES[j.month - 1]}`;
}

/** Compact range for cards e.g. «۲۹ تیر – ۲ مرداد» */
export function formatJalaliRange(checkIn: string, checkOut: string): string {
  return `${formatJalaliShort(checkIn)} – ${formatJalaliShort(checkOut)}`;
}

/** Compact date+time for chat/notifications e.g. «۲۹ تیر · ۱۲:۳۰» */
export function formatJalaliDateTime(input: string | Date): string {
  const d = typeof input === 'string' ? new Date(input) : input;
  if (Number.isNaN(d.getTime())) return '';
  const iso = toIsoDate(d.getFullYear(), d.getMonth() + 1, d.getDate());
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${formatJalaliShort(iso)} · ${toPersianDigits(`${hh}:${mm}`)}`;
}

/** Month title e.g. «تیر ۱۴۰۵» */
export function formatJalaliMonthTitle(year: number, month: number): string {
  return `${JALALI_MONTH_NAMES[month - 1]} ${toPersianDigits(year)}`;
}

/** Full day label e.g. «دوشنبه ۲۹ تیر ۱۴۰۵» */
export function formatJalaliLong(iso: string): string {
  const j = isoToJalali(iso);
  const wd = JALALI_WEEKDAYS[jalaliWeekdayIndex(j.year, j.month, j.day)];
  return `${wd} ${toPersianDigits(j.day)} ${JALALI_MONTH_NAMES[j.month - 1]} ${toPersianDigits(j.year)}`;
}

/** Inclusive Gregorian ISO bounds for one Jalali month (for availability API). */
export function jalaliMonthIsoBounds(jy: number, jm: number): { from: string; to: string } {
  const len = jalaliMonthLength(jy, jm);
  return { from: jalaliToIso(jy, jm, 1), to: jalaliToIso(jy, jm, len) };
}

export function jalaliDualMonthIsoBounds(jy: number, jm: number): { from: string; to: string } {
  const first = jalaliMonthIsoBounds(jy, jm);
  const next = nextJalaliMonth(jy, jm);
  const second = jalaliMonthIsoBounds(next.year, next.month);
  return { from: first.from, to: second.to };
}
