import { APP_API_BASE } from './config';

export type InternshipMonitoringScopeDto = {
  actor: 'hq' | 'region_tree' | 'school';
  orgToken: string | null;
  orgTokenName?: string | null;
  orgTokenLocalId?: string | null;
  canGeoFilter: boolean;
  allowSchoolCodeLookup: boolean;
};

export type InternshipMonitoringTerritoryTree = {
  provincePath: string;
  provinceName?: string | null;
  provinceLocalId?: string | null;
  total: number;
  byStatus: Record<string, number>;
  regions: Array<{
    regionPath: string;
    regionName?: string | null;
    regionLocalId?: string | null;
    total: number;
    byStatus: Record<string, number>;
    schoolCount?: number;
    schools: Array<{
      schoolKey: string;
      schoolName?: string | null;
      schoolLocalId?: string | null;
      total: number;
      byStatus: Record<string, number>;
    }>;
  }>;
};

export type InternshipMonitoringSummaryData = {
  generatedAt: string;
  scope: InternshipMonitoringScopeDto;
  permitCases: {
    totals: { submitted: number; byStatus: Record<string, number> };
    byProvince: InternshipMonitoringTerritoryTree[];
  };
};

export type InternshipMonitoringCaseRow = {
  instanceId: string;
  flowKey: string;
  status: string;
  currentNode: string | null;
  submittedAt: string | null;
  updatedAt: string;
  trackingCode: string | null;
  caseId: string | null;
  itemId: string | null;
  caseTitle: string | null;
  schoolName: string | null;
  schoolKey: string;
  schoolLocalId: string | null;
  provinceName?: string | null;
  regionName?: string | null;
  schoolStageTypeLabel?: string | null;
  grade: string | null;
  major: string | null;
  majorBranch: string | null;
  planTitle: string | null;
  academicYear: string | null;
  periodType: string | null;
  locationScope: string | null;
  courseRoute: string | null;
  regionDecision: string | null;
  provinceDecision: string | null;
  hqDecision: string | null;
  issuedAt: string | null;
};

export type InternshipMonitoringLookupOutcome = 'found' | 'not_found' | 'outside_scope';

export type InternshipMonitoringCaseDetail = {
  instanceId: string;
  flowKey: string;
  status: string;
  currentNode: string | null;
  submittedAt: string | null;
  updatedAt: string | null;
  createdAt: string | null;
  trackingCode: string | null;
  issuedAt: string | null;
  caseId: string | null;
  itemId: string | null;
  participants?: InternshipMonitoringParticipants;
  actionHistory?: InternshipMonitoringActionHistoryRow[];
  formData: Record<string, unknown>;
  periodType: string | null;
  locationScope: string | null;
  courseRoute: string | null;
  summary: {
    caseTitle: unknown;
    schoolName: unknown;
    schoolLocalId: unknown;
    schoolOrgPath: unknown;
    provinceName: unknown;
    regionName: unknown;
    schoolStageTypeLabel: unknown;
    grade: unknown;
    major: unknown;
    majorBranch: unknown;
    planTitle: unknown;
    academicYear: unknown;
  };
  decisions: {
    region: { decision: string | null; comment: string | null; decidedAt: string | null };
    province: { decision: string | null; comment: string | null; decidedAt: string | null };
    hq: { decision: string | null; comment: string | null; decidedAt: string | null };
  };
};

export type InternshipMonitoringFlowTimelineData = {
  instanceId: string;
  source: 'flow_internal' | 'domain_events' | 'unavailable';
  flowKey: string | null;
  flowVersion?: number | null;
  status?: string | null;
  currentNode: string | null;
  currentNodeInfo: unknown;
  history: Array<{
    id?: string;
    fromNode?: string | null;
    toNode?: string | null;
    action?: string | null;
    actionFa?: string | null;
    actorId?: string | null;
    actorRole?: string | null;
    actorDisplayFa?: string | null;
    createdAt?: string;
    data?: unknown;
  }>;
};

export type InternshipMonitoringActionHistoryRow = {
  actorId: string;
  actorRole: string;
  action: string;
  actionFa?: string | null;
  actorDisplayFa?: string | null;
  stage: number | null;
  comment: string | null;
  createdAt: string | null;
};

export type InternshipMonitoringParticipants = {
  managerName: string | null;
  managerId: string | null;
};

const BASE = `${APP_API_BASE}/hq/monitoring`;

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { method: 'GET', credentials: 'include', cache: 'no-store' });
  const body = (await res.json().catch(() => ({}))) as { ok?: boolean; data?: T; message?: string };
  if (!res.ok || body.ok === false) {
    throw new Error(body.message || res.statusText || 'خطا در دریافت داده');
  }
  return body.data as T;
}

export async function fetchInternshipMonitoringSummary(params?: {
  provincePath?: string;
  regionPath?: string;
  schoolKey?: string;
}): Promise<InternshipMonitoringSummaryData> {
  const sp = new URLSearchParams();
  if (params?.provincePath) sp.set('provincePath', params.provincePath);
  if (params?.regionPath) sp.set('regionPath', params.regionPath);
  if (params?.schoolKey) sp.set('schoolKey', params.schoolKey);
  const q = sp.toString();
  return fetchJson(`${BASE}/summary${q ? `?${q}` : ''}`);
}

export async function fetchInternshipMonitoringCases(params: {
  page?: number;
  pageSize?: number;
  provincePath?: string;
  regionPath?: string;
  schoolKey?: string;
  schoolLocalId?: string;
  status?: string;
  currentNode?: string;
}): Promise<{
  scope: InternshipMonitoringScopeDto;
  page: number;
  pageSize: number;
  total: number;
  items: InternshipMonitoringCaseRow[];
}> {
  const sp = new URLSearchParams();
  if (params.page != null) sp.set('page', String(params.page));
  if (params.pageSize != null) sp.set('pageSize', String(params.pageSize));
  if (params.provincePath) sp.set('provincePath', params.provincePath);
  if (params.regionPath) sp.set('regionPath', params.regionPath);
  if (params.schoolKey) sp.set('schoolKey', params.schoolKey);
  if (params.schoolLocalId) sp.set('schoolLocalId', params.schoolLocalId);
  if (params.status) sp.set('status', params.status);
  if (params.currentNode) sp.set('currentNode', params.currentNode);
  const q = sp.toString();
  return fetchJson(`${BASE}/cases${q ? `?${q}` : ''}`);
}

export async function lookupInternshipMonitoringBySchoolCode(params: {
  schoolLocalId: string;
  provincePath?: string;
  regionPath?: string;
  schoolKey?: string;
}): Promise<{
  items: InternshipMonitoringCaseRow[];
  outcome: InternshipMonitoringLookupOutcome;
  message?: string;
}> {
  const sp = new URLSearchParams();
  sp.set('schoolLocalId', params.schoolLocalId);
  if (params.provincePath) sp.set('provincePath', params.provincePath);
  if (params.regionPath) sp.set('regionPath', params.regionPath);
  if (params.schoolKey) sp.set('schoolKey', params.schoolKey);
  return fetchJson(`${BASE}/lookup-by-school-code?${sp.toString()}`);
}

export async function fetchInternshipMonitoringGeoSchools(params: {
  provincePath: string;
  regionPath?: string;
  q?: string;
}): Promise<{ items: Array<{ schoolKey: string; schoolName: string | null; schoolLocalId: string | null }>; total: number }> {
  const sp = new URLSearchParams();
  sp.set('provincePath', params.provincePath);
  if (params.regionPath) sp.set('regionPath', params.regionPath);
  if (params.q?.trim()) sp.set('q', params.q.trim());
  return fetchJson(`${BASE}/geo-schools?${sp.toString()}`);
}

export async function fetchInternshipMonitoringTerritorySchools(params: {
  territoryRegionPath: string;
  page?: number;
  pageSize?: number;
  provincePath?: string;
  regionPath?: string;
  schoolKey?: string;
}): Promise<{
  regionPath: string;
  page: number;
  pageSize: number;
  total: number;
  items: Array<{
    schoolKey: string;
    schoolName?: string | null;
    schoolLocalId?: string | null;
    total: number;
    byStatus: Record<string, number>;
  }>;
}> {
  const sp = new URLSearchParams();
  sp.set('territoryRegionPath', params.territoryRegionPath);
  if (params.page != null) sp.set('page', String(params.page));
  if (params.pageSize != null) sp.set('pageSize', String(params.pageSize));
  if (params.provincePath) sp.set('provincePath', params.provincePath);
  if (params.regionPath) sp.set('regionPath', params.regionPath);
  if (params.schoolKey) sp.set('schoolKey', params.schoolKey);
  return fetchJson(`${BASE}/territory-schools?${sp.toString()}`);
}

export async function fetchInternshipMonitoringFlowTimeline(
  instanceId: string,
): Promise<InternshipMonitoringFlowTimelineData> {
  return fetchJson(`${BASE}/${encodeURIComponent(instanceId)}/flow-timeline`);
}

export async function fetchInternshipMonitoringCaseDetail(
  instanceId: string,
): Promise<InternshipMonitoringCaseDetail> {
  return fetchJson(`${BASE}/${encodeURIComponent(instanceId)}/case-detail`);
}
