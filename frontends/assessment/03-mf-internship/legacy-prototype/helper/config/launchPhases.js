/**
 * فازبندی لانچ تدریجی سامانه کارورزی.
 * فاز فعال: مجوز دوره کارآموزی (timing_permission)
 *
 * UNLAUNCHED_NAV_VISIBILITY:
 *   - 'dimmed'  → همه آیتم‌ها دیده می‌شوند؛ غیرفعال‌ها کم‌رنگ و غیرقابل کلیک (پیش‌فرض)
 *   - 'hidden'  → غیرفعال‌ها کاملاً مخفی می‌شوند
 */

var HARDCODED_CURRENT_LAUNCH_PHASE = 'timing_permission';
var HARDCODED_UNLAUNCHED_NAV_VISIBILITY = 'dimmed';
var HARDCODED_LAUNCH_DISABLED_HINT = 'به‌زودی — در فاز بعدی فعال می‌شود';

/** مسیرهای فرزند که با فعال بودن مسیر والد باید قابل دسترس باشند (مثلاً جزئیات کارتابل). */
var IMPLIED_LAUNCH_CHILD_ROUTES = {
  'timing-approvals-detail': 'timing-approvals',
  'timing-permission-create': 'timing-permission',
};

/** مسیرهای فعال در فاز جاری — به‌ازای هر نقش (fallback اگر API لود نشده) */
var HARDCODED_LAUNCHED_ROUTES_BY_PHASE = {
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
    region_expert: [
      'dashboard',
      'workflows/permit-monitoring',
      'workflows/permit-verify',
      'timing-approvals',
      'timing-approvals-detail',
      'workflows/hq-users',
      'action-feedback',
    ],
    province_expert: [
      'dashboard',
      'workflows/permit-monitoring',
      'workflows/permit-verify',
      'timing-approvals',
      'timing-approvals-detail',
      'workflows/hq-users',
      'action-feedback',
    ],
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

function readLaunchConfig() {
  try {
    var cfg =
      typeof window !== 'undefined' && window.__INTERNSHIP_LAUNCH_CONFIG__
        ? window.__INTERNSHIP_LAUNCH_CONFIG__
        : null;
    if (cfg && cfg.currentLaunchPhase) return cfg;
  } catch (e) {
    /* noop */
  }
  return {
    currentLaunchPhase: HARDCODED_CURRENT_LAUNCH_PHASE,
    unlaunchedNavVisibility: HARDCODED_UNLAUNCHED_NAV_VISIBILITY,
    launchDisabledHint: HARDCODED_LAUNCH_DISABLED_HINT,
    launchedRoutesByPhase: HARDCODED_LAUNCHED_ROUTES_BY_PHASE,
  };
}

function launchedRoutesForRole(role) {
  var cfg = readLaunchConfig();
  var phaseRoutes = cfg.launchedRoutesByPhase[cfg.currentLaunchPhase];
  if (!phaseRoutes) return ['dashboard'];
  var routes = phaseRoutes[role] || ['dashboard'];
  if (routes.indexOf('*') >= 0) return phaseRoutes[role] || ['dashboard'];
  return routes;
}

function isHqAdminWorkflowRoute(route) {
  return (
    route === 'workflows/hq-impersonate' ||
    route === 'workflows/hq-runtime' ||
    route === 'workflows/hq-role-access' ||
    route === 'workflows/hq-reset' ||
    route === 'workflows/hq-analytics'
  );
}

function isHqAlwaysLaunchedRoute(route) {
  return isHqAdminWorkflowRoute(route) || route === 'workflows/permit-monitoring' || route === 'workflows/permit-verify';
}

function isActiveInternshipAppManager(user) {
  return !!(user && user.__isAppManager && user.role === 'hq');
}

function isRouteLaunched(role, route, user) {
  if (!route) return true;
  if (role === 'hq' && isHqAlwaysLaunchedRoute(route)) return true;
  if (isActiveInternshipAppManager(user) && isHqAdminWorkflowRoute(route)) return true;
  var cfg = readLaunchConfig();
  var phaseRoutes = cfg.launchedRoutesByPhase[cfg.currentLaunchPhase];
  if (!phaseRoutes) return true;
  var routes = phaseRoutes[role] || ['dashboard'];
  if (routes.indexOf('*') >= 0) return true;
  if (routes.indexOf(route) >= 0) return true;
  var parentRoute = IMPLIED_LAUNCH_CHILD_ROUTES[route];
  return !!(parentRoute && routes.indexOf(parentRoute) >= 0);
}

function isNavItemAccessRestricted(role, route, user) {
  if (isHqAdminWorkflowRoute(route)) {
    return !isActiveInternshipAppManager(user);
  }
  return false;
}

/** سایدبار: همه آیتم‌ها — با پرچم launchDisabled برای موارد غیرفعال */
function prepareNavItemsForLaunch(role, items, user) {
  var cfg = readLaunchConfig();
  var visibility = cfg.unlaunchedNavVisibility || HARDCODED_UNLAUNCHED_NAV_VISIBILITY;
  var disabledHint = cfg.launchDisabledHint || HARDCODED_LAUNCH_DISABLED_HINT;
  return (Array.isArray(items) ? items : []).reduce(function (acc, item) {
    if (!item || !item.route) return acc;
    var route = item.route;
    if (isNavItemAccessRestricted(role, route, user)) {
      return acc;
    }
    if (isRouteLaunched(role, route, user)) {
      acc.push(item);
      return acc;
    }
    if (visibility === 'hidden') return acc;
    acc.push(
      Object.assign({}, item, {
        launchDisabled: true,
        launchHint: disabledHint,
      }),
    );
    return acc;
  }, []);
}

/** داشبورد: همه دکمه‌های سریع — غیرفعال‌ها disabled و کم‌رنگ */
function decorateLaunchedQuickActions(role, actions) {
  var cfg = readLaunchConfig();
  var disabledHint = cfg.launchDisabledHint || HARDCODED_LAUNCH_DISABLED_HINT;
  return (Array.isArray(actions) ? actions : []).map(function (action) {
    if (!action) return action;
    if (!action.route || isRouteLaunched(role, action.route)) return action;
    return Object.assign({}, action, {
      disabled: true,
      launchDisabled: true,
      meta: disabledHint,
      onClick: function () {},
    });
  });
}

/** @deprecated — از prepareNavItemsForLaunch استفاده کنید */
function filterLaunchedNavItems(role, items, user) {
  return prepareNavItemsForLaunch(role, items, user);
}

/** @deprecated — از decorateLaunchedQuickActions استفاده کنید */
function filterLaunchedQuickActions(role, actions) {
  return decorateLaunchedQuickActions(role, actions);
}
