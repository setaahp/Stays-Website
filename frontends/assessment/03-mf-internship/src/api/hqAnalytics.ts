import { APP_API_BASE } from './config';

export type HqInternshipAnalyticsBucket = 'day' | 'week' | 'month';

export type HqInternshipAnalyticsSummary = {
  cohortPermitRequests: number;
  issued: number;
  rejected: number;
  managerPending: number;
  regionReview: number;
  provinceReview: number;
  hqReview: number;
  workflowOther: number;
  inWorkflow: number;
  grade10: number;
  grade11: number;
  grade12: number;
  gradeOther: number;
  branchIndustry: number;
  branchArt: number;
  branchServices: number;
  branchAgriculture: number;
  branchUnknown: number;
  periodSummer: number;
  periodDuringYear: number;
  periodUnknown: number;
  locationInside: number;
  locationOutside: number;
  locationUnknown: number;
  genderMale: number;
  genderFemale: number;
  genderBoth: number;
  genderUnknown: number;
  totalCourseHours: number;
  avgCourseHours: number;
  withCourseHours: number;
};

export type HqInternshipAnalyticsByBranchRow = {
  branchKey: string;
  branchTitle: string;
  permitRequests: number;
  issued: number;
  rejected: number;
  inWorkflow: number;
};

export type HqInternshipAnalyticsByAcademicYearRow = {
  academicYear: string;
  permitRequests: number;
  issued: number;
  rejected: number;
};

export type HqInternshipAnalyticsByMajorRow = {
  majorId: string;
  majorTitle: string;
  permitRequests: number;
  issued: number;
  rejected: number;
  inWorkflow: number;
};

export type HqInternshipAnalyticsWorkflowCounts = {
  permitRequests: number;
  issued: number;
  rejected: number;
  managerPending: number;
  regionReview: number;
  provinceReview: number;
  hqReview: number;
  workflowOther: number;
  inWorkflow: number;
};

export type HqInternshipAnalyticsByProvinceRow = HqInternshipAnalyticsWorkflowCounts & {
  provincePath: string;
  provinceName: string | null;
  provinceLocalId: string | null;
  grade11: number;
  grade11Issued: number;
  grade11Rejected: number;
  grade12: number;
  grade12Issued: number;
  grade12Rejected: number;
  byGrade: Record<string, { submitted: number; issued: number; rejected: number }>;
};

export type HqInternshipAnalyticsByRegionRow = HqInternshipAnalyticsWorkflowCounts & {
  regionPath: string;
  regionName: string | null;
  regionLocalId: string | null;
  provincePath?: string | null;
  provinceName?: string | null;
  provinceLocalId?: string | null;
};

export type HqInternshipAnalyticsBySchoolRow = HqInternshipAnalyticsWorkflowCounts & {
  schoolKey: string;
  schoolName: string | null;
  schoolLocalId: string | null;
  provincePath?: string | null;
  provinceName?: string | null;
  provinceLocalId?: string | null;
  regionPath?: string | null;
  regionName?: string | null;
  regionLocalId?: string | null;
};

export type HqInternshipAnalyticsTimeBucketRow = {
  start: string;
  permitRequests: number;
};

export type HqInternshipAnalyticsReportData = {
  generatedAt: string;
  window: {
    from: string | null;
    to: string | null;
    bucket: HqInternshipAnalyticsBucket;
    academicYear: string | null;
    periodType: string | null;
    locationScope: string | null;
    studentGender: string | null;
    majorId: string | null;
  };
  totalsAllInWindow: number;
  summary: HqInternshipAnalyticsSummary;
  byProvince: HqInternshipAnalyticsByProvinceRow[];
  byRegion: HqInternshipAnalyticsByRegionRow[];
  bySchool: HqInternshipAnalyticsBySchoolRow[];
  byMajor: HqInternshipAnalyticsByMajorRow[];
  byBranch: HqInternshipAnalyticsByBranchRow[];
  byAcademicYear: HqInternshipAnalyticsByAcademicYearRow[];
  timeBuckets: HqInternshipAnalyticsTimeBucketRow[];
  meta: {
    territoryScope: {
      actor: 'hq' | 'province' | 'region';
      orgPrefix: string | null;
      provincePath: string | null;
      regionPath: string | null;
    };
    notesFa: string[];
  };
};

export type HqInternshipProvinceMapMetricRow = {
  provincePath: string;
  provinceName: string | null;
  provinceLocalId: string | null;
  permitRequests: number;
  issued: number;
  rejected: number;
  inWorkflow: number;
  managerPending: number;
  grade11: number;
  grade11Issued: number;
  grade11Rejected: number;
  grade12: number;
  grade12Issued: number;
  grade12Rejected: number;
};

export async function fetchHqInternshipAnalyticsReport(params: {
  from?: string | null;
  to?: string | null;
  bucket?: HqInternshipAnalyticsBucket;
  academicYear?: string | null;
  periodType?: string | null;
  locationScope?: string | null;
  studentGender?: string | null;
  majorId?: string | null;
}): Promise<HqInternshipAnalyticsReportData> {
  const sp = new URLSearchParams();
  if (params.from) sp.set('from', params.from);
  if (params.to) sp.set('to', params.to);
  if (params.bucket) sp.set('bucket', params.bucket);
  if (params.academicYear) sp.set('academicYear', params.academicYear);
  if (params.periodType) sp.set('periodType', params.periodType);
  if (params.locationScope) sp.set('locationScope', params.locationScope);
  if (params.studentGender) sp.set('studentGender', params.studentGender);
  if (params.majorId) sp.set('majorId', params.majorId);
  const q = sp.toString();
  const url = `${APP_API_BASE}/hq/analytics/permit-report${q ? `?${q}` : ''}`;
  const timeoutMs = 60_000;
  const raw = await Promise.race([
    fetch(url, { method: 'GET', credentials: 'include', cache: 'no-store' }).then(async (res) => {
      const body = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        data?: HqInternshipAnalyticsReportData;
        message?: string;
      };
      if (!res.ok || body.ok === false) {
        throw new Error(body.message || res.statusText || 'گزارش تحلیلی دریافت نشد');
      }
      return body;
    }),
    new Promise<never>((_, reject) => {
      setTimeout(
        () => reject(new Error('زمان انتظار برای گزارش تحلیلی به پایان رسید؛ سرویس کارورزی را بررسی کنید.')),
        timeoutMs,
      );
    }),
  ]);
  if (!raw?.data) throw new Error('گزارش تحلیلی دریافت نشد');
  return raw.data;
}

export type HqInternshipAnalyticsTerritoryBreakdownLevel = 'region' | 'school';

export type HqInternshipAnalyticsNationwideExportData = {
  byRegion: HqInternshipAnalyticsByRegionRow[];
  bySchool: HqInternshipAnalyticsBySchoolRow[];
  generatedAt: string;
  window: { from: string | null; to: string | null };
};

function appendHqInternshipAnalyticsFilterParams(
  sp: URLSearchParams,
  params: {
    from?: string | null;
    to?: string | null;
    academicYear?: string | null;
    periodType?: string | null;
    locationScope?: string | null;
    studentGender?: string | null;
    majorId?: string | null;
  },
): void {
  if (params.from) sp.set('from', params.from);
  if (params.to) sp.set('to', params.to);
  if (params.academicYear) sp.set('academicYear', params.academicYear);
  if (params.periodType) sp.set('periodType', params.periodType);
  if (params.locationScope) sp.set('locationScope', params.locationScope);
  if (params.studentGender) sp.set('studentGender', params.studentGender);
  if (params.majorId) sp.set('majorId', params.majorId);
}

export async function fetchHqInternshipAnalyticsTerritoryBreakdown(params: {
  level: 'region';
  provincePath: string;
  from?: string | null;
  to?: string | null;
  academicYear?: string | null;
  periodType?: string | null;
  locationScope?: string | null;
  studentGender?: string | null;
  majorId?: string | null;
}): Promise<HqInternshipAnalyticsByRegionRow[]>;
export async function fetchHqInternshipAnalyticsTerritoryBreakdown(params: {
  level: 'school';
  regionPath: string;
  from?: string | null;
  to?: string | null;
  academicYear?: string | null;
  periodType?: string | null;
  locationScope?: string | null;
  studentGender?: string | null;
  majorId?: string | null;
}): Promise<HqInternshipAnalyticsBySchoolRow[]>;
export async function fetchHqInternshipAnalyticsTerritoryBreakdown(params: {
  level: HqInternshipAnalyticsTerritoryBreakdownLevel;
  provincePath?: string;
  regionPath?: string;
  from?: string | null;
  to?: string | null;
  academicYear?: string | null;
  periodType?: string | null;
  locationScope?: string | null;
  studentGender?: string | null;
  majorId?: string | null;
}): Promise<HqInternshipAnalyticsByRegionRow[] | HqInternshipAnalyticsBySchoolRow[]> {
  const sp = new URLSearchParams();
  sp.set('level', params.level);
  if (params.level === 'region') {
    if (!params.provincePath) throw new Error('provincePath الزامی است');
    sp.set('provincePath', params.provincePath);
  } else {
    if (!params.regionPath) throw new Error('regionPath الزامی است');
    sp.set('regionPath', params.regionPath);
  }
  appendHqInternshipAnalyticsFilterParams(sp, params);
  const q = sp.toString();
  const url = `${APP_API_BASE}/hq/analytics/permit-territory-breakdown${q ? `?${q}` : ''}`;
  const raw = await fetch(url, { method: 'GET', credentials: 'include', cache: 'no-store' }).then(async (res) => {
    const body = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      data?: { rows?: HqInternshipAnalyticsByRegionRow[] | HqInternshipAnalyticsBySchoolRow[] };
      message?: string;
    };
    if (!res.ok || body.ok === false) {
      throw new Error(body.message || res.statusText || 'آمار منطقه/مدرسه دریافت نشد');
    }
    return body;
  });
  if (!raw?.data?.rows) throw new Error('آمار منطقه/مدرسه دریافت نشد');
  return raw.data.rows;
}

export async function fetchHqInternshipAnalyticsProvinceTimeSeries(params: {
  provincePath: string;
  from?: string | null;
  to?: string | null;
  bucket?: HqInternshipAnalyticsBucket;
  academicYear?: string | null;
  periodType?: string | null;
  locationScope?: string | null;
  studentGender?: string | null;
  majorId?: string | null;
}): Promise<HqInternshipAnalyticsTimeBucketRow[]> {
  const sp = new URLSearchParams();
  sp.set('provincePath', params.provincePath);
  appendHqInternshipAnalyticsFilterParams(sp, params);
  if (params.bucket) sp.set('bucket', params.bucket);
  const q = sp.toString();
  const url = `${APP_API_BASE}/hq/analytics/permit-time-series${q ? `?${q}` : ''}`;
  const raw = await fetch(url, { method: 'GET', credentials: 'include', cache: 'no-store' }).then(async (res) => {
    const body = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      data?: { timeBuckets?: HqInternshipAnalyticsTimeBucketRow[] };
      message?: string;
    };
    if (!res.ok || body.ok === false) {
      throw new Error(body.message || res.statusText || 'سری زمانی استان دریافت نشد');
    }
    return body;
  });
  if (!raw?.data?.timeBuckets) {
    throw new Error(typeof raw?.message === 'string' ? raw.message : 'سری زمانی استان دریافت نشد');
  }
  return raw.data.timeBuckets;
}

export async function fetchHqInternshipAnalyticsNationwideExport(params: {
  from?: string | null;
  to?: string | null;
  academicYear?: string | null;
  periodType?: string | null;
  locationScope?: string | null;
  studentGender?: string | null;
  majorId?: string | null;
  /** فیلتر UI — فقط مناطق/مدارس همین استان */
  provincePath?: string | null;
}): Promise<HqInternshipAnalyticsNationwideExportData> {
  const sp = new URLSearchParams();
  appendHqInternshipAnalyticsFilterParams(sp, params);
  if (params.provincePath) sp.set('provincePath', params.provincePath);
  const q = sp.toString();
  const url = `${APP_API_BASE}/hq/analytics/permit-nationwide-export${q ? `?${q}` : ''}`;
  const timeoutMs = 180_000;
  const raw = await Promise.race([
    fetch(url, { method: 'GET', credentials: 'include', cache: 'no-store' }).then(async (res) => {
      const body = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        data?: HqInternshipAnalyticsNationwideExportData;
        message?: string;
      };
      if (!res.ok || body.ok === false) {
        throw new Error(body.message || res.statusText || 'آمار سراسری منطقه/مدرسه دریافت نشد');
      }
      return body;
    }),
    new Promise<never>((_, reject) => {
      setTimeout(
        () =>
          reject(
            new Error(
              'زمان انتظار برای دریافت آمار مناطق و مدارس به پایان رسید؛ دوباره تلاش کنید یا فیلترها را محدود کنید.',
            ),
          ),
        timeoutMs,
      );
    }),
  ]);
  if (!raw?.data) throw new Error('آمار سراسری منطقه/مدرسه دریافت نشد');
  return raw.data;
}
