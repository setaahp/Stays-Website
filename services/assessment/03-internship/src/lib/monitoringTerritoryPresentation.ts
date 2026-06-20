import { provincePathFromOrgPath, regionPathFromOrgPath } from './orgPath.js';

const ORG_GENERAL_PREFIX_RE =
  /^اداره\s+کل(?:\s+آ\.?\s*پ\.?|(?:\s+آموزش\s+و\s+پرورش)?)\s+/u;
const ORG_REGION_PREFIX_RE =
  /^اداره\s+(?:کل\s+)?(?:آ\.?\s*پ\.?|آموزش\s+و\s+پرورش)\s+(?:ناحیه|منطقه)\s+/u;

function normalizeTerritoryLabel(raw: string): string {
  return String(raw || '')
    .trim()
    .replace(/\u064a/g, '\u06cc')
    .replace(/\u0643/g, '\u06a9')
    .replace(/\u200c/g, ' ')
    .replace(/\s+/g, ' ');
}

/** عنوان نمایشی استان/منطقه — هم‌تراز با organTerritoryTitle در فرانت */
export function territoryDisplayTitle(name?: string | null, fallback = '—'): string {
  const n = String(name ?? '').trim();
  if (!n) return fallback;
  let s = normalizeTerritoryLabel(n);
  s = s.replace(ORG_REGION_PREFIX_RE, '');
  s = s.replace(ORG_GENERAL_PREFIX_RE, '');
  s = s.replace(/^استان\s+/u, '');
  return s.trim() || n;
}

export function schoolStageTypeLabelFa(stagetypeId: number | null | undefined): string | null {
  if (stagetypeId === 12) return 'فنی‌حرفه‌ای';
  if (stagetypeId === 15) return 'کاردانش';
  return null;
}

export function parseStagetypeIdFromOrganPayload(organ: unknown): number | null {
  if (!organ || typeof organ !== 'object') return null;
  const o = organ as Record<string, unknown>;
  const sida2 =
    (o.sida2 && typeof o.sida2 === 'object' ? o.sida2 : null) ??
    ((o.metadata as Record<string, unknown> | undefined)?.sida2 ?? null);
  if (!sida2 || typeof sida2 !== 'object') return null;
  const v = Number(String((sida2 as Record<string, unknown>).stagetype_id ?? '').trim());
  return Number.isFinite(v) ? v : null;
}

export function territoryPathsFromSchoolKey(schoolKey: string): {
  provincePath: string | null;
  regionPath: string | null;
} {
  const key = String(schoolKey || '').trim();
  if (!key || key === 'نامشخص') return { provincePath: null, regionPath: null };
  return {
    provincePath: provincePathFromOrgPath(key),
    regionPath: regionPathFromOrgPath(key),
  };
}

export function resolveTerritoryLabels(
  schoolKey: string,
  nameByPath: Record<string, string>,
): {
  provincePath: string | null;
  regionPath: string | null;
  provinceName: string | null;
  regionName: string | null;
} {
  const { provincePath, regionPath } = territoryPathsFromSchoolKey(schoolKey);
  const provinceName = provincePath ? territoryDisplayTitle(nameByPath[provincePath], '') || null : null;
  const regionName = regionPath ? territoryDisplayTitle(nameByPath[regionPath], '') || null : null;
  return { provincePath, regionPath, provinceName, regionName };
}
