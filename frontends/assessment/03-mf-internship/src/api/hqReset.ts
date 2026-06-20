import { APP_API_BASE } from './config';

const HQ_BASE = `${APP_API_BASE}/hq`;

export type HqInternshipResetCandidatesData = {
  academicYearId: string;
  filters: {
    provincePath: string | null;
    regionPath: string | null;
    schoolCode: string | null;
    kind: 'permits' | 'cases';
  };
  permitRequests: Array<Record<string, unknown>>;
  timingCases: Array<Record<string, unknown>>;
  flowKey: string;
  flowTitleFa: string;
  pagination: {
    limit: number;
    offset: number;
    page: number;
    totalPages: number;
    permitTotal: number;
    caseTotal: number;
    total: number;
  };
};

export const HQ_INTERNSHIP_RESET_PAGE_SIZE = 50;

async function hqJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${HQ_BASE}${path}`, {
    cache: 'no-store',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    ...init,
  });
  const body = (await res.json().catch(() => ({}))) as { ok?: boolean; data?: T; message?: string };
  if (!res.ok || body.ok === false) {
    throw new Error(body.message || res.statusText || 'خطا در ارتباط با سرویس کارورزی');
  }
  return body.data as T;
}

export async function fetchHqInternshipResetCandidates(params: {
  academicYearId?: string;
  provincePath?: string;
  regionPath?: string;
  schoolCode?: string;
  kind?: 'permits' | 'cases';
  limit?: number;
  offset?: number;
}): Promise<HqInternshipResetCandidatesData> {
  const sp = new URLSearchParams();
  if (params.academicYearId) sp.set('academicYearId', params.academicYearId);
  if (params.provincePath) sp.set('provincePath', params.provincePath);
  if (params.regionPath) sp.set('regionPath', params.regionPath);
  if (params.schoolCode) sp.set('schoolCode', params.schoolCode);
  if (params.kind) sp.set('kind', params.kind);
  if (params.limit != null) sp.set('limit', String(params.limit));
  if (params.offset != null) sp.set('offset', String(params.offset));
  const q = sp.toString();
  return hqJson<HqInternshipResetCandidatesData>(`/reset/candidates${q ? `?${q}` : ''}`);
}

export async function hqResetInternshipPermitInstance(instanceId: string): Promise<{ instanceId: string }> {
  return hqJson<{ instanceId: string }>('/reset/permit-instance', {
    method: 'POST',
    body: JSON.stringify({ instanceId }),
  });
}

export async function hqResetInternshipCase(caseId: string): Promise<{ caseId: string; deletedInstances: number }> {
  return hqJson<{ caseId: string; deletedInstances: number }>('/reset/case', {
    method: 'POST',
    body: JSON.stringify({ caseId }),
  });
}

export async function hqResetInternshipCasesBulk(
  caseIds: string[],
): Promise<{ reset: number; failed: Array<{ caseId: string; message: string }> }> {
  return hqJson<{ reset: number; failed: Array<{ caseId: string; message: string }> }>('/reset/cases-bulk', {
    method: 'POST',
    body: JSON.stringify({ caseIds }),
  });
}
