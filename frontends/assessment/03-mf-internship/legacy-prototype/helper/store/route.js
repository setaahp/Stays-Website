/**
 * Complete Routing System
 * Includes route configuration, permissions, and navigation utilities
 */

// ===================== ROUTE CONFIGURATION =====================

/**
 * Route configuration for each user role
 */
const ROUTE_CONFIG = {
  student: [
    'dashboard',
    'requests',
    'notifications',
    'location',
    'reports',
    'experiences',
    'survey',
    'centers',
    'certificate',
    'action-feedback'
  ],

  manager: [
    'dashboard',
    'requests',
    'notifications',
    'location-review',
    'students-directory',
    'classes',
    'hr',
    'reports-review',
    'grades',
    'certificate-issue',
    'centers',
    'internship-places',
    'timing-permission',
    'timing-permission-create',
    'timing-approvals',
    'timing-approvals-detail',
    'workflows/permit-monitoring',
    'workflows/permit-verify',
    'action-feedback'
  ],

  supervisor: [
    'dashboard',
    'requests',
    'notifications',
    'my-classes',
    'reports-review',
    'grade-entry',
    'survey-results',
    'location-verify',
    'internship-places',
    'action-feedback'
  ],

  workshop_expert: [
    'dashboard',
    'requests',
    'notifications',
    'my-classes',
    'reports-review',
    'grade-entry',
    'survey-results',
    'location-verify',
    'internship-places',
    'action-feedback'
  ],

  region_expert: [
    'dashboard',
    'requests',
    'notifications',
    'workflows/hq-analytics',
    'workflows/permit-monitoring',
    'workflows/permit-verify',
    'workflows/hq-users',
    'course-approval',
    'certificate-approve',
    'centers',
    'internship-places',
    'reports-list',
    'timing-approvals',
    'timing-approvals-detail',
    'action-feedback'
  ],

  province_expert: [
    'dashboard',
    'requests',
    'notifications',
    'workflows/hq-analytics',
    'workflows/permit-monitoring',
    'workflows/permit-verify',
    'workflows/hq-users',
    'course-approval',
    'certificate-approve',
    'centers',
    'internship-places',
    'reports-list',
    'timing-approvals',
    'timing-approvals-detail',
    'action-feedback'
  ],

  hq: [
    'dashboard',
    'requests',
    'notifications',
    'hq-settings',
    'workflows/hq-analytics',
    'workflows/permit-monitoring',
    'workflows/permit-verify',
    'workflows/hq-runtime',
    'workflows/hq-impersonate',
    'workflows/hq-role-access',
    'workflows/hq-reset',
    'workflows/hq-users',
    'course-approval',
    'certificate-approve',
    'centers',
    'internship-places',
    'reports-list',
    'timing-approvals',
    'timing-approvals-detail',
    'action-feedback'
  ]
};

/**
 * Route labels (Persian names)
 */
const ROUTE_LABELS = {
  dashboard: 'داشبورد',
  requests: 'مدیریت درخواست‌ها',
  notifications: 'اعلان‌ها',
  location: 'محل کارآموزی',
  reports: 'گزارش‌های روزانه',
  experiences: 'تجربیات',
  survey: 'نظرسنجی',
  centers: 'مراکز کارآموزی',
  'internship-places': 'بانک مکان کارآموزی',
  certificate: 'گواهی',
  'location-review': 'بررسی محل‌ها',
  'students-directory': 'لیست هنرجویان',
  classes: 'مدیریت کلاس‌ها',
  hr: 'مدیریت کاربران',
  'reports-review': 'بررسی گزارش‌ها',
  grades: 'مدیریت نمرات',
  'certificate-issue': 'صدور گواهی',
  'my-classes': 'کلاس‌های من',
  'grade-entry': 'ثبت نمرات',
  'survey-results': 'نتایج نظرسنجی',
  'course-approval': 'تأیید دوره‌ها',
  'certificate-approve': 'تأیید گواهی‌ها',
  'reports-list': 'لیست گزارش‌ها',
  'timing-permission': 'مجوز دوره کاراموزی',
  'timing-permission-create': 'ایجاد پرونده مجوز دوره کاراموزی',
  'timing-approvals': 'تایید مجوز دوره کاراموزی',
  'timing-approvals-detail': 'جزئیات مجوز دوره کاراموزی',
  'hq-settings': 'تنظیمات ستاد',
  'workflows/hq-analytics': 'گزارش تحلیلی مجوز کارآموزی',
  'workflows/permit-monitoring': 'رصد مجوز کارآموزی',
  'workflows/permit-verify': 'راستی‌آزمایی مجوز',
  'workflows/hq-runtime': 'تنظیمات زمان اجرا',
  'workflows/hq-impersonate': 'ورود نمایشی برای تست (پایلوت ستاد)',
  'workflows/hq-role-access': 'مدیریت دسترسی نقش‌ها',
  'workflows/hq-reset': 'ریست فرایند مجوز',
  'workflows/hq-users': 'مدیریت کاربران',
  'location-verify': 'تایید محل کارآموزی',
  'action-feedback': 'نتیجه عملیات'
};

// ===================== PERMISSION UTILITIES =====================

/**
 * Check if a route is accessible for a given role
 * @param {string} role - User role
 * @param {string} route - Route to check
 * @returns {boolean} True if accessible
 */
function isRouteAllowed(role, route, user) {
  var allowed = ROUTE_CONFIG[role]?.includes(route) || false;
  if (!allowed) return false;
  return typeof isRouteLaunched === 'function' ? isRouteLaunched(role, route, user) : true;
}

function getDefaultRouteForRole(role) {
  var routes = ROUTE_CONFIG[role];
  if (Array.isArray(routes) && routes.length > 0) return routes[0];
  return 'dashboard';
}

var IMPLIED_CHILD_ROUTES = {
  'timing-approvals-detail': 'timing-approvals',
  'timing-permission-create': 'timing-permission',
};

function resolveAllowedRoute(role, route, user) {
  var fallback = getDefaultRouteForRole(role);
  if (!route) return fallback;
  if (isRouteAllowed(role, route, user)) return route;
  var parentRoute = IMPLIED_CHILD_ROUTES[route];
  if (
    parentRoute &&
    ROUTE_CONFIG[role] &&
    ROUTE_CONFIG[role].indexOf(route) >= 0 &&
    isRouteAllowed(role, parentRoute, user)
  ) {
    return route;
  }
  return fallback;
}

// ===================== NAVIGATION UTILITIES =====================

/**
 * Parse the current hash route
 * @returns {string} Current route (empty string if none)
 */
function getRouteFromHash() {
  const hash = window.location.hash;
  if (!hash || hash === '#' || hash === '#/') return '';
  var raw = hash.startsWith('#/') ? hash.slice(2) : hash.slice(1);
  var q = raw.indexOf('?');
  return q >= 0 ? raw.slice(0, q) : raw;
}

function getHashQueryParams() {
  const hash = window.location.hash;
  if (!hash || hash === '#' || hash === '#/') return {};
  var raw = hash.startsWith('#/') ? hash.slice(2) : hash.slice(1);
  var q = raw.indexOf('?');
  if (q < 0) return {};
  var out = {};
  raw.slice(q + 1).split('&').forEach(function (part) {
    if (!part) return;
    var eq = part.indexOf('=');
    var key = decodeURIComponent(eq >= 0 ? part.slice(0, eq) : part);
    var val = decodeURIComponent(eq >= 0 ? part.slice(eq + 1) : '');
    if (key) out[key] = val;
  });
  return out;
}

function buildHashRoute(route, queryParams) {
  var path = String(route || '').replace(/\?.*$/, '');
  if (!path) return '';
  if (!queryParams || typeof queryParams !== 'object') return path;
  var keys = Object.keys(queryParams).filter(function (k) {
    return queryParams[k] != null && String(queryParams[k]).trim() !== '';
  });
  if (!keys.length) return path;
  return (
    path +
    '?' +
    keys
      .map(function (k) {
        return encodeURIComponent(k) + '=' + encodeURIComponent(String(queryParams[k]));
      })
      .join('&')
  );
}



