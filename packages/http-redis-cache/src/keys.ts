import { redisDelByPrefix, redisDelKeys } from './cache.js';

export const HTTP_CACHE_VERSION = 'v1';

/** form spec — flow-runtime GET /business/forms/:key */
export function formSpecRedisCacheKey(
  workspaceId: string,
  formKey: string,
  opts: { mode?: string; version?: number },
): string {
  const ws = String(workspaceId ?? '').trim();
  const key = String(formKey ?? '').trim();
  const mode = String(opts.mode ?? '').trim().toLowerCase();
  if (mode === 'latest' || mode === 'any') {
    return `fr:${HTTP_CACHE_VERSION}:ws:${ws}:form:${key}:q:latest`;
  }
  if (opts.version != null && Number.isFinite(opts.version)) {
    return `fr:${HTTP_CACHE_VERSION}:ws:${ws}:form:${key}:q:v${opts.version}`;
  }
  return `fr:${HTTP_CACHE_VERSION}:ws:${ws}:form:${key}:q:published`;
}

export function formSpecRedisCacheKeyPrefix(workspaceId: string, formKey: string): string {
  const ws = String(workspaceId ?? '').trim();
  const key = String(formKey ?? '').trim();
  return `fr:${HTTP_CACHE_VERSION}:ws:${ws}:form:${key}:q:`;
}

export async function invalidateFormSpecHttpCache(workspaceId: string, formKey: string): Promise<void> {
  await redisDelByPrefix(formSpecRedisCacheKeyPrefix(workspaceId, formKey));
}

/** flow spec منتشرشده — GET /business/flows/:flowKey/spec */
export function flowSpecRedisCacheKey(workspaceId: string, flowKey: string): string {
  const ws = String(workspaceId ?? '').trim();
  const fk = String(flowKey ?? '').trim();
  return `fr:${HTTP_CACHE_VERSION}:ws:${ws}:flow:${fk}:q:published`;
}

export async function invalidateFlowSpecHttpCache(workspaceId: string, flowKey: string): Promise<void> {
  await redisDelKeys([flowSpecRedisCacheKey(workspaceId, flowKey)]);
}

/** خانوادهٔ دانش‌آموز — GET /persons/prereg-student-family */
export function preregStudentFamilyRedisKey(natcode: string): string {
  const nat = String(natcode ?? '').replace(/\D/g, '');
  return `be:${HTTP_CACHE_VERSION}:prereg-student-family:${nat}`;
}

export async function invalidatePreregStudentFamilyHttpCache(...nationalCodes: string[]): Promise<void> {
  const keys = nationalCodes
    .map((c) => String(c ?? '').replace(/\D/g, ''))
    .filter((nat) => nat.length >= 8)
    .map((nat) => preregStudentFamilyRedisKey(nat));
  await redisDelKeys([...new Set(keys)]);
}

/** لیست آدرس‌های شخص بر اساس کد ملی (ویزارد پستی) */
export function personAddressesByNatRedisKey(natcode: string): string {
  const nat = String(natcode ?? '').replace(/\D/g, '');
  return `be:${HTTP_CACHE_VERSION}:person-addresses-by-nat:${nat}`;
}

export async function invalidatePersonAddressesByNatHttpCache(...nationalCodes: string[]): Promise<void> {
  const keys = nationalCodes
    .map((c) => String(c ?? '').replace(/\D/g, ''))
    .filter((nat) => nat.length >= 8)
    .map((nat) => personAddressesByNatRedisKey(nat));
  await redisDelKeys([...new Set(keys)]);
}

/** پس از هر تغییر person/address مرتبط با پیش‌ثبت‌نام */
export async function invalidatePreregPersonHttpCaches(...nationalCodes: string[]): Promise<void> {
  await invalidatePreregStudentFamilyHttpCache(...nationalCodes);
  await invalidatePersonAddressesByNatHttpCache(...nationalCodes);
}

/** app_config پیش‌ثبت‌نام (policies، grade01، guides) */
export function preregAppConfigRedisKey(configKey: string): string {
  return `sp:${HTTP_CACHE_VERSION}:app-config:${String(configKey ?? '').trim()}`;
}

export async function invalidatePreregAppConfigHttpCache(...configKeys: string[]): Promise<void> {
  const keys = configKeys.map((k) => preregAppConfigRedisKey(k)).filter(Boolean);
  await redisDelKeys([...new Set(keys)]);
}

/** همهٔ configهای پیش‌ثبت‌نام (پس از deploy نادر) */
export async function invalidateAllPreregAppConfigHttpCaches(): Promise<void> {
  await redisDelByPrefix(`sp:${HTTP_CACHE_VERSION}:app-config:`);
}

/** GET /organs/hierarchy */
export function organHierarchyRedisKey(query: {
  parentPath?: string;
  userPath?: string;
  userLevel?: string;
}): string {
  const parentPath = String(query.parentPath ?? '').trim();
  const userPath = String(query.userPath ?? '').trim();
  const userLevel = String(query.userLevel ?? '').trim();
  const effectivePath =
    parentPath ||
    userPath ||
    (userLevel === 'hq' || userLevel === '0' ? 'IR2O2' : '');
  return `be:${HTTP_CACHE_VERSION}:org-hierarchy:${effectivePath}:${userLevel}`;
}

export async function invalidateOrganHierarchyHttpCache(): Promise<void> {
  await redisDelByPrefix(`be:${HTTP_CACHE_VERSION}:org-hierarchy:`);
}

/** GET /cases/parent/available-schools — fingerprint از پارامترهای لیست (بدون userId) */
export function parentAvailableSchoolsRedisKey(fingerprint: string): string {
  const fp = String(fingerprint ?? '').trim();
  return `sp:${HTTP_CACHE_VERSION}:parent-schools:${fp}`;
}

export async function invalidateParentAvailableSchoolsHttpCache(): Promise<void> {
  await redisDelByPrefix(`sp:${HTTP_CACHE_VERSION}:parent-schools:`);
}
