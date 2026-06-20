/**
 * فازبندی لانچ تدریجی — قابل ویرایش از بک‌آفیس (جایگزین hardcode در launchPhases.js).
 */
export const INTERNSHIP_LAUNCH_PHASES_CONFIG_KEY = 'hq_internship_launch_phases';

export type InternshipNavVisibility = 'dimmed' | 'hidden';

export type InternshipLaunchPhasesDocument = {
  currentLaunchPhase: string;
  unlaunchedNavVisibility: InternshipNavVisibility;
  launchDisabledHint: string;
  launchedRoutesByPhase: Record<string, Record<string, string[]>>;
  phaseLabels: Record<string, string>;
};

/** مسیرهای HQ که برای مدیر اپ همیشه باید در فاز timing_permission فعال بمانند */
export const HQ_ADMIN_WORKFLOW_ROUTES = [
  'workflows/hq-runtime',
  'workflows/hq-impersonate',
  'workflows/hq-role-access',
  'workflows/hq-reset',
] as const;

/** گزارش تحلیلی — فقط مدیر سیستم ستاد */
export const HQ_ANALYTICS_WORKFLOW_ROUTES = ['workflows/hq-analytics'] as const;

/** رصد مجوز — ستاد / استان / منطقه / مدرسه */
export const PERMIT_MONITORING_WORKFLOW_ROUTES = ['workflows/permit-monitoring'] as const;

/** مسیرهای HQ/territory که باید در فاز timing_permission فعال بمانند */
export const HQ_TERRITORY_WORKFLOW_ROUTES = ['workflows/hq-users'] as const;

function unionRoutes(base: string[], extra: readonly string[]): string[] {
  const seen = new Set(base);
  const out = [...base];
  for (const route of extra) {
    if (!seen.has(route)) {
      seen.add(route);
      out.push(route);
    }
  }
  return out;
}

function ensureHqAdminRoutesInPhase(
  doc: InternshipLaunchPhasesDocument,
  phaseKey: string,
): void {
  const phase = doc.launchedRoutesByPhase[phaseKey];
  if (!phase) return;
  const hq = phase.hq;
  if (Array.isArray(hq) && !hq.includes('*')) {
    phase.hq = unionRoutes(hq, [
      ...HQ_ADMIN_WORKFLOW_ROUTES,
      ...HQ_TERRITORY_WORKFLOW_ROUTES,
      ...HQ_ANALYTICS_WORKFLOW_ROUTES,
      ...PERMIT_MONITORING_WORKFLOW_ROUTES,
    ]);
  }
  for (const role of ['manager', 'province_expert', 'region_expert'] as const) {
    const routes = phase[role];
    if (Array.isArray(routes) && !routes.includes('*')) {
      const extra =
        role === 'manager'
          ? [...PERMIT_MONITORING_WORKFLOW_ROUTES]
          : [...HQ_TERRITORY_WORKFLOW_ROUTES, ...PERMIT_MONITORING_WORKFLOW_ROUTES];
      phase[role] = unionRoutes(routes, extra);
    }
  }
}

/** پیش‌فرض — هم‌تراز با legacy-prototype/helper/config/launchPhases.js */
export const DEFAULT_INTERNSHIP_LAUNCH_PHASES: InternshipLaunchPhasesDocument = {
  currentLaunchPhase: 'timing_permission',
  unlaunchedNavVisibility: 'dimmed',
  launchDisabledHint: 'به‌زودی — در فاز بعدی فعال می‌شود',
  phaseLabels: {
    timing_permission: 'فاز ۱ — مجوز دوره کارآموزی',
    full: 'همهٔ بخش‌ها فعال',
  },
  launchedRoutesByPhase: {
    timing_permission: {
      manager: [
        'dashboard',
        'timing-permission',
        'timing-permission-create',
        'timing-approvals',
        'timing-approvals-detail',
        ...PERMIT_MONITORING_WORKFLOW_ROUTES,
        'action-feedback',
      ],
      region_expert: [
        'dashboard',
        ...PERMIT_MONITORING_WORKFLOW_ROUTES,
        'timing-approvals',
        'timing-approvals-detail',
        ...HQ_TERRITORY_WORKFLOW_ROUTES,
        'action-feedback',
      ],
      province_expert: [
        'dashboard',
        ...PERMIT_MONITORING_WORKFLOW_ROUTES,
        'timing-approvals',
        'timing-approvals-detail',
        ...HQ_TERRITORY_WORKFLOW_ROUTES,
        'action-feedback',
      ],
      hq: [
        'dashboard',
        'timing-approvals',
        'timing-approvals-detail',
        ...HQ_ANALYTICS_WORKFLOW_ROUTES,
        ...PERMIT_MONITORING_WORKFLOW_ROUTES,
        ...HQ_ADMIN_WORKFLOW_ROUTES,
        ...HQ_TERRITORY_WORKFLOW_ROUTES,
        'action-feedback',
      ],
      student: ['dashboard'],
      supervisor: ['dashboard'],
      workshop_expert: ['dashboard'],
    },
    full: {
      manager: ['*'],
      region_expert: ['*'],
      province_expert: ['*'],
      hq: ['*'],
      student: ['*'],
      supervisor: ['*'],
      workshop_expert: ['*'],
    },
  },
};

const ROLE_KEYS = ['manager', 'region_expert', 'province_expert', 'hq', 'student', 'supervisor', 'workshop_expert'] as const;

/** Detail/create routes implied by their parent list routes in launch config. */
export const IMPLIED_LAUNCH_CHILD_ROUTES: Record<string, string> = {
  'timing-approvals-detail': 'timing-approvals',
  'timing-permission-create': 'timing-permission',
};

function normalizeRoutesList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((x) => String(x ?? '').trim()).filter(Boolean);
}

function ensureImplicitChildRoutes(routes: string[]): string[] {
  const out = [...routes];
  const seen = new Set(routes);
  for (const [child, parent] of Object.entries(IMPLIED_LAUNCH_CHILD_ROUTES)) {
    if (seen.has(parent) && !seen.has(child)) {
      out.push(child);
      seen.add(child);
    }
  }
  return out;
}

export function mergeInternshipLaunchPhasesFromDb(raw: unknown): InternshipLaunchPhasesDocument {
  const base = JSON.parse(JSON.stringify(DEFAULT_INTERNSHIP_LAUNCH_PHASES)) as InternshipLaunchPhasesDocument;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
  const src = raw as Partial<InternshipLaunchPhasesDocument>;
  if (typeof src.currentLaunchPhase === 'string' && src.currentLaunchPhase.trim()) {
    base.currentLaunchPhase = src.currentLaunchPhase.trim();
  }
  if (src.unlaunchedNavVisibility === 'hidden' || src.unlaunchedNavVisibility === 'dimmed') {
    base.unlaunchedNavVisibility = src.unlaunchedNavVisibility;
  }
  if (typeof src.launchDisabledHint === 'string') {
    base.launchDisabledHint = src.launchDisabledHint;
  }
  if (src.phaseLabels && typeof src.phaseLabels === 'object') {
    base.phaseLabels = { ...base.phaseLabels, ...src.phaseLabels };
  }
  if (src.launchedRoutesByPhase && typeof src.launchedRoutesByPhase === 'object') {
    for (const [phase, roles] of Object.entries(src.launchedRoutesByPhase)) {
      if (!roles || typeof roles !== 'object') continue;
      base.launchedRoutesByPhase[phase] = base.launchedRoutesByPhase[phase] ?? {};
      for (const role of ROLE_KEYS) {
        const list = (roles as Record<string, unknown>)[role];
        if (list != null) {
          base.launchedRoutesByPhase[phase]![role] = ensureImplicitChildRoutes(normalizeRoutesList(list));
        }
      }
    }
  }
  ensureHqAdminRoutesInPhase(base, 'timing_permission');
  return base;
}

export function validateInternshipLaunchPhasesDocument(doc: InternshipLaunchPhasesDocument): void {
  if (!doc.currentLaunchPhase?.trim()) throw new Error('فاز جاری الزامی است.');
  const phase = doc.launchedRoutesByPhase[doc.currentLaunchPhase];
  if (!phase) throw new Error('فاز جاری در launchedRoutesByPhase تعریف نشده است.');
}

export function isRouteLaunchedInDoc(
  doc: InternshipLaunchPhasesDocument,
  role: string,
  route: string,
): boolean {
  const phase = doc.launchedRoutesByPhase[doc.currentLaunchPhase];
  if (!phase) return true;
  const routes = phase[role] ?? ['dashboard'];
  if (routes.includes('*')) return true;
  if (routes.includes(route)) return true;
  const parentRoute = IMPLIED_LAUNCH_CHILD_ROUTES[route];
  return !!(parentRoute && routes.includes(parentRoute));
}
