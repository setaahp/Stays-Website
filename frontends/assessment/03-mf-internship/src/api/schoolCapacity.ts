import { APP_API_BASE } from './config';

export interface SchoolMajorRow {
  majorId: string;
  capacity: number;
}

export interface SchoolCapacityData {
  schoolId: string;
  orgPath: string;
  timeYearTypeId: number;
  timeDoreTypeId: number;
  periodType: string;
  academicYear: string;
  majorsByGrade: Record<string, SchoolMajorRow[]>;
  majorLabels?: Record<string, string>;
  schoolTitle?: string | null;
  stageTypeTitle?: string | null;
  timeDoreTypeTitle?: string | null;
  capacitySource?: 'sida' | 'sida_dev_fallback' | 'sida_summer_from_during_year';
}

const SCHOOL_CAPACITY_TTL_MS = 120_000;
const schoolCapacityCache = new Map<string, { at: number; data: SchoolCapacityData }>();
const schoolCapacityInflight = new Map<string, Promise<SchoolCapacityData>>();

function schoolCapacityCacheKey(opts: {
  periodType: string;
  academicYear?: string;
  schoolScope?: string;
}): string {
  const scope = String(opts.schoolScope ?? '').trim() || '*';
  return `${scope}|${opts.periodType}|${opts.academicYear ?? ''}`;
}

export function clearSchoolCapacityCache(): void {
  schoolCapacityCache.clear();
  schoolCapacityInflight.clear();
}

export async function fetchSchoolCapacity(opts: {
  periodType: string;
  academicYear?: string;
  schoolScope?: string;
}): Promise<SchoolCapacityData> {
  const key = schoolCapacityCacheKey(opts);
  const hit = schoolCapacityCache.get(key);
  if (hit && Date.now() - hit.at < SCHOOL_CAPACITY_TTL_MS) return hit.data;

  const inflight = schoolCapacityInflight.get(key);
  if (inflight) return inflight;

  const promise = (async () => {
    const qs = new URLSearchParams();
    qs.set('periodType', opts.periodType);
    if (opts.academicYear) qs.set('academicYear', opts.academicYear);
    const res = await fetch(`${APP_API_BASE}/school-capacity?${qs}`, {
      credentials: 'include',
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });
    const body = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      data?: SchoolCapacityData;
      message?: string;
    };
    if (!res.ok || body.ok === false) {
      throw new Error(body.message || 'خطا در دریافت رشته‌های مدرسه');
    }
    const data = body.data as SchoolCapacityData;
    schoolCapacityCache.set(key, { at: Date.now(), data });
    return data;
  })().finally(() => {
    schoolCapacityInflight.delete(key);
  });

  schoolCapacityInflight.set(key, promise);
  return promise;
}
