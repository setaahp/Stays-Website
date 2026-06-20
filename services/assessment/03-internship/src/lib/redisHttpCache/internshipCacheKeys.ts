import { createHash } from 'node:crypto';
import { redisDelByPrefix, redisDelKeys } from './cache.js';

const HTTP_CACHE_VERSION = 'v1';
const PREFIX = `int:${HTTP_CACHE_VERSION}`;

function hashPart(raw: string): string {
  return createHash('sha256').update(raw).digest('hex').slice(0, 20);
}

function sortedIds(ids: string[]): string {
  return [...new Set(ids.map((id) => String(id ?? '').trim()).filter(Boolean))].sort().join(',');
}

function sortedPaths(paths: string[]): string {
  return [...new Set(paths.map((p) => String(p ?? '').trim()).filter(Boolean))].sort().join(',');
}

export function sidaSchoolCapacityCacheKey(input: {
  schoolId: number;
  timeYearTypeId: number;
  timeDoreTypeId: number;
}): string {
  return `${PREFIX}:sida-capacity:${input.schoolId}:${input.timeYearTypeId}:${input.timeDoreTypeId}`;
}

export function hqInternshipAnalyticsCacheKey(input: {
  from: string | null;
  to: string | null;
  bucket: string;
  territoryToken: string;
  academicYear: string | null;
  periodType: string | null;
  locationScope: string | null;
  studentGender: string | null;
  majorId: string | null;
}): string {
  return `${PREFIX}:hq-analytics:${input.territoryToken}:${input.from ?? ''}:${input.to ?? ''}:${input.bucket}:${input.academicYear ?? ''}:${input.periodType ?? ''}:${input.locationScope ?? ''}:${input.studentGender ?? ''}:${input.majorId ?? ''}`;
}

export function hqInternshipTerritoryBreakdownCacheKey(input: {
  from: string | null;
  to: string | null;
  territoryToken: string;
  academicYear: string | null;
  periodType: string | null;
  locationScope: string | null;
  studentGender: string | null;
  majorId: string | null;
  level: string;
  parentOrgPath: string;
}): string {
  const parent = String(input.parentOrgPath ?? '').trim();
  return `${PREFIX}:hq-analytics-breakdown:${input.territoryToken}:${input.level}:${parent}:${input.from ?? ''}:${input.to ?? ''}:${input.academicYear ?? ''}:${input.periodType ?? ''}:${input.locationScope ?? ''}:${input.studentGender ?? ''}:${input.majorId ?? ''}`;
}

export function hqInternshipTimeSeriesCacheKey(input: {
  from: string | null;
  to: string | null;
  bucket: string;
  territoryToken: string;
  academicYear: string | null;
  periodType: string | null;
  locationScope: string | null;
  studentGender: string | null;
  majorId: string | null;
  provinceOrgPath?: string | null;
}): string {
  const prov = String(input.provinceOrgPath ?? '').trim();
  return `${PREFIX}:hq-analytics-time-series:${input.territoryToken}:${prov}:${input.from ?? ''}:${input.to ?? ''}:${input.bucket}:${input.academicYear ?? ''}:${input.periodType ?? ''}:${input.locationScope ?? ''}:${input.studentGender ?? ''}:${input.majorId ?? ''}`;
}

export function hqInternshipNationwideExportCacheKey(input: {
  from: string | null;
  to: string | null;
  territoryToken: string;
  academicYear: string | null;
  periodType: string | null;
  locationScope: string | null;
  studentGender: string | null;
  majorId: string | null;
  provinceOrgPath?: string | null;
}): string {
  const prov = String(input.provinceOrgPath ?? '').trim();
  return `${PREFIX}:hq-analytics-nationwide:${input.territoryToken}:${prov}:${input.from ?? ''}:${input.to ?? ''}:${input.academicYear ?? ''}:${input.periodType ?? ''}:${input.locationScope ?? ''}:${input.studentGender ?? ''}:${input.majorId ?? ''}`;
}

export function internshipMonitoringSummaryCacheKey(input: {
  actorKey: string;
  provincePath: string;
  regionPath: string;
  schoolKey: string;
}): string {
  return `${PREFIX}:monitor-summary:${input.actorKey}:${input.provincePath}:${input.regionPath}:${input.schoolKey}`;
}

export function internshipMonitoringTerritorySchoolsCacheKey(input: {
  actorKey: string;
  territoryRegionPath: string;
  provincePath: string;
  regionPath: string;
  schoolKey: string;
  page: number;
  pageSize: number;
}): string {
  return `${PREFIX}:monitor-territory-schools:${input.actorKey}:${input.territoryRegionPath}:${input.provincePath}:${input.regionPath}:${input.schoolKey}:${input.page}:${input.pageSize}`;
}

export function internshipMonitoringGeoSchoolsCacheKey(input: {
  actorKey: string;
  provincePath: string;
  regionPath: string;
  q: string;
}): string {
  return `${PREFIX}:monitor-geo-schools:${input.actorKey}:${input.provincePath}:${input.regionPath}:${input.q}`;
}

export function beCellphonesCacheKey(personIds: string[]): string {
  return `${PREFIX}:be-cellphones:${hashPart(sortedIds(personIds))}`;
}

export function bePersonBriefsCacheKey(personIds: string[]): string {
  return `${PREFIX}:be-person-briefs:${hashPart(sortedIds(personIds))}`;
}

export function beSchoolPathsForManagersCacheKey(managerPersonIds: string[]): string {
  return `${PREFIX}:be-manager-school-paths:${hashPart(sortedIds(managerPersonIds))}`;
}

export function beExpertPersonIdsCacheKey(role: string, schoolOrgPath: string): string {
  return `${PREFIX}:be-experts:${role}:${schoolOrgPath}`;
}

export function beOrganLocalIdsCacheKey(paths: string[]): string {
  return `${PREFIX}:be-local-ids:${hashPart(sortedPaths(paths))}`;
}

export function beOrganNamesCacheKey(paths: string[]): string {
  return `${PREFIX}:be-organ-names:${hashPart(sortedPaths(paths))}`;
}

export function vocationalPathCacheKey(path: string): string {
  return `${PREFIX}:vocational-path:${String(path ?? '').trim()}`;
}

export async function invalidateInternshipSidaCapacityCache(schoolId?: number): Promise<void> {
  if (schoolId != null && Number.isFinite(schoolId)) {
    await redisDelByPrefix(`${PREFIX}:sida-capacity:${schoolId}:`);
    return;
  }
  await redisDelByPrefix(`${PREFIX}:sida-capacity:`);
}

export async function invalidateInternshipAnalyticsCaches(): Promise<void> {
  await redisDelByPrefix(`${PREFIX}:hq-analytics:`);
  await redisDelByPrefix(`${PREFIX}:monitor-summary:`);
  await redisDelByPrefix(`${PREFIX}:monitor-territory-schools:`);
  await redisDelByPrefix(`${PREFIX}:monitor-geo-schools:`);
}

export async function invalidateBeLookupCaches(): Promise<void> {
  await redisDelByPrefix(`${PREFIX}:be-`);
}

export async function invalidateVocationalPathCaches(): Promise<void> {
  await redisDelByPrefix(`${PREFIX}:vocational-path:`);
}

export async function invalidateInternshipHttpCaches(): Promise<void> {
  await redisDelByPrefix(`${PREFIX}:`);
}

export async function invalidateInternshipCacheKeys(keys: string[]): Promise<void> {
  await redisDelKeys(keys);
}
