import type { ListingSession } from '../api/client';
import {
  formatJalaliShort,
  isoToJalali,
  jalaliWeekdayIndex,
  JALALI_WEEKDAYS,
  toPersianDigits,
} from './jalaali';

/** Warn / red accent when this many spots or fewer remain. */
export const EXPERIENCE_LOW_SPOTS_THRESHOLD = 3;

export function isScarceSpots(spotsLeft: number): boolean {
  return spotsLeft > 0 && spotsLeft <= EXPERIENCE_LOW_SPOTS_THRESHOLD;
}

/** Local calendar day key YYYY-MM-DD (Gregorian — matches API / availability). */
export function sessionDayKey(iso: string): string {
  const d = new Date(iso);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function startOfLocalDay(d = new Date()): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function addLocalDays(d: Date, n: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

/** "Today, August 3" / «امروز، ۱۹ مرداد» — fa uses real Jalali parts, not fa-IR on a Gregorian grid. */
export function formatSessionDayLabel(iso: string, locale: string): string {
  const start = new Date(iso);
  const day = startOfLocalDay(start);
  const today = startOfLocalDay();
  const tomorrow = addLocalDays(today, 1);
  const dayKey = sessionDayKey(iso);

  if (locale === 'fa') {
    const short = formatJalaliShort(dayKey);
    if (day.getTime() === today.getTime()) return `امروز، ${short}`;
    if (day.getTime() === tomorrow.getTime()) return `فردا، ${short}`;
    const j = isoToJalali(dayKey);
    const wd = JALALI_WEEKDAYS[jalaliWeekdayIndex(j.year, j.month, j.day)];
    return `${wd}، ${short}`;
  }

  const monthDay = start.toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
  if (day.getTime() === today.getTime()) return `Today, ${monthDay}`;
  if (day.getTime() === tomorrow.getTime()) return `Tomorrow, ${monthDay}`;
  const weekday = start.toLocaleDateString('en-US', { weekday: 'long' });
  return `${weekday}, ${monthDay}`;
}

export function formatSessionTimeRange(startsAt: string, endsAt: string, locale: string): string {
  const loc = locale === 'fa' ? 'fa-IR' : 'en-US';
  const opts: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit' };
  const a = new Date(startsAt).toLocaleTimeString(loc, opts);
  const b = new Date(endsAt).toLocaleTimeString(loc, opts);
  if (locale === 'fa') {
    return `${toPersianDigits(a)} – ${toPersianDigits(b)}`;
  }
  return `${a} – ${b}`;
}

export type SessionDayGroup = {
  dayKey: string;
  label: string;
  sessions: ListingSession[];
};

export function groupSessionsByDay(sessions: ListingSession[], locale: string): SessionDayGroup[] {
  const map = new Map<string, ListingSession[]>();
  const sorted = [...sessions].sort(
    (a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime(),
  );
  for (const s of sorted) {
    const key = sessionDayKey(s.starts_at);
    const list = map.get(key) ?? [];
    list.push(s);
    map.set(key, list);
  }
  return [...map.entries()].map(([dayKey, list]) => ({
    dayKey,
    label: formatSessionDayLabel(list[0]!.starts_at, locale),
    sessions: list,
  }));
}

export function openSessions(sessions: ListingSession[]): ListingSession[] {
  const now = Date.now();
  return sessions
    .filter((s) => !s.is_full && new Date(s.starts_at).getTime() >= now - 60_000)
    .sort((a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime());
}
