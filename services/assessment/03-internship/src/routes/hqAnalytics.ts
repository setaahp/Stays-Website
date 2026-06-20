/**
 * گزارش تحلیلی مجوز کارآموزی (ستاد / استان / منطقه)
 */
import { Router } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import {
  fetchHqInternshipNationwideTerritoryExport,
  fetchHqInternshipReportAggregates,
  fetchHqInternshipTerritoryBreakdown,
  fetchHqInternshipTimeSeriesBuckets,
  type HqInternshipTerritoryBreakdownLevel,
} from '../lib/hqInternshipAnalyticsAggregate.js';
import { provincePathFromOrgPath, regionPathFromOrgPath } from '../lib/orgPath.js';
import { territoryDisplayTitle } from '../lib/monitoringTerritoryPresentation.js';
import { getSidaMajorLabelsByIds } from '../lib/sidaMajorsRepo.js';
import {
  assertInternshipTerritoryPathsAllowed,
  resolveTerritoryReportScope,
  userCanViewInternshipAnalytics,
} from '../lib/internshipTerritoryReportAccess.js';
import {
  cacheGetOrSet,
  hqInternshipAnalyticsCacheKey,
  hqInternshipNationwideExportCacheKey,
  hqInternshipTerritoryBreakdownCacheKey,
  hqInternshipTimeSeriesCacheKey,
  setHttpCacheHeader,
  shouldBypassHttpCache,
} from '../lib/redisHttpCache/index.js';
import { ttlHqInternshipAnalyticsSeconds } from '../lib/redisHttpCache/ttl.js';

const router = Router();
const BASE_ENTITY_SERVICE = (process.env.BASE_ENTITY_URL || 'http://localhost:4001').replace(/\/+$/, '');

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function gatewayHeaders(req: AuthenticatedRequest): Record<string, string> {
  const h: Record<string, string> = { 'Content-Type': 'application/json' };
  const uid = str(req.headers['x-user-id'] ?? req.user?.id);
  if (uid) h['X-User-Id'] = uid;
  const roles = str(req.headers['x-user-roles']);
  if (roles) h['X-User-Roles'] = roles;
  const auth = str(req.headers.authorization);
  if (auth) h.authorization = auth;
  const cookie = str(req.headers.cookie);
  if (cookie) h.cookie = cookie;
  return h;
}

async function fetchOrganNamesByPathsMap(req: AuthenticatedRequest, paths: string[]): Promise<Record<string, string>> {
  const unique = [...new Set(paths.map((p) => str(p)).filter(Boolean))];
  const out: Record<string, string> = {};
  const chunkSize = 64;
  for (let i = 0; i < unique.length; i += chunkSize) {
    const chunk = unique.slice(i, i + chunkSize);
    try {
      const qs = chunk.map((p) => encodeURIComponent(p)).join(',');
      const url = `${BASE_ENTITY_SERVICE}/api/v1/base-entity/organs/by-paths?paths=${qs}`;
      const res = await fetch(url, { method: 'GET', headers: gatewayHeaders(req), credentials: 'include' as RequestCredentials });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; data?: Record<string, string> };
      if (res.ok && json?.data && typeof json.data === 'object') {
        Object.assign(out, json.data);
      }
    } catch {
      /* optional */
    }
  }
  return out;
}

async function fetchOrganLocalIdsByPathsMap(req: AuthenticatedRequest, paths: string[]): Promise<Record<string, string>> {
  const unique = [...new Set(paths.map((p) => str(p)).filter(Boolean))];
  const out: Record<string, string> = {};
  const chunkSize = 64;
  for (let i = 0; i < unique.length; i += chunkSize) {
    const chunk = unique.slice(i, i + chunkSize);
    try {
      const qs = chunk.map((p) => encodeURIComponent(p)).join(',');
      const url = `${BASE_ENTITY_SERVICE}/api/v1/base-entity/organs/local-ids-by-paths?paths=${qs}`;
      const res = await fetch(url, { method: 'GET', headers: gatewayHeaders(req), credentials: 'include' as RequestCredentials });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; data?: Record<string, string> };
      if (res.ok && json?.data && typeof json.data === 'object') {
        Object.assign(out, json.data);
      }
    } catch {
      /* optional */
    }
  }
  return out;
}

function num(v: unknown): number {
  return Number(v) || 0;
}

function parseInternshipAnalyticsFilters(req: AuthenticatedRequest) {
  const from = str(req.query.from) || null;
  const to = str(req.query.to) || null;
  const academicYear = str(req.query.academicYear) || null;
  const periodTypeRaw = str(req.query.periodType);
  const locationScopeRaw = str(req.query.locationScope);
  const studentGenderRaw = str(req.query.studentGender).toLowerCase();
  const majorId = str(req.query.majorId) || null;
  return {
    from,
    to,
    academicYear,
    periodType: periodTypeRaw === 'summer' || periodTypeRaw === 'during_year' ? periodTypeRaw : null,
    locationScope:
      locationScopeRaw === 'inside_school' || locationScopeRaw === 'outside_school' ? locationScopeRaw : null,
    studentGender:
      studentGenderRaw === 'male' || studentGenderRaw === 'female' || studentGenderRaw === 'both'
        ? studentGenderRaw
        : null,
    majorId,
  };
}

function mapWorkflowCounts(r: Record<string, unknown>) {
  const permitRequests = num(r.n);
  const issued = num(r.issued);
  const rejected = num(r.rejected);
  const managerPending = num(r.manager_pending);
  const regionReview = num(r.region_review);
  const provinceReview = num(r.province_review);
  const hqReview = num(r.hq_review);
  const workflowOther = num(r.workflow_other);
  return {
    permitRequests,
    issued,
    rejected,
    managerPending,
    regionReview,
    provinceReview,
    hqReview,
    workflowOther,
    inWorkflow: regionReview + provinceReview + hqReview + workflowOther,
  };
}

async function mapInternshipTerritoryBreakdownRows(
  req: AuthenticatedRequest,
  level: HqInternshipTerritoryBreakdownLevel,
  rows: Array<Record<string, number | string>>,
) {
  const pathKey = level === 'region' ? 'region_path' : 'school_key';
  const paths = rows.map((r) => str(r[pathKey])).filter((p) => p && p !== 'نامشخص');
  const ancestorPaths = new Set<string>();
  for (const r of rows) {
    const key = str(r[pathKey]);
    if (level === 'region') {
      const pp = provincePathFromOrgPath(key);
      if (pp) ancestorPaths.add(pp);
    } else {
      const pp = provincePathFromOrgPath(key);
      const rp = regionPathFromOrgPath(key);
      if (pp) ancestorPaths.add(pp);
      if (rp) ancestorPaths.add(rp);
    }
  }
  const lookupPaths = [...new Set([...paths, ...ancestorPaths])];
  const [nameByPath, localIdByPath] = await Promise.all([
    fetchOrganNamesByPathsMap(req, lookupPaths),
    fetchOrganLocalIdsByPathsMap(req, lookupPaths),
  ]);

  if (level === 'region') {
    return rows.map((r) => {
      const regionPath = str(r.region_path);
      const provincePath = provincePathFromOrgPath(regionPath);
      const isProvinceDirect = !provincePath || provincePath === regionPath;
      return {
        regionPath,
        regionName: isProvinceDirect
          ? null
          : territoryDisplayTitle(nameByPath[regionPath], '') || null,
        regionLocalId: isProvinceDirect ? null : localIdByPath[regionPath] ?? null,
        provincePath,
        provinceName: provincePath
          ? territoryDisplayTitle(nameByPath[provincePath], '') || null
          : null,
        provinceLocalId: provincePath ? localIdByPath[provincePath] ?? null : null,
        ...mapWorkflowCounts(r as Record<string, unknown>),
      };
    });
  }

  return rows.map((r) => {
    const schoolKey = str(r.school_key);
    const provincePath = provincePathFromOrgPath(schoolKey);
    const regionPath = regionPathFromOrgPath(schoolKey);
    const isProvinceDirect = Boolean(regionPath && provincePath && regionPath === provincePath);
    return {
      schoolKey,
      schoolName: nameByPath[schoolKey] || null,
      schoolLocalId: localIdByPath[schoolKey] ?? null,
      provincePath,
      provinceName: provincePath
        ? territoryDisplayTitle(nameByPath[provincePath], '') || null
        : null,
      provinceLocalId: provincePath ? localIdByPath[provincePath] ?? null : null,
      regionPath,
      regionName:
        regionPath && !isProvinceDirect
          ? territoryDisplayTitle(nameByPath[regionPath], '') || null
          : null,
      regionLocalId:
        regionPath && !isProvinceDirect ? localIdByPath[regionPath] ?? null : null,
      ...mapWorkflowCounts(r as Record<string, unknown>),
    };
  });
}

function requireAnalyticsView(req: AuthenticatedRequest, res: import('express').Response, next: () => void): void {
  if (!req.user?.id) {
    res.status(401).json({ ok: false, message: 'عدم احراز هویت' });
    return;
  }
  if (!userCanViewInternshipAnalytics(req)) {
    res.status(403).json({ ok: false, message: 'دسترسی به گزارش تحلیلی مجوز کارآموزی برای نقش فعال شما فعال نیست' });
    return;
  }
  next();
}

router.get('/analytics/permit-report', requireAnalyticsView, async (req: AuthenticatedRequest, res) => {
  try {
    const filters = parseInternshipAnalyticsFilters(req);
    const { from, to, academicYear, periodType, locationScope, studentGender, majorId } = filters;
    const bucket = str(req.query.bucket).toLowerCase();
    const bucketTrunc =
      bucket === 'month' ? 'month' : bucket === 'week' ? 'week' : bucket === 'day' ? 'day' : 'week';

    const territoryScope = resolveTerritoryReportScope(req);
    const territoryToken = `${territoryScope.actor}:${territoryScope.orgPrefix ?? 'hq'}`;
    const cacheKey = hqInternshipAnalyticsCacheKey({
      from,
      to,
      bucket: bucketTrunc,
      territoryToken,
      academicYear,
      periodType,
      locationScope,
      studentGender,
      majorId,
    });

    const { value: reportData, fromCache } = await cacheGetOrSet(
      cacheKey,
      ttlHqInternshipAnalyticsSeconds(),
      async () => {
        const aggregate = await fetchHqInternshipReportAggregates({
          from,
          to,
          bucketTrunc,
          territoryOrgPrefix: territoryScope.orgPrefix,
          academicYear,
          periodType: periodType === 'summer' || periodType === 'during_year' ? periodType : null,
          locationScope:
            locationScope === 'inside_school' || locationScope === 'outside_school' ? locationScope : null,
          studentGender,
          majorId,
        });

        const s0 = aggregate.summary;

        const paths = aggregate.provinces.map((r) => str(r.province_path)).filter((p) => p && p !== 'نامشخص');
        const organPaths = [...new Set(paths)];

        const [nameByPath, localIdByPath] = await Promise.all([
          fetchOrganNamesByPathsMap(req, organPaths),
          fetchOrganLocalIdsByPathsMap(req, organPaths),
        ]);

        const provGradeMap: Record<string, Record<string, { submitted: number; issued: number; rejected: number }>> = {};
        for (const r of aggregate.provincesByGrade) {
          const key = str(r.province_path);
          if (!provGradeMap[key]) provGradeMap[key] = {};
          const grade = str(r.grade);
          if (!grade || grade === 'OTHER') continue;
          provGradeMap[key][grade] = {
            submitted: num(r.n),
            issued: num(r.issued),
            rejected: num(r.rejected),
          };
        }

        const byProvince = aggregate.provinces.map((r) => ({
          provincePath: str(r.province_path),
          provinceName: nameByPath[str(r.province_path)] || null,
          provinceLocalId: localIdByPath[str(r.province_path)] ?? null,
          ...mapWorkflowCounts(r as Record<string, unknown>),
          grade11: num(r.grade_11),
          grade11Issued: num(r.grade_11_issued),
          grade11Rejected: num(r.grade_11_rejected),
          grade12: num(r.grade_12),
          grade12Issued: num(r.grade_12_issued),
          grade12Rejected: num(r.grade_12_rejected),
          byGrade: provGradeMap[str(r.province_path)] ?? {},
        }));

        const timeBuckets = aggregate.timeBuckets.map((b) => ({
          start: b.bucket_start,
          permitRequests: b.n,
        }));

        const majorIds = aggregate.majors.map((r) => str(r.major_key)).filter((id) => id && id !== 'UNKNOWN');
        const majorLabels = await getSidaMajorLabelsByIds(majorIds);
        const byMajor = aggregate.majors.map((r) => {
          const majorIdKey = str(r.major_key);
          return {
            majorId: majorIdKey,
            majorTitle: majorLabels[majorIdKey] || (/^\d+$/.test(majorIdKey) ? `رشته ${majorIdKey}` : majorIdKey),
            permitRequests: num(r.n),
            issued: num(r.issued),
            rejected: num(r.rejected),
            inWorkflow: num(r.in_workflow),
          };
        });

        const byBranch = aggregate.branches.map((r) => ({
          branchKey: str(r.branch_key) || str(r.branch_label),
          branchTitle: str(r.branch_label) || 'نامشخص',
          permitRequests: num(r.n),
          issued: num(r.issued),
          rejected: num(r.rejected),
          inWorkflow: num(r.in_workflow),
        }));

        const byAcademicYear = aggregate.academicYears.map((r) => ({
          academicYear: str(r.academic_year_key),
          permitRequests: num(r.n),
          issued: num(r.issued),
          rejected: num(r.rejected),
        }));

        const avgCourseHours = Number(s0.avg_course_hours) || 0;
        const totalCourseHours = Number(s0.total_course_hours) || 0;

        return {
          generatedAt: new Date().toISOString(),
          window: { from, to, bucket: bucketTrunc, academicYear, periodType, locationScope, studentGender, majorId },
          totalsAllInWindow: aggregate.totalAll,
          summary: {
            cohortPermitRequests: num(s0.cohort_total),
            issued: num(s0.issued),
            rejected: num(s0.rejected),
            managerPending: num(s0.manager_pending),
            regionReview: num(s0.region_review),
            provinceReview: num(s0.province_review),
            hqReview: num(s0.hq_review),
            workflowOther: num(s0.workflow_other),
            inWorkflow: num(s0.in_workflow),
            grade10: num(s0.grade_10),
            grade11: num(s0.grade_11),
            grade12: num(s0.grade_12),
            gradeOther: num(s0.grade_other),
            branchIndustry: num(s0.branch_industry),
            branchArt: num(s0.branch_art),
            branchServices: num(s0.branch_services),
            branchAgriculture: num(s0.branch_agriculture),
            branchUnknown: num(s0.branch_unknown),
            periodSummer: num(s0.period_summer),
            periodDuringYear: num(s0.period_during_year),
            periodUnknown: num(s0.period_unknown),
            locationInside: num(s0.loc_inside),
            locationOutside: num(s0.loc_outside),
            locationUnknown: num(s0.loc_unknown),
            genderMale: num(s0.gender_male),
            genderFemale: num(s0.gender_female),
            genderBoth: num(s0.gender_both),
            genderUnknown: num(s0.gender_unknown),
            totalCourseHours: Math.round(totalCourseHours),
            avgCourseHours: Math.round(avgCourseHours * 10) / 10,
            withCourseHours: num(s0.with_course_hours),
          },
          byProvince,
          byRegion: [],
          bySchool: [],
          byMajor,
          byBranch,
          byAcademicYear,
          timeBuckets,
          meta: {
            territoryScope,
            notesFa: [
              'جمعیت گزارش: درخواست‌های مجوز ارسال‌شده توسط مدیر هنرستان (submitted_at)',
              'مجوز صادرشده: ردیف‌های دارای tracking_code یا نود پایانی صدور',
              'مناطق و مدارس با انتخاب استان/منطقه یا خروجی اکسل بارگذاری می‌شوند.',
            ],
          },
        };
      },
      { bypass: shouldBypassHttpCache(req) },
    );

    setHttpCacheHeader(res, fromCache);
    res.json({ ok: true, data: reportData });
  } catch (e) {
    console.error('GET /hq/analytics/permit-report:', e);
    res.status(500).json({ ok: false, message: 'خطا در تولید گزارش تحلیلی مجوز کارآموزی' });
  }
});

router.get('/analytics/permit-territory-breakdown', requireAnalyticsView, async (req: AuthenticatedRequest, res) => {
  try {
    const levelRaw = str(req.query.level).toLowerCase();
    const level: HqInternshipTerritoryBreakdownLevel | null =
      levelRaw === 'region' || levelRaw === 'school' ? levelRaw : null;
    if (!level) {
      res.status(400).json({ ok: false, message: 'پارامتر level باید region یا school باشد' });
      return;
    }

    const provincePath = str(req.query.provincePath);
    const regionPath = str(req.query.regionPath);
    const parentOrgPath = level === 'region' ? provincePath : regionPath;
    if (!parentOrgPath) {
      res.status(400).json({
        ok: false,
        message: level === 'region' ? 'provincePath الزامی است' : 'regionPath الزامی است',
      });
      return;
    }

    const access = assertInternshipTerritoryPathsAllowed(req, { provincePath, regionPath });
    if (!access.ok) {
      res.status(access.status).json({ ok: false, message: access.message });
      return;
    }

    const filters = parseInternshipAnalyticsFilters(req);
    const territoryScope = resolveTerritoryReportScope(req);
    const territoryToken = `${territoryScope.actor}:${territoryScope.orgPrefix ?? 'hq'}`;
    const cacheKey = hqInternshipTerritoryBreakdownCacheKey({
      ...filters,
      territoryToken,
      level,
      parentOrgPath,
    });

    const { value: rawRows, fromCache } = await cacheGetOrSet(
      cacheKey,
      ttlHqInternshipAnalyticsSeconds(),
      () =>
        fetchHqInternshipTerritoryBreakdown({
          ...filters,
          level,
          parentOrgPath,
          territoryOrgPrefix: territoryScope.orgPrefix,
        }),
      { bypass: shouldBypassHttpCache(req) },
    );
    setHttpCacheHeader(res, fromCache);

    const rows = await mapInternshipTerritoryBreakdownRows(req, level, rawRows);
    res.json({
      ok: true,
      data: { level, parentOrgPath, rows },
    });
  } catch (e) {
    console.error('GET /hq/analytics/permit-territory-breakdown:', e);
    res.status(500).json({ ok: false, message: 'خطا در بارگذاری آمار منطقه/مدرسه' });
  }
});

router.get('/analytics/permit-time-series', requireAnalyticsView, async (req: AuthenticatedRequest, res) => {
  try {
    const filters = parseInternshipAnalyticsFilters(req);
    const bucket = str(req.query.bucket).toLowerCase();
    const bucketTrunc =
      bucket === 'month' ? 'month' : bucket === 'week' ? 'week' : bucket === 'day' ? 'day' : 'week';
    const provincePath = str(req.query.provincePath);
    if (!provincePath) {
      res.status(400).json({ ok: false, message: 'provincePath الزامی است' });
      return;
    }
    const access = assertInternshipTerritoryPathsAllowed(req, { provincePath });
    if (!access.ok) {
      res.status(access.status).json({ ok: false, message: access.message });
      return;
    }

    const territoryScope = resolveTerritoryReportScope(req);
    const territoryToken = `${territoryScope.actor}:${territoryScope.orgPrefix ?? 'hq'}`;
    const cacheKey = hqInternshipTimeSeriesCacheKey({
      ...filters,
      bucket: bucketTrunc,
      territoryToken,
      provinceOrgPath: provincePath,
    });

    const { value: rawBuckets, fromCache } = await cacheGetOrSet(
      cacheKey,
      ttlHqInternshipAnalyticsSeconds(),
      () =>
        fetchHqInternshipTimeSeriesBuckets({
          ...filters,
          bucketTrunc,
          territoryOrgPrefix: territoryScope.orgPrefix,
          provinceOrgPath: provincePath,
        }),
      { bypass: shouldBypassHttpCache(req) },
    );
    setHttpCacheHeader(res, fromCache);

    const timeBuckets = rawBuckets.map((b) => ({
      start: b.bucket_start,
      permitRequests: num(b.n),
    }));

    res.json({
      ok: true,
      data: {
        provincePath,
        timeBuckets,
        window: { ...filters, bucket: bucketTrunc },
      },
    });
  } catch (e) {
    console.error('GET /hq/analytics/permit-time-series:', e);
    res.status(500).json({ ok: false, message: 'خطا در بارگذاری سری زمانی استان' });
  }
});

router.get('/analytics/permit-nationwide-export', requireAnalyticsView, async (req: AuthenticatedRequest, res) => {
  try {
    const filters = parseInternshipAnalyticsFilters(req);
    const provincePath = str(req.query.provincePath);
    if (provincePath) {
      const access = assertInternshipTerritoryPathsAllowed(req, { provincePath });
      if (!access.ok) {
        res.status(access.status).json({ ok: false, message: access.message });
        return;
      }
    }
    const territoryScope = resolveTerritoryReportScope(req);
    const territoryToken = `${territoryScope.actor}:${territoryScope.orgPrefix ?? 'hq'}`;
    const cacheKey = hqInternshipNationwideExportCacheKey({
      ...filters,
      territoryToken,
      provinceOrgPath: provincePath || null,
    });

    const { value: raw, fromCache } = await cacheGetOrSet(
      cacheKey,
      ttlHqInternshipAnalyticsSeconds(),
      () =>
        fetchHqInternshipNationwideTerritoryExport({
          ...filters,
          territoryOrgPrefix: territoryScope.orgPrefix,
          provinceOrgPath: provincePath || null,
        }),
      { bypass: shouldBypassHttpCache(req) },
    );
    setHttpCacheHeader(res, fromCache);

    const [byRegion, bySchool] = await Promise.all([
      mapInternshipTerritoryBreakdownRows(req, 'region', raw.regions),
      mapInternshipTerritoryBreakdownRows(req, 'school', raw.schools),
    ]);

    res.json({
      ok: true,
      data: {
        byRegion,
        bySchool,
        generatedAt: new Date().toISOString(),
        window: { from: filters.from, to: filters.to },
        meta: { territoryScope },
      },
    });
  } catch (e) {
    console.error('GET /hq/analytics/permit-nationwide-export:', e);
    res.status(500).json({ ok: false, message: 'خطا در بارگذاری آمار سراسری منطقه/مدرسه' });
  }
});

export default router;
