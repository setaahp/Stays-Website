/**
 * سطح مسیر سازمانی — همان منطق split سگمنت در mf-internship/src/roles.ts
 * (regex تکی (O…){n} برای IR2O2O8OhO3w اشتباه است چون O8OhO3w یک سگمنت گرفته می‌شود).
 */
export function orgPathTier(path: string): 'hq' | 'province' | 'region' | 'school' | 'unknown' {
  const raw = String(path || '')
    .trim()
    .replace(/\u200c/g, '')
    .replace(/\s+/g, '');
  if (!raw) return 'unknown';
  const p = raw.replace(/^ir2o2/i, 'IR2O2');
  if (p === 'IR2O2') return 'hq';
  if (!/^IR2O2/i.test(raw)) return 'unknown';

  const n = orgPathSegments(p).length;
  if (n === 1) return 'province';
  if (n === 2) return 'region';
  if (n >= 3) return 'school';
  return 'unknown';
}

export function orgPathFromRoleNotation(notation: string): string {
  const role = String(notation || '').trim();
  if (!role.includes('@')) return '';
  return role.split('@').slice(1).join('@').trim();
}

export function normalizeOrgPath(path: unknown): string {
  return String(path ?? '')
    .trim()
    .replace(/\u200c/g, '')
    .replace(/\s+/g, '')
    .replace(/^ir2o2/i, 'IR2O2');
}

/** هر سگمنت با O بزرگ شروع می‌شود — IR2O2Oo (کهگیلویه) یک سگمنت است، نه O+o. */
function orgPathSegments(path: string): string[] {
  const raw = normalizeOrgPath(path);
  if (!raw || raw === 'IR2O2') return [];
  const tail = raw.slice(5);
  const segments: string[] = [];
  const re = /O[a-z0-9]*/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(tail)) !== null) {
    segments.push(match[0]!);
  }
  return segments;
}

/** منطقه (۲ بخش بعد از IR2O2) — همان split سگمنت orgPathTier. */
export function regionPathFromOrgPath(schoolOrgPath: string): string | null {
  const segments = orgPathSegments(schoolOrgPath);
  if (segments.length < 2) return null;
  return `IR2O2${segments.slice(0, 2).join('')}`;
}

/** استان (۱ بخش بعد از IR2O2) — روی نمونهٔ فلو در districtId ذخیره می‌شود. */
export function provincePathFromOrgPath(schoolOrgPath: string): string | null {
  const segments = orgPathSegments(schoolOrgPath);
  if (segments.length < 1) return null;
  return `IR2O2${segments[0]}`;
}

export function orgPathWithinScope(childPath: string, scopePath: string): boolean {
  const child = normalizeOrgPath(childPath);
  const scope = normalizeOrgPath(scopePath);
  if (!child || !scope) return false;
  return child.toLowerCase().startsWith(scope.toLowerCase());
}

/** آیا مسیر سازمان، واحد سطح مدرسه/هنرستان است (۳ سگمنت یا بیشتر بعد از IR2O2). */
export function isSchoolOrgPath(path: string): boolean {
  return orgPathTier(path) === 'school';
}
