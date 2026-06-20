import type {
  HqInternshipAnalyticsBucket,
  HqInternshipAnalyticsByProvinceRow,
  HqInternshipAnalyticsByRegionRow,
  HqInternshipAnalyticsBySchoolRow,
  HqInternshipAnalyticsReportData,
  HqInternshipAnalyticsTimeBucketRow,
  HqInternshipAnalyticsWorkflowCounts,
} from '../api/hqAnalytics';
import { formatOrganUnitCode, organTerritoryTitle } from './hqOrganUnitDisplay';
import { formatInternshipAnalyticsTimeBucketLabel } from './hqInternshipAnalyticsTimeLabels';

function bucketLabelFa(bucket: HqInternshipAnalyticsBucket): string {
  switch (bucket) {
    case 'day':
      return 'روز';
    case 'week':
      return 'هفته';
    case 'month':
      return 'ماه';
    default:
      return bucket;
  }
}

/** ستون‌های وضعیت غیرهمپوشان — جمع‌شان برابر «درخواست_مجوز» است. */
function workflowStatusExcelColumns(row: HqInternshipAnalyticsWorkflowCounts): Record<string, number> {
  return {
    مجوز_صادرشده: row.issued,
    رد_شده: row.rejected,
    اصلاح_مدیر: row.managerPending,
    بررسی_منطقه: row.regionReview,
    بررسی_استان: row.provinceReview,
    بررسی_ستاد: row.hqReview,
    سایر_مراحل: row.workflowOther,
  };
}

function summaryWorkflowStatusExcelColumns(row: HqInternshipAnalyticsWorkflowCounts): Record<string, number> {
  return workflowStatusExcelColumns(row);
}

export function buildHqInternshipAnalyticsSummaryExcelRow(
  viewData: HqInternshipAnalyticsReportData,
  provinceFilterLabel: string,
): Record<string, string | number> {
  const s = viewData.summary;
  const workflowRow: HqInternshipAnalyticsWorkflowCounts = {
    permitRequests: s.cohortPermitRequests,
    issued: s.issued,
    rejected: s.rejected,
    managerPending: s.managerPending,
    regionReview: s.regionReview,
    provinceReview: s.provinceReview,
    hqReview: s.hqReview,
    workflowOther: s.workflowOther ?? Math.max(
      0,
      s.cohortPermitRequests -
        s.issued -
        s.rejected -
        s.managerPending -
        s.regionReview -
        s.provinceReview -
        s.hqReview,
    ),
    inWorkflow: s.inWorkflow,
  };

  return {
    زمان_تولید: viewData.generatedAt,
    بازه_از: viewData.window.from ?? '—',
    بازه_تا: viewData.window.to ?? '—',
    دوره_تجمیع_زمانی: bucketLabelFa(viewData.window.bucket),
    سال_تحصیلی: viewData.window.academicYear ?? 'همه',
    نوع_دوره: viewData.window.periodType ?? 'همه',
    محل_اجرا: viewData.window.locationScope ?? 'همه',
    جنسیت: viewData.window.studentGender ?? 'همه',
    رشته: viewData.window.majorId ?? 'همه',
    فیلتر_استان: provinceFilterLabel,
    کل_ردیف_در_پنجره: viewData.totalsAllInWindow,
    درخواست_مجوز: s.cohortPermitRequests,
    ...summaryWorkflowStatusExcelColumns(workflowRow),
    پایه_یازدهم: s.grade11,
    پایه_دوازدهم: s.grade12,
    پایه_دهم_و_سایر: (s.grade10 ?? 0) + (s.gradeOther ?? 0),
    شاخه_صنعت: s.branchIndustry,
    شاخه_هنر: s.branchArt,
    شاخه_خدمات: s.branchServices,
    شاخه_کشاورزی: s.branchAgriculture,
    شاخه_نامشخص: s.branchUnknown,
    دوره_ضمن_سال: s.periodDuringYear,
    دوره_تابستان: s.periodSummer,
    محل_داخل_هنرستان: s.locationInside,
    محل_خارج_هنرستان: s.locationOutside,
    جنسیت_دختر: s.genderFemale,
    جنسیت_پسر: s.genderMale,
    جنسیت_مختلط: s.genderBoth,
    جمع_ساعات_دوره: s.totalCourseHours,
    میانگین_ساعت_دوره: s.avgCourseHours,
  };
}

export function buildHqInternshipAnalyticsProvinceExcelRows(
  rows: HqInternshipAnalyticsByProvinceRow[],
): Array<Record<string, string | number>> {
  return rows.map((r) => ({
    استان: organTerritoryTitle(r.provinceName, r.provincePath),
    کد_واحد: formatOrganUnitCode(r.provinceLocalId) ?? '',
    درخواست_مجوز: r.permitRequests,
    ...workflowStatusExcelColumns(r),
    پایه_یازدهم: r.grade11,
    پایه_دوازدهم: r.grade12,
  }));
}

export function buildHqInternshipAnalyticsRegionExcelRows(
  rows: HqInternshipAnalyticsByRegionRow[],
): Array<Record<string, string | number>> {
  return rows.map((r) => ({
    نام_استان: organTerritoryTitle(r.provinceName, r.provincePath ?? undefined),
    کد_استان: formatOrganUnitCode(r.provinceLocalId) ?? '',
    نام_منطقه: organTerritoryTitle(r.regionName, r.regionPath),
    کد_منطقه: formatOrganUnitCode(r.regionLocalId) ?? '',
    درخواست_مجوز: r.permitRequests,
    ...workflowStatusExcelColumns(r),
  }));
}

export function buildHqInternshipAnalyticsSchoolExcelRows(
  rows: HqInternshipAnalyticsBySchoolRow[],
): Array<Record<string, string | number>> {
  return rows.map((r) => ({
    نام_استان: organTerritoryTitle(r.provinceName, r.provincePath ?? undefined),
    کد_استان: formatOrganUnitCode(r.provinceLocalId) ?? '',
    نام_منطقه: organTerritoryTitle(r.regionName, r.regionPath ?? undefined),
    کد_منطقه: formatOrganUnitCode(r.regionLocalId) ?? '',
    نام_مدرسه: organTerritoryTitle(r.schoolName, r.schoolKey),
    کد_مدرسه: formatOrganUnitCode(r.schoolLocalId) ?? '',
    درخواست_مجوز: r.permitRequests,
    ...workflowStatusExcelColumns(r),
  }));
}

export function buildHqInternshipAnalyticsTimeSeriesExcelRows(
  rows: HqInternshipAnalyticsTimeBucketRow[],
  bucket: HqInternshipAnalyticsBucket,
): Array<Record<string, string | number>> {
  return rows.map((r) => ({
    شروع_بازه: r.start,
    برچسب_بازه: formatInternshipAnalyticsTimeBucketLabel(r.start, bucket),
    تعداد: r.permitRequests,
  }));
}

export type HqInternshipAnalyticsDetailTableExcelKind = 'province' | 'region' | 'school';

export type HqInternshipAnalyticsDetailTableExcelRow = {
  title: string;
  unitCode?: string;
  permitRequests: number;
  issued: number;
  rejected: number;
  managerPending?: number;
  regionReview?: number;
  provinceReview?: number;
  hqReview?: number;
  workflowOther?: number;
  inWorkflow: number;
};

function organUnitCodeNumericSortKey(code?: string | null): number {
  const en = String(code ?? '')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .trim();
  const n = Number(en);
  return Number.isFinite(n) ? n : Number.MAX_SAFE_INTEGER;
}

export function sortHqInternshipAnalyticsDetailTableExcelRowsByUnitCode(
  rows: HqInternshipAnalyticsDetailTableExcelRow[],
): HqInternshipAnalyticsDetailTableExcelRow[] {
  return [...rows].sort((a, b) => {
    const byCode = organUnitCodeNumericSortKey(a.unitCode) - organUnitCodeNumericSortKey(b.unitCode);
    if (byCode !== 0) return byCode;
    return a.title.localeCompare(b.title, 'fa');
  });
}

export function buildHqInternshipAnalyticsDetailTableExcelRows(
  rows: HqInternshipAnalyticsDetailTableExcelRow[],
  kind: HqInternshipAnalyticsDetailTableExcelKind,
): Array<Record<string, string | number>> {
  const titleKey = kind === 'province' ? 'استان' : kind === 'region' ? 'منطقه' : 'مدرسه';
  const codeKey = kind === 'school' ? 'کد_مدرسه' : 'کد_واحد';

  return sortHqInternshipAnalyticsDetailTableExcelRowsByUnitCode(rows).map((r, idx) => {
    const issuedPct = r.permitRequests > 0 ? (100 * r.issued) / r.permitRequests : 0;
    return {
      ردیف: idx + 1,
      [titleKey]: r.title,
      [codeKey]: r.unitCode ?? '',
      درخواست_مجوز: r.permitRequests,
      مجوز_صادرشده: r.issued,
      درصد_صادرشده: Number(issuedPct.toFixed(1)),
      رد_شده: r.rejected,
      اصلاح_مدیر: r.managerPending ?? 0,
      بررسی_منطقه: r.regionReview ?? 0,
      بررسی_استان: r.provinceReview ?? 0,
      بررسی_ستاد: r.hqReview ?? 0,
      سایر_مراحل: r.workflowOther ?? 0,
    };
  });
}
