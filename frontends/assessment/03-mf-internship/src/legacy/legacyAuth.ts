/**
 * legacyAuth — bridges the real platform session (SSO/IAM, same as pre-register)
 * into the prototype's store.
 *
 * On boot we read `/sso/me/internship`. If the signed-in user has a real
 * internship role (including general UPRO roles roles.admin / roles.student,
 * same as pre-register), we map it to the prototype role and auto-login.
 */
import { AUTH_ME_URL } from '../api/config';
import { fetchInternshipSessionOrSnapshot } from '../api/sessionSnapshot';
import { getPersonDisplayName, resolveOrganLabels } from '../api/baseEntity';
import { isRemoteModelsBootstrapFresh, markRemoteModelsBootstrapped, clearRemoteModelsBootstrap } from './remoteModelsBootstrap';
import { invalidateTimingCasesCache } from './timingCasesCache';
import { roleKeyFromNotation, ROLE_LABELS, splitOrgPath } from '../roles';

type ProtoApi = {
  Store: any;
  Actions: any;
  ROLES: Record<string, string> | null;
  getDefaultRouteForRole: (role: string) => string;
  resolveAllowedRoute?: (role: string, route: string, user?: unknown) => string;
  getRouteFromHash?: () => string;
} | null;

export type BootstrapFailureReason =
  | 'no_api'
  | 'auth_failed'
  | 'no_roles'
  | 'vocational_required'
  | 'student_eligibility'
  | 'error';

export interface SessionResult {
  mode: 'real' | 'demo';
  role?: string;
  displayName?: string;
  reason?: BootstrapFailureReason | 'exhausted';
}

/** Preference order when the session exposes several internship roles. */
const ROLE_PRIORITY = [
  'hq',
  'province_expert',
  'region_expert',
  'workshop_expert',
  'supervisor',
  'manager',
  'student',
];

function isScopedUproRoleNotation(notation: string): boolean {
  const full = String(notation || '').trim();
  if (!full.includes('@')) return false;
  const br = full.split('@')[0]?.trim().toLowerCase() ?? '';
  return br === 'roles.admin' || br === 'roles.student';
}

function internshipRoleNotationsForBootstrap(rawRoles: string[]): string[] {
  return rawRoles.filter((n) => {
    const full = String(n || '').trim();
    if (!full) return false;
    if (isScopedUproRoleNotation(full)) return true;
    const br = full.split('@')[0]?.trim().toLowerCase() ?? '';
    if (!full.includes('@')) return false;
    return br.includes('internship') || br.startsWith('apps.internship');
  });
}
function pickPreferredRole(roleKeys: string[]): string | null {
  for (const r of ROLE_PRIORITY) {
    if (roleKeys.includes(r)) return r;
  }
  return roleKeys[0] || null;
}

function getApi(): ProtoApi {
  const api = (typeof window !== 'undefined' ? (window as any).__INTERNSHIP__ : null) as ProtoApi;
  return api && api.Store ? api : null;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableReason(reason?: BootstrapFailureReason): boolean {
  return reason === 'no_api' || reason === 'auth_failed' || reason === 'error';
}

function hasExplicitHashRoute(): boolean {
  if (typeof window === 'undefined') return false;
  const hash = window.location.hash;
  return Boolean(hash && hash !== '#' && hash !== '#/');
}

/** Honor the current hash on refresh; fall back to the role default when hash is empty or invalid. */
function resolveInitialLegacyRoute(roleKey: string, api: ProtoApi, user?: unknown): string {
  const defaultRoute = api?.getDefaultRouteForRole(roleKey) || 'dashboard';
  if (!hasExplicitHashRoute()) return defaultRoute;

  const hashRoute =
    typeof api?.getRouteFromHash === 'function'
      ? api.getRouteFromHash()
      : window.location.hash.startsWith('#/')
        ? window.location.hash.slice(2)
        : window.location.hash.slice(1);

  if (!hashRoute) return defaultRoute;

  if (typeof api?.resolveAllowedRoute === 'function') {
    return api.resolveAllowedRoute(roleKey, hashRoute, user);
  }

  return hashRoute;
}

export function isLegacySsoSessionActive(): boolean {
  const api = getApi();
  const currentUser = api?.Store?.get?.()?.currentUser;
  return Boolean(currentUser?.__sso);
}

async function refreshRemoteModels(Store: any, options?: { force?: boolean }): Promise<void> {
  if (options?.force) {
    invalidateTimingCasesCache();
    clearRemoteModelsBootstrap();
  }
  const remoteNames = ['timingPermissions', 'approvalRequests'].filter((name) => {
    const model = Store.getModel?.(name);
    return model?.store === 'remote';
  });
  if (remoteNames.length === 0) return;

  await Promise.all(
    remoteNames.map(async (name) => {
      try {
        await Store.reset(name);
      } catch {
        /* gateway may be unavailable during local demo */
      }
    }),
  );
  markRemoteModelsBootstrapped();
}

/** دادهٔ نمایشی seed — در نشست SSO نباید در آمار داشبورد دیده شود. */
const LEGACY_DEMO_LOCAL_SLICES = [
  'locations',
  'classes',
  'courses',
  'reports',
  'scores',
  'certificates',
  'experiences',
  'approvalHistory',
  'notifications',
] as const;

function clearLegacyDemoLocalData(Store: any, realUser: Record<string, unknown>): void {
  const patch: Record<string, unknown> = { users: [realUser] };
  for (const key of LEGACY_DEMO_LOCAL_SLICES) patch[key] = [];
  Store.update(() => patch);
}

function sameLegacyBootstrapUser(
  existing: Record<string, unknown> | null | undefined,
  next: { id: string; notation: string | null },
): boolean {
  if (!existing?.__sso) return false;
  return (
    String(existing.id || '') === next.id &&
    String(existing.__iamNotation || '') === String(next.notation || '')
  );
}

/** یک تلاش برای اتصال session واقعی به Store legacy */
async function bootstrapRealSessionOnce(options?: { force?: boolean }): Promise<SessionResult> {
  const api = getApi();
  if (!api) return { mode: 'demo', reason: 'no_api' };

  let json: any = null;
  try {
    const session = await fetchInternshipSessionOrSnapshot(
      AUTH_ME_URL,
      undefined,
      options?.force ? 0 : undefined,
    );
    json = session.payload;
  } catch {
    return { mode: 'demo', reason: 'auth_failed' };
  }

  const accessDenied = json?.internshipAccess as { code?: string; message?: string } | null | undefined;
  if (accessDenied?.code === 'INTERNSHIP_VOCATIONAL_SCHOOL_REQUIRED') {
    return { mode: 'demo', reason: 'vocational_required' };
  }
  if (accessDenied?.code === 'INTERNSHIP_STUDENT_ELIGIBILITY_REQUIRED') {
    return { mode: 'demo', reason: 'student_eligibility' };
  }

  try {
    const u = json.user as {
      id?: number | string;
      username?: string;
      displayName?: string;
      roles?: string[];
      activeRole?: string | null;
    };

    const roleNotations = internshipRoleNotationsForBootstrap(
      Array.isArray(u.roles) ? u.roles : [],
    );
    const roleKeys = roleNotations.map(roleKeyFromNotation).filter(Boolean);
    const activeNotation = u.activeRole || null;
    const activeKey = activeNotation ? roleKeyFromNotation(activeNotation) : null;
    const roleKey =
      (activeKey && roleKeys.includes(activeKey) ? activeKey : null) || pickPreferredRole(roleKeys);

    if (!roleKey || !(roleKey in ROLE_LABELS)) return { mode: 'demo', reason: 'no_roles' };

    const usedNotation =
      activeKey === roleKey
        ? activeNotation
        : roleNotations.find((n) => roleKeyFromNotation(n) === roleKey) || null;
    const ssoUserId = String(u.id ?? u.username ?? roleKey);

    const Store = api.Store;
    const existingUser = Store.get?.()?.currentUser as Record<string, unknown> | undefined;
    if (
      !options?.force &&
      sameLegacyBootstrapUser(existingUser, { id: ssoUserId, notation: usedNotation }) &&
      isRemoteModelsBootstrapFresh()
    ) {
      return {
        mode: 'real',
        role: String(existingUser?.role || roleKey),
        displayName: String(existingUser?.name || ''),
      };
    }

    const orgPath = usedNotation ? String(usedNotation).split('@').slice(1).join('@').trim() || null : null;
    const orgParts = splitOrgPath(orgPath);
    const organLabels = await resolveOrganLabels(orgParts.path || orgPath);

    let displayName = String(u.displayName || u.username || ROLE_LABELS[roleKey] || roleKey).trim();
    if (!u.displayName?.trim() && ssoUserId) {
      try {
        const fromEntity = await getPersonDisplayName(ssoUserId);
        if (fromEntity) displayName = fromEntity;
      } catch {
        /* optional enrichment */
      }
    }

    const isAppManager = Boolean(
      usedNotation && String(usedNotation).toLowerCase().includes('app-manager'),
    );

    const realUser = {
      id: ssoUserId,
      row_id: typeof u.id === 'number' ? u.id : null,
      nationalId: u.username || '',
      password: '',
      name: displayName,
      role: roleKey,
      path: orgParts.path || orgPath,
      provincePath: orgParts.provincePath,
      regionPath: orgParts.regionPath,
      province: organLabels.province,
      region: organLabels.region,
      school: organLabels.school,
      __sso: true,
      __iamNotation: usedNotation,
      __isAppManager: isAppManager,
    };

    clearLegacyDemoLocalData(Store, realUser);

    const route = resolveInitialLegacyRoute(roleKey, api, realUser);
    Store.update(() => ({ currentUser: realUser, activeRoute: route }));
    try {
      const hashPath =
        typeof api?.getRouteFromHash === 'function'
          ? api.getRouteFromHash()
          : '';
      // همان مسیر hash (مثلاً timing-approvals-detail?requestId=…) را حفظ کن؛ فقط وقتی مسیر عوض شده hash را عوض کن.
      if (hashPath !== route) {
        const targetHash = `#/${route}`;
        if (window.location.hash !== targetHash) window.location.hash = targetHash;
      }
    } catch {
      /* noop */
    }

    await refreshRemoteModels(Store, { force: Boolean(options?.force) });

    try {
      window.dispatchEvent(new CustomEvent('internship:legacy-session-ready'));
    } catch {
      /* noop */
    }

    return { mode: 'real', role: roleKey, displayName: realUser.name };
  } catch {
    return { mode: 'demo', reason: 'error' };
  }
}

/**
 * Retry bootstrap — برای cold start وقتی gateway/SSO هنوز آماده نیست.
 * در production نباید صفحهٔ ورود دمو دیده شود.
 */
export async function bootstrapRealSessionWithRetry(options?: {
  maxAttempts?: number;
  initialDelayMs?: number;
  maxDelayMs?: number;
}): Promise<SessionResult> {
  const maxAttempts = options?.maxAttempts ?? 30;
  let delay = options?.initialDelayMs ?? 60;
  const maxDelay = options?.maxDelayMs ?? 900;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const result = await bootstrapRealSessionOnce();
    if (result.mode === 'real') return result;
    if (!result.reason || !isRetryableReason(result.reason)) return result;
    if (attempt >= maxAttempts) return { mode: 'demo', reason: result.reason };
    await sleep(delay);
    delay = Math.min(Math.round(delay * 1.35), maxDelay);
  }

  return { mode: 'demo', reason: 'auth_failed' };
}

/** Single attempt — برای سوییچ نقش وقتی Store از قبل آماده است. */
export async function bootstrapRealSession(options?: { force?: boolean }): Promise<SessionResult> {
  return bootstrapRealSessionOnce(options);
}
