/**
 * دسترسی گزارش تحلیلی مجوز کارآموزی — اسکوپ استان/منطقه/ستاد
 */
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { isInternshipAppManager } from './hqAccess.js';
import { orgPathTier } from './orgPath.js';

export type TerritoryReportActor = 'hq' | 'province' | 'region';

export type TerritoryReportScopeMeta = {
  actor: TerritoryReportActor;
  orgPrefix: string | null;
  provincePath: string | null;
  regionPath: string | null;
};

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function orgPathFromRoles(roles: string[]): string | null {
  for (const notation of roles) {
    const idx = notation.indexOf('@');
    if (idx < 0) continue;
    const org = notation.slice(idx + 1).trim();
    if (org) return org.replace(/^ir2o2/i, 'IR2O2');
  }
  return null;
}

function provincePathFromOrganPath(organPath: string): string | null {
  const p = str(organPath);
  const m = p.match(/^(IR2O2(?:O[a-z0-9]+){1})/i);
  return m ? m[1]! : null;
}

function regionPathFromOrganPath(organPath: string): string | null {
  const p = str(organPath);
  const m = p.match(/^(IR2O2(?:O[a-z0-9]+){2})/i);
  return m ? m[1]! : null;
}

export function assertInternshipTerritoryPathsAllowed(
  req: AuthenticatedRequest,
  filters: { provincePath?: string; regionPath?: string },
): { ok: true } | { ok: false; status: number; message: string } {
  const scope = resolveTerritoryReportScope(req);
  if (scope.actor === 'hq' || !scope.orgPrefix) return { ok: true };

  const orgPrefix = str(scope.orgPrefix);
  const orgLower = orgPrefix.toLowerCase();
  const provincePath = str(filters.provincePath);
  const regionPath = str(filters.regionPath);

  if (scope.actor === 'province') {
    if (provincePath && provincePath.toLowerCase() !== orgLower && !provincePath.toLowerCase().startsWith(`${orgLower}/`)) {
      return { ok: false, status: 403, message: 'استان انتخابی خارج از محدودهٔ دسترسی شماست' };
    }
    if (regionPath && !regionPath.toLowerCase().startsWith(orgLower)) {
      return { ok: false, status: 403, message: 'منطقهٔ انتخابی خارج از محدودهٔ دسترسی شماست' };
    }
    return { ok: true };
  }

  if (provincePath) {
    const provFromOrg = orgPrefix.match(/^(IR2O2(?:O[a-z0-9]+){1})/i)?.[1];
    if (provFromOrg && provincePath.toLowerCase() !== provFromOrg.toLowerCase()) {
      return { ok: false, status: 403, message: 'استان انتخابی خارج از محدودهٔ دسترسی شماست' };
    }
  }
  if (regionPath && regionPath.toLowerCase() !== orgLower && !regionPath.toLowerCase().startsWith(`${orgLower}/`)) {
    return { ok: false, status: 403, message: 'منطقهٔ انتخابی خارج از محدودهٔ دسترسی شماست' };
  }
  return { ok: true };
}

export function resolveTerritoryReportScope(req: AuthenticatedRequest): TerritoryReportScopeMeta {
  const roles = Array.isArray(req.user?.roles) ? req.user!.roles! : [];
  if (isInternshipAppManager(req)) {
    return { actor: 'hq', orgPrefix: null, provincePath: null, regionPath: null };
  }

  const organPath = orgPathFromRoles(roles);
  if (organPath) {
    const tier = orgPathTier(organPath);
    if (tier === 'province') {
      return { actor: 'province', orgPrefix: organPath, provincePath: organPath, regionPath: null };
    }
    if (tier === 'region') {
      return {
        actor: 'region',
        orgPrefix: organPath,
        provincePath: provincePathFromOrganPath(organPath),
        regionPath: organPath,
      };
    }
  }

  const hasHq = roles.some((r) => /apps\.internship\.roles\.hq@/i.test(r) || /roles\.hq@IR2O2/i.test(r));
  if (hasHq) {
    return { actor: 'hq', orgPrefix: null, provincePath: null, regionPath: null };
  }

  return { actor: 'hq', orgPrefix: null, provincePath: null, regionPath: null };
}

function roleNotationsFromRequest(req: AuthenticatedRequest): string[] {
  const rh = String(req.headers['x-user-roles'] ?? '').trim();
  const branch = String(req.user?.role?.branch ?? '').trim();
  const parts = [...rh.split(','), branch].map((s) => s.trim()).filter(Boolean);
  return [...new Set(parts)];
}

function isInternshipTerritoryStaff(req: AuthenticatedRequest): boolean {
  return roleNotationsFromRequest(req).some((r) =>
    /apps\.internship\.roles\.(hq|province-expert|region-expert)@/i.test(r),
  );
}

export function userCanViewInternshipAnalytics(req: AuthenticatedRequest): boolean {
  if (!req.user?.id) return false;
  if (isInternshipAppManager(req)) return true;
  if (isInternshipTerritoryStaff(req)) return true;
  return false;
}
