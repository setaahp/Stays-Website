/** پارس meta[academicYear] در upro.person_organ_profiles — فیلدهای استاندارد SIDa/UPRO */

export type UproYearMetaBlock = {
  grade: number | null;
  major: string | null;
  stage: number | null;
  term: number | null;
  status: number | null;
};

function parseScalarNumber(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (Array.isArray(raw) && raw.length > 0) {
    const v = Number(raw[0]);
    return Number.isFinite(v) ? v : null;
  }
  const n = Number.parseInt(String(raw ?? '').trim(), 10);
  return Number.isFinite(n) ? n : null;
}

function parseScalarString(raw: unknown): string | null {
  if (typeof raw === 'string' && raw.trim()) return raw.trim();
  if (typeof raw === 'number' && Number.isFinite(raw)) return String(raw);
  if (Array.isArray(raw) && raw.length > 0) {
    const v = String(raw[0] ?? '').trim();
    return v || null;
  }
  return null;
}

export function parseUproYearMetaBlock(meta: unknown, academicYearKey: string): UproYearMetaBlock {
  const empty: UproYearMetaBlock = {
    grade: null,
    major: null,
    stage: null,
    term: null,
    status: null,
  };
  if (meta == null || typeof meta !== 'object' || Array.isArray(meta)) return empty;
  const yearBlock = (meta as Record<string, unknown>)[academicYearKey];
  if (yearBlock == null || typeof yearBlock !== 'object' || Array.isArray(yearBlock)) return empty;
  const block = yearBlock as Record<string, unknown>;
  return {
    grade: parseScalarNumber(block.grade),
    major: parseScalarString(block.major),
    stage: parseScalarNumber(block.stage),
    term: parseScalarNumber(block.term),
    status: parseScalarNumber(block.status),
  };
}
