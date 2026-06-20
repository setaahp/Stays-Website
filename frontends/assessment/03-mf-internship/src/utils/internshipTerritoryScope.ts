import { orgPathTier } from '../roles';
import {
  canViewModule,
  canWriteModule,
  isInternshipAppManager,
  inferRoleScopeFromIamNotation,
  legacyRouteToModuleId,
  parseRoleNotation,
  type InternshipModuleAccessConfig,
  type InternshipModuleAccessLevel,
} from './internshipModuleAccess';

export type TerritoryReportActor = 'hq' | 'province' | 'region';

export type TerritoryReportScope = {
  actor: TerritoryReportActor;
  organPath: string | null;
  provincePath: string | null;
  regionPath: string | null;
  canPickProvince: boolean;
  canPickRegion: boolean;
};

export const TERRITORY_REPORT_LEGACY_ROUTES = [
  'workflows/hq-users',
  'workflows/hq-analytics',
  'workflows/permit-monitoring',
] as const;

function normalizeOrganPath(path: string | null | undefined): string {
  return String(path || '')
    .trim()
    .replace(/\u200c/g, '')
    .replace(/\s+/g, '')
    .replace(/^ir2o2/i, 'IR2O2');
}

export function provincePathFromOrganPath(organPath: string): string | null {
  const p = normalizeOrganPath(organPath);
  const m = p.match(/^(IR2O2(?:O[a-z0-9]+){1})/i);
  return m ? m[1]! : null;
}

export function regionPathFromOrganPath(organPath: string): string | null {
  const p = normalizeOrganPath(organPath);
  const m = p.match(/^(IR2O2(?:O[a-z0-9]+){2})/i);
  return m ? m[1]! : null;
}

function organPathFromRoles(effectiveRoles: string[]): string | null {
  for (const notation of effectiveRoles) {
    const parsed = parseRoleNotation(notation);
    if (parsed?.organPath) return normalizeOrganPath(parsed.organPath);
  }
  return null;
}

function isHqAppManagerRole(notation: string): boolean {
  return isInternshipAppManager([notation]);
}

export function resolveTerritoryReportScope(effectiveRoles: string[]): TerritoryReportScope {
  if (effectiveRoles.some(isHqAppManagerRole)) {
    return {
      actor: 'hq',
      organPath: 'IR2O2',
      provincePath: null,
      regionPath: null,
      canPickProvince: true,
      canPickRegion: true,
    };
  }

  const organPath = organPathFromRoles(effectiveRoles);
  const scopes = effectiveRoles
    .map((r) => inferRoleScopeFromIamNotation(r))
    .filter((s) => s === 'province' || s === 'region');

  const preferProvince = scopes.includes('province');
  const preferRegion = scopes.includes('region') && !preferProvince;

  if (organPath && orgPathTier(organPath) === 'province') {
    return {
      actor: 'province',
      organPath,
      provincePath: organPath,
      regionPath: null,
      canPickProvince: false,
      canPickRegion: true,
    };
  }

  if (organPath && orgPathTier(organPath) === 'region') {
    return {
      actor: 'region',
      organPath,
      provincePath: provincePathFromOrganPath(organPath),
      regionPath: organPath,
      canPickProvince: false,
      canPickRegion: false,
    };
  }

  if (preferProvince) {
    return {
      actor: 'province',
      organPath,
      provincePath: organPath,
      regionPath: null,
      canPickProvince: false,
      canPickRegion: Boolean(organPath),
    };
  }

  if (preferRegion) {
    return {
      actor: 'region',
      organPath,
      provincePath: organPath ? provincePathFromOrganPath(organPath) : null,
      regionPath: organPath,
      canPickProvince: false,
      canPickRegion: false,
    };
  }

  return {
    actor: 'hq',
    organPath,
    provincePath: null,
    regionPath: null,
    canPickProvince: true,
    canPickRegion: true,
  };
}

export function resolveTerritoryReportModuleId(
  legacyRoute: string,
  effectiveRoles: string[],
): string | null {
  return legacyRouteToModuleId(legacyRoute, effectiveRoles);
}

export function territoryReportModuleAccess(
  legacyRoute: string,
  config: InternshipModuleAccessConfig | null | undefined,
  effectiveRoles: string[],
): {
  moduleId: string | null;
  canView: boolean;
  canWrite: boolean;
  isReadOnly: boolean;
  scope: TerritoryReportScope;
} {
  const scope = resolveTerritoryReportScope(effectiveRoles);
  const moduleId = resolveTerritoryReportModuleId(legacyRoute, effectiveRoles);
  const canView = moduleId ? canViewModule(moduleId, config, effectiveRoles) : true;
  const canWrite = moduleId ? canWriteModule(moduleId, config, effectiveRoles) : false;
  return {
    moduleId,
    canView,
    canWrite,
    isReadOnly: canView && !canWrite,
    scope,
  };
}

export function accessLevelLabel(level: InternshipModuleAccessLevel): string {
  if (level === 'write') return 'ویرایش (مشاهده + تخصیص نقش)';
  if (level === 'read') return 'فقط مشاهده';
  return 'ندارد';
}
