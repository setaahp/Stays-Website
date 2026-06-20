import { roleKeyFromNotation } from '../roles';
import { isRouteLaunched } from '../launchPhases';

export const HQ_IMPERSONATE_HASH_ROUTE = 'workflows/hq-impersonate';
export const HQ_RUNTIME_HASH_ROUTE = 'workflows/hq-runtime';
export const HQ_USERS_HASH_ROUTE = 'workflows/hq-users';
export const HQ_RESET_HASH_ROUTE = 'workflows/hq-reset';
export const HQ_ANALYTICS_HASH_ROUTE = 'workflows/hq-analytics';
export const HQ_MONITORING_HASH_ROUTE = 'workflows/permit-monitoring';
export const HQ_PERMIT_VERIFY_HASH_ROUTE = 'workflows/permit-verify';

export function getLegacyRouteFromHash(): string {
  const hash = window.location.hash;
  if (!hash || hash === '#' || hash === '#/') return 'dashboard';
  return hash.startsWith('#/') ? hash.slice(2) : hash.slice(1);
}

export function navigateLegacyHash(route: string): void {
  const normalized = String(route || 'dashboard').replace(/^\/+/, '');
  window.location.hash = `#/${normalized}`;
}

/** پس از ورود نمایشی، به اولین مسیر فعال فاز جاری هدایت می‌شود. */
export function defaultHashAfterImpersonation(roleNotation: string | null | undefined): string {
  const roleKey = roleNotation ? roleKeyFromNotation(roleNotation) : 'manager';
  const candidates: Record<string, string[]> = {
    manager: ['timing-permission', 'timing-approvals', 'dashboard'],
    region_expert: ['timing-approvals', 'dashboard'],
    province_expert: ['timing-approvals', 'dashboard'],
    hq: ['timing-approvals', 'dashboard'],
    student: ['dashboard'],
    supervisor: ['dashboard'],
    workshop_expert: ['dashboard'],
  };
  const list = candidates[roleKey] ?? ['dashboard'];
  return list.find((r) => isRouteLaunched(roleKey, r)) ?? 'dashboard';
}
