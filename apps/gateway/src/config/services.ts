/**
 * پیکربندی پروکسی به سرویس‌های پشت Gateway.
 * همه درخواست‌های /api/v1/* به یک آدرس پایه (مثلاً BFF یا اولین سرویس) هدایت می‌شوند.
 * بعداً می‌توان به ازای هر پیشوند، آدرس سرویس جدا تعریف کرد.
 */
const API_PREFIX = '/api/v1';

/** پیشوندهای مجاز API (برای لاگ و در صورت نیاز اعتبارسنجی). */
export const apiPathPrefixes: string[] = [
  'sso', 'iam', 'base-entity', 'workflow', 'matrix',
  'education', 'classes', 'in-class', 'exams', 'beyond-curriculum',
  'health', 'sports', 'safety', 'maintenance', 'accounting', 'reporting', 'equity',
  'school-hr', 'teacher-development', 'early-childhood', 'school-governance', 'namad',
  'flow-admin', 'flow-runtime', 'flow-monitor', 'internship', 'stays',
].map((p) => `${API_PREFIX}/${p}`);

/** آدرس پایه سرویس‌های پشت Gateway (پیش‌فرض برای سرویس‌هایی که آدرس جدا ندارند). */
export function getServicesBaseUrl(): string {
  const url = process.env.SERVICES_BASE_URL || 'http://localhost:3000';
  return url.replace(/\/+$/, '');
}

/** آدرس سرویس SSO. در صورت تنظیم، مسیر /api/v1/sso به این آدرس پروکسی می‌شود. */
export function getSsoUrl(): string {
  const url = process.env.SSO_URL || 'http://localhost:3002';
  return url.replace(/\/+$/, '');
}

/** آدرس سرویس IAM. مسیر /api/v1/iam به این آدرس پروکسی می‌شود. */
export function getIamUrl(): string {
  const url = process.env.IAM_URL || 'http://localhost:3003';
  return url.replace(/\/+$/, '');
}

/** آدرس سرویس Base Entity. مسیر /api/v1/base-entity به این آدرس پروکسی می‌شود. */
export function getBaseEntityUrl(): string {
  const url = process.env.BASE_ENTITY_URL || 'http://localhost:4001';
  return url.replace(/\/+$/, '');
}

export function getFlowAdminUrl(): string {
  const url = process.env.FLOW_ADMIN_URL || 'http://localhost:4022';
  return url.replace(/\/+$/, '');
}

export function getFlowRuntimeUrl(): string {
  const url = process.env.FLOW_RUNTIME_URL || 'http://localhost:4021';
  return url.replace(/\/+$/, '');
}

export function getFlowMonitorUrl(): string {
  const url = process.env.FLOW_MONITOR_URL || 'http://localhost:4023';
  return url.replace(/\/+$/, '');
}

export function getFlowOrchestratorUrl(): string {
  const url = process.env.FLOW_ORCHESTRATOR_URL || 'http://localhost:4020';
  return url.replace(/\/+$/, '');
}

export function getInternshipUrl(): string {
  const url = process.env.INTERNSHIP_URL || 'http://localhost:4012';
  return url.replace(/\/+$/, '');
}

/** Stays assessment API (standalone JWT auth — not platform SSO). */
export function getStaysUrl(): string {
  const url = process.env.STAYS_URL || 'http://localhost:4013';
  return url.replace(/\/+$/, '');
}

/** بر اساس مسیر درخواست، آدرس سرویس مقصد را برمی‌گرداند. path می‌تواند با یا بدون /api/v1 و با یا بدون اسلش اول باشد. */
export function getTargetForPath(path: string): string {
  const p = path.replace(/^\/api\/v1\/?/, '').replace(/^\//, '') || path; // حذف /api/v1 و اسلش اول
  if (p.startsWith('sso')) return getSsoUrl();
  if (p.startsWith('iam')) return getIamUrl();
  if (p.startsWith('base-entity')) return getBaseEntityUrl();

  if (p.startsWith('flow-admin')) return getFlowAdminUrl();
  if (p.startsWith('flow-runtime')) return getFlowRuntimeUrl();
  if (p.startsWith('flow-monitor')) return getFlowMonitorUrl();
  if (p.startsWith('flow-orchestrator')) return getFlowOrchestratorUrl();
  if (p.startsWith('internship')) return getInternshipUrl();
  if (p.startsWith('stays')) return getStaysUrl();

  return getServicesBaseUrl();
}

export function getApiPrefix(): string {
  return API_PREFIX;
}
