/**
 * پل React → legacy: ماتریس moduleAccess را در window قرار می‌دهد
 * تا سایدبار و AppRouter همان منطق HQ را اعمال کنند.
 */
import { useContext, useEffect, useMemo, useState } from 'react';
import { AuthContext } from '../context/AuthContext';
import { useInternshipPermissions } from '../hooks/useInternshipPermissions';
import {
  canAccessLegacyRoute,
  canWriteModule,
  fallbackLegacyRouteForRole,
  filterNavigationNodesByModuleAccess,
  legacyRouteToModuleId,
  normalizeModuleAccessConfig,
  resolveModuleAccessLevel,
  resolveNavigationModuleId,
  type InternshipModuleAccessConfig,
  type NavItemLike,
} from '../utils/internshipModuleAccess';
import { mergeFlatNavigationWithAccessCatalog } from '../utils/internshipStaffNavigationCatalog';

const READY_EVENT = 'internship:module-access-ready';

type LegacyUser = {
  role?: string;
  __iamNotation?: string;
};

function legacyCurrentUser(): LegacyUser | null {
  const w = window as unknown as {
    __INTERNSHIP__?: { Store?: { get?: () => { currentUser?: LegacyUser } } };
  };
  return w.__INTERNSHIP__?.Store?.get?.()?.currentUser ?? null;
}

function resolveEffectiveRoles(
  authRoles: string[],
  activeRole: string | null,
  appRoles: string[],
): string[] {
  const legacy = legacyCurrentUser();
  if (legacy?.__iamNotation) return [String(legacy.__iamNotation)];
  if (activeRole) return [activeRole];
  if (authRoles.length) return authRoles;
  if (appRoles.length) return appRoles;
  return [];
}

export type InternshipModuleAccessWindowApi = {
  ready: boolean;
  config: InternshipModuleAccessConfig;
  effectiveRoles: string[];
  filterNavItems: (items: NavItemLike[], legacyRoleKey: string) => NavItemLike[];
  canAccessRoute: (route: string, legacyRoleKey: string) => boolean;
  canWriteRoute: (route: string, legacyRoleKey: string) => boolean;
  fallbackRoute: (legacyRoleKey: string) => string;
  moduleIdForRoute: (route: string, legacyRoleKey: string) => string | null;
};

export function InternshipModuleAccessBridge() {
  const auth = useContext(AuthContext);
  const { moduleAccess, permissionsLoading } = useInternshipPermissions();
  const [legacySessionTick, setLegacySessionTick] = useState(0);

  const effectiveRoles = useMemo(
    () => {
      void legacySessionTick;
      return resolveEffectiveRoles(
        auth?.effectiveRoles ?? [],
        auth?.activeRole ?? null,
        auth?.appRoles ?? [],
      );
    },
    [auth?.effectiveRoles, auth?.activeRole, auth?.appRoles, legacySessionTick],
  );

  const config = useMemo(
    () => normalizeModuleAccessConfig(moduleAccess),
    [moduleAccess],
  );

  const permissionsReady = Boolean(auth?.user) && !permissionsLoading && moduleAccess !== null;
  const ready = permissionsReady;

  useEffect(() => {
    const onLegacySessionReady = () => {
      setLegacySessionTick((n) => n + 1);
    };
    window.addEventListener('internship:legacy-session-ready', onLegacySessionReady);
    return () => window.removeEventListener('internship:legacy-session-ready', onLegacySessionReady);
  }, []);

  useEffect(() => {
    const api: InternshipModuleAccessWindowApi = {
      ready,
      config,
      effectiveRoles,
      filterNavItems(items, legacyRoleKey) {
        const merged = mergeFlatNavigationWithAccessCatalog(items, legacyRoleKey);
        const skipFilter = !permissionsReady;
        return filterNavigationNodesByModuleAccess(merged, config, effectiveRoles, {
          legacyRoleKey,
          skipFilter,
        });
      },
      canAccessRoute(route, legacyRoleKey) {
        if (!permissionsReady) return true;
        return canAccessLegacyRoute(route, config, effectiveRoles, legacyRoleKey);
      },
      canWriteRoute(route, legacyRoleKey) {
        if (!permissionsReady) return false;
        const moduleId = legacyRouteToModuleId(route, effectiveRoles, legacyRoleKey);
        if (!moduleId) return true;
        return canWriteModule(moduleId, config, effectiveRoles);
      },
      fallbackRoute(legacyRoleKey) {
        return fallbackLegacyRouteForRole(legacyRoleKey, config, effectiveRoles);
      },
      moduleIdForRoute(route, legacyRoleKey) {
        return legacyRouteToModuleId(route, effectiveRoles, legacyRoleKey);
      },
    };

    (window as unknown as { __INTERNSHIP_MODULE_ACCESS_API__?: InternshipModuleAccessWindowApi }).__INTERNSHIP_MODULE_ACCESS_API__ =
      api;

    window.dispatchEvent(new CustomEvent(READY_EVENT));
  }, [ready, permissionsReady, config, effectiveRoles]);

  return null;
}

export function moduleAccessLevelForNavItem(
  node: NavItemLike,
  legacyRoleKey: string,
): 'none' | 'read' | 'write' | 'unmapped' {
  const api = (window as unknown as { __INTERNSHIP_MODULE_ACCESS_API__?: InternshipModuleAccessWindowApi })
    .__INTERNSHIP_MODULE_ACCESS_API__;
  if (!api?.ready) return 'unmapped';
  const moduleId = resolveNavigationModuleId(node, api.effectiveRoles, legacyRoleKey);
  if (!moduleId) return 'unmapped';
  return resolveModuleAccessLevel(moduleId, api.config, api.effectiveRoles);
}
