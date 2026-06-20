/**
 * فازبندی لانچ تدریجی — هم‌تراز با legacy-prototype/helper/config/launchPhases.js
 */

export const CURRENT_LAUNCH_PHASE = 'timing_permission' as const;

/** Child hash routes that must stay reachable when their parent list route is launched. */
export const IMPLIED_LAUNCH_CHILD_ROUTES: Record<string, string> = {
  'timing-approvals-detail': 'timing-approvals',
  'timing-permission-create': 'timing-permission',
};

/** 'dimmed' = کم‌رنگ و غیرفعال | 'hidden' = مخفی */
export const UNLAUNCHED_NAV_VISIBILITY = 'dimmed' as const;

const LAUNCHED_ROUTES_BY_PHASE: Record<string, Record<string, string[]>> = {
  timing_permission: {
    manager: [
      'dashboard',
      'timing-permission',
      'timing-permission-create',
      'timing-approvals',
      'timing-approvals-detail',
      'workflows/permit-monitoring',
      'workflows/permit-verify',
      'action-feedback',
    ],
    region_expert: ['dashboard', 'workflows/permit-monitoring', 'workflows/permit-verify', 'timing-approvals', 'timing-approvals-detail', 'workflows/hq-users', 'action-feedback'],
    province_expert: ['dashboard', 'workflows/permit-monitoring', 'workflows/permit-verify', 'timing-approvals', 'timing-approvals-detail', 'workflows/hq-users', 'action-feedback'],
    hq: [
      'dashboard',
      'timing-approvals',
      'timing-approvals-detail',
      'workflows/hq-analytics',
      'workflows/permit-monitoring',
      'workflows/permit-verify',
      'workflows/hq-runtime',
      'workflows/hq-impersonate',
      'workflows/hq-role-access',
      'workflows/hq-reset',
      'workflows/hq-users',
      'action-feedback',
    ],
    student: ['dashboard'],
    supervisor: ['dashboard'],
    workshop_expert: ['dashboard'],
  },
};

export function launchedRoutesForRole(roleKey: string): string[] {
  const phaseRoutes = LAUNCHED_ROUTES_BY_PHASE[CURRENT_LAUNCH_PHASE];
  return phaseRoutes?.[roleKey] ?? ['dashboard'];
}

export function isRouteLaunched(roleKey: string, route: string): boolean {
  const routes = launchedRoutesForRole(roleKey);
  if (routes.includes(route)) return true;
  const parentRoute = IMPLIED_LAUNCH_CHILD_ROUTES[route];
  return !!(parentRoute && routes.includes(parentRoute));
}

export interface LaunchNavItem {
  path: string;
  label: string;
  icon: string;
  launchDisabled?: boolean;
  launchHint?: string;
}

export function sortNavItemsActiveFirst<T extends { launchDisabled?: boolean }>(items: T[]): T[] {
  const active: T[] = [];
  const disabled: T[] = [];
  for (const item of items) {
    if (item.launchDisabled) disabled.push(item);
    else active.push(item);
  }
  return [...active, ...disabled];
}

export function decorateNavItemsForLaunch(roleKey: string, items: LaunchNavItem[]): LaunchNavItem[] {
  const visibility = UNLAUNCHED_NAV_VISIBILITY;
  const result = items.reduce<LaunchNavItem[]>((acc, item) => {
    const routeKey = item.path.replace(/^\//, '');
    if (isRouteLaunched(roleKey, routeKey)) {
      acc.push(item);
      return acc;
    }
    if (visibility === 'hidden') return acc;
    acc.push({
      ...item,
      launchDisabled: true,
      launchHint: 'به‌زودی — در فاز بعدی فعال می‌شود',
    });
    return acc;
  }, []);
  return sortNavItemsActiveFirst(result);
}
