/** Calendar dates as local YYYY-MM-DD — never use toISOString() for day keys. */

export function asDateStr(value: string): string {
  return value.trim().slice(0, 10);
}

export function toIsoDate(y: number, m: number, d: number): string {
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function parseIso(iso: string): { y: number; m: number; d: number } {
  const [y, m, d] = asDateStr(iso).split('-').map(Number);
  return { y, m, d };
}

export function normalizeIso(value: string): string {
  const { y, m, d } = parseIso(value);
  return toIsoDate(y, m, d);
}

export function compareIso(a: string, b: string): number {
  return asDateStr(a).localeCompare(asDateStr(b));
}

export function addDaysIso(iso: string, days: number): string {
  const { y, m, d } = parseIso(iso);
  const dt = new Date(y, m - 1, d + days);
  return toIsoDate(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
}

export function todayLocalIso(): string {
  const n = new Date();
  return toIsoDate(n.getFullYear(), n.getMonth() + 1, n.getDate());
}

/** Stay nights: [check_in, check_out) — checkout day is not a night. */
export function eachNightIso(checkIn: string, checkOut: string): string[] {
  const nights: string[] = [];
  let cur = normalizeIso(checkIn);
  const end = normalizeIso(checkOut);
  while (compareIso(cur, end) < 0) {
    nights.push(cur);
    cur = addDaysIso(cur, 1);
  }
  return nights;
}

/** Inclusive day span for UI highlighting (check-in through check-out). */
export function eachDayInclusiveIso(start: string, end: string): string[] {
  const days: string[] = [];
  let cur = normalizeIso(start);
  const last = normalizeIso(end);
  while (compareIso(cur, last) <= 0) {
    days.push(cur);
    cur = addDaysIso(cur, 1);
  }
  return days;
}

export function nightsBetween(checkIn: string, checkOut: string): number {
  return eachNightIso(checkIn, checkOut).length;
}

export function isInInclusiveRange(iso: string, start: string, end: string): boolean {
  const d = normalizeIso(iso);
  return compareIso(d, normalizeIso(start)) >= 0 && compareIso(d, normalizeIso(end)) <= 0;
}
