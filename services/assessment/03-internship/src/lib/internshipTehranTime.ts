/**
 * ستون‌های TIMESTAMP (بدون timezone) در DB internship = ساعت محلی تهران.
 * node-pg روی سرور UTC آن‌ها را با getUTC* قابل خواندن به‌صورت wall-clock می‌دهد.
 */
export const INTERNSHIP_TEHRAN_OFFSET = '+03:30';

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function wallIsoFromUtcDateParts(d: Date): string {
  return (
    `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}` +
    `T${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}:${pad2(d.getUTCSeconds())}`
  );
}

function normalizeWallString(raw: string): string {
  return raw
    .replace(' ', 'T')
    .replace(/\.\d{4,6}$/, (m) => m.slice(0, 4))
    .replace(/\.\d$/, (m) => `${m}00`)
    .replace(/\.\d\d$/, (m) => `${m}0`);
}

function parseWallInTehran(wall: string): string | null {
  const ms = Date.parse(`${normalizeWallString(wall)}${INTERNSHIP_TEHRAN_OFFSET}`);
  if (Number.isNaN(ms)) return null;
  return new Date(ms).toISOString();
}

/** نرمال‌سازی instant برای API/UI — خروجی همیشه ISO UTC */
export function normalizeInternshipInstant(value: unknown): string | null {
  if (value == null) return null;
  if (value instanceof Date) {
    const ms = value.getTime();
    if (Number.isNaN(ms)) return null;
    return parseWallInTehran(wallIsoFromUtcDateParts(value));
  }
  const raw = String(value).trim();
  if (!raw) return null;
  const hasExplicitZone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(raw);
  if (hasExplicitZone) {
    const ms = Date.parse(raw);
    return Number.isNaN(ms) ? null : new Date(ms).toISOString();
  }
  return parseWallInTehran(raw);
}
