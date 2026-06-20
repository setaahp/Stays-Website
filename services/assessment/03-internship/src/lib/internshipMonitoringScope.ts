/**
 * اسکوپ APIهای رصد مجوز کارآموزی — ستاد / استان / منطقه / مدرسه.
 */
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { isInternshipAppManager } from './hqAccess.js';
import { orgPathTier } from './orgPath.js';
import { SQL_SCHOOL_KEY } from './hqInternshipAnalyticsQuery.js';

export const SQL_SCHOOL_KEY_PR = SQL_SCHOOL_KEY.replace(/\bform_data\b/g, 'pr.form_data');

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export function monitoringFirstOrgPath(req: AuthenticatedRequest): string | null {
  const p = req.user?.role?.orgPath?.[0];
  return p ? str(p) : null;
}

function roleNotationsFromRequest(req: AuthenticatedRequest): string[] {
  const rh = str(req.headers['x-user-roles']);
  const branch = str(req.user?.role?.branch);
  const parts = [...rh.split(','), branch].map((s) => s.trim()).filter(Boolean);
  return [...new Set(parts)];
}

function isInternshipTerritoryStaff(req: AuthenticatedRequest): boolean {
  return roleNotationsFromRequest(req).some((r) =>
    /apps\.internship\.roles\.(hq|province-expert|region-expert)@/i.test(r),
  );
}

function isSchoolManager(req: AuthenticatedRequest): boolean {
  if (req.user?.role?.level === 'school') return true;
  return roleNotationsFromRequest(req).some((r) =>
    /apps\.internship\.roles\.(manager|principal|admin)@/i.test(r),
  );
}

export function userCanViewInternshipMonitoring(req: AuthenticatedRequest): boolean {
  if (!req.user?.id) return false;
  if (isInternshipAppManager(req)) return true;
  if (isInternshipTerritoryStaff(req)) return true;
  if (isSchoolManager(req)) return true;
  return false;
}

export type MonitoringActor = 'hq' | 'region_tree' | 'school';

export type MonitoringScopeBuildInput = {
  provincePath?: string;
  regionPath?: string;
  schoolKey?: string;
};

export type MonitoringScopeOk = {
  ok: true;
  actor: MonitoringActor;
  orgToken: string | null;
  canGeoFilter: boolean;
  allowSchoolCodeLookup: boolean;
  extraWhereSql: string;
  params: unknown[];
};

export type MonitoringScopeBuild = MonitoringScopeOk | { ok: false; status: number; message: string };

function sqlSchoolKeyExpr(): string {
  return SQL_SCHOOL_KEY_PR;
}

function sqlTerritoryLikeScope(paramIndex: number): string {
  return `${sqlSchoolKeyExpr()} ILIKE ($${paramIndex}::text || '%')`;
}

export function monitoringScopeHasTerritorialLock(
  scope: MonitoringScopeOk,
  filters: MonitoringScopeBuildInput,
): boolean {
  if (scope.actor === 'region_tree' || scope.actor === 'school') return true;
  return Boolean(str(filters.provincePath) || str(filters.regionPath) || str(filters.schoolKey));
}

export function buildInternshipMonitoringScope(
  req: AuthenticatedRequest,
  filters: MonitoringScopeBuildInput,
  sqlParamBase = 1,
): MonitoringScopeBuild {
  const provincePath = str(filters.provincePath);
  const regionPath = str(filters.regionPath);
  const schoolKey = str(filters.schoolKey);
  const level = req.user?.role?.level;

  if (isInternshipAppManager(req)) {
    const params: unknown[] = [];
    const parts: string[] = [];
    let n = sqlParamBase;
    if (provincePath) {
      parts.push(`${sqlSchoolKeyExpr()} ILIKE ($${n}::text || '%')`);
      params.push(provincePath);
      n += 1;
    }
    if (regionPath) {
      parts.push(`${sqlSchoolKeyExpr()} ILIKE ($${n}::text || '%')`);
      params.push(regionPath);
      n += 1;
    }
    if (schoolKey) {
      parts.push(`TRIM(${sqlSchoolKeyExpr()}) = TRIM($${n}::text)`);
      params.push(schoolKey);
      n += 1;
    }
    const extra = parts.length ? ` AND (${parts.join(' AND ')})` : '';
    return {
      ok: true,
      actor: 'hq',
      orgToken: monitoringFirstOrgPath(req),
      canGeoFilter: true,
      allowSchoolCodeLookup: true,
      extraWhereSql: extra,
      params,
    };
  }

  if (isInternshipTerritoryStaff(req)) {
    const orgToken = monitoringFirstOrgPath(req);
    if (!orgToken) {
      return { ok: false, status: 400, message: 'orgPath نقش کاربر یافت نشد' };
    }
    const tier = orgPathTier(orgToken);
    const actorTier = tier === 'province' ? 'province' : tier === 'region' ? 'region' : level === 'province' ? 'province' : 'region';

    const params: unknown[] = [orgToken];
    let extra = ` AND ${sqlTerritoryLikeScope(sqlParamBase)}`;
    let n = sqlParamBase + 1;

    if (actorTier === 'province' && regionPath) {
      if (!regionPath.toLowerCase().startsWith(orgToken.toLowerCase())) {
        return { ok: false, status: 400, message: 'منطقهٔ انتخابی خارج از استان شماست' };
      }
      extra += ` AND ${sqlSchoolKeyExpr()} ILIKE ($${n}::text || '%')`;
      params.push(regionPath);
      n += 1;
    }
    if (schoolKey) {
      if (!schoolKey.toLowerCase().startsWith(orgToken.toLowerCase())) {
        return { ok: false, status: 400, message: 'مدرسهٔ انتخابی خارج از محدودهٔ دسترسی شماست' };
      }
      if (actorTier === 'province' && regionPath && !schoolKey.toLowerCase().startsWith(regionPath.toLowerCase())) {
        return { ok: false, status: 400, message: 'مدرسه خارج از منطقهٔ انتخابی است' };
      }
      extra += ` AND TRIM(${sqlSchoolKeyExpr()}) = TRIM($${n}::text)`;
      params.push(schoolKey);
      n += 1;
    }
    return {
      ok: true,
      actor: 'region_tree',
      orgToken,
      canGeoFilter: actorTier === 'province',
      allowSchoolCodeLookup: true,
      extraWhereSql: extra,
      params,
    };
  }

  if (isSchoolManager(req)) {
    const orgToken = monitoringFirstOrgPath(req);
    if (!orgToken) {
      return { ok: false, status: 400, message: 'orgPath نقش مدرسه یافت نشد' };
    }
    return {
      ok: true,
      actor: 'school',
      orgToken,
      canGeoFilter: false,
      allowSchoolCodeLookup: true,
      extraWhereSql: ` AND ${sqlTerritoryLikeScope(sqlParamBase)}`,
      params: [orgToken],
    };
  }

  return { ok: false, status: 403, message: 'دسترسی به رصد مجوز کارآموزی برای این نقش فعال نیست' };
}

/** نرمال‌سازی کد مدرسه — فقط ارقام */
export function normalizeSchoolLocalIdDigits(raw: unknown): string | null {
  const s = str(raw);
  if (!s) return null;
  const fa = '۰۱۲۳۴۵۶۷۸۹';
  let out = '';
  for (const ch of s) {
    const i = fa.indexOf(ch);
    if (i >= 0) out += String(i);
    else if (ch >= '0' && ch <= '9') out += ch;
  }
  if (out.length >= 4 && /^[0-9]+$/.test(out)) return out;
  return null;
}
