import { APP_API_BASE } from './config';
import {
  coalesceTimingCasesFetch,
  invalidateTimingCasesCache,
  timingCasesCacheKey,
  timingCasesUserKeyFromWindow,
} from '../legacy/timingCasesCache';

export interface PermissionItem {
  id: string;
  state: string;
  currentStage: number;
  isLocked?: boolean;
  periodType: string;
  locationScope: string;
  major?: string;
  majorBranch?: string;
  grade?: string;
  studentGender?: string;
  courseHours?: number;
  operationalPlan?: { title?: string; description?: string; startDate?: string; endDate?: string; totalHours?: number };
  permitNumber?: string | null;
  issuedAt?: string | null;
  [key: string]: unknown;
}

export interface TimingPermissionCase {
  id: string;
  case_title: string;
  case_description: string;
  manager_id: string;
  manager_name: string;
  school: string;
  region: string;
  province: string;
  school_org_path?: string;
  school_stage_type_label?: string | null;
  academic_year: string;
  status: string;
  items: PermissionItem[];
  created_at: string;
  updated_at: string;
}

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${APP_API_BASE}${path}`, {
    cache: 'no-store',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    ...init,
  });
  const body = (await res.json().catch(() => ({}))) as { ok?: boolean; data?: T; message?: string };
  if (!res.ok || body.ok === false) {
    const msg =
      body.message ||
      (res.status === 502 || res.status === 503 ? 'سرویس در دسترس نیست.' : res.statusText) ||
      'خطا در ارتباط با سرویس کارورزی';
    throw new Error(msg);
  }
  return (body.data ?? (body as unknown)) as T;
}

export function listMyCases(): Promise<TimingPermissionCase[]> {
  const key = timingCasesCacheKey('mine', timingCasesUserKeyFromWindow());
  return coalesceTimingCasesFetch(key, () =>
    api<TimingPermissionCase[]>('/timing-permissions?scope=mine'),
  );
}

export function listKartabl(): Promise<TimingPermissionCase[]> {
  const key = timingCasesCacheKey('kartabl', timingCasesUserKeyFromWindow());
  return coalesceTimingCasesFetch(key, () =>
    api<TimingPermissionCase[]>('/timing-permissions?scope=kartabl'),
  );
}

export function listKartablOutbox(): Promise<TimingPermissionCase[]> {
  const key = timingCasesCacheKey('kartabl', `${timingCasesUserKeyFromWindow()}:outbox`);
  return coalesceTimingCasesFetch(key, () =>
    api<TimingPermissionCase[]>('/timing-permissions?scope=kartabl-outbox'),
  );
}

function mergeTimingCaseRows(
  inbox: TimingPermissionCase[],
  outbox: TimingPermissionCase[],
): TimingPermissionCase[] {
  const byId = new Map<string, TimingPermissionCase>();
  for (const row of [...inbox, ...outbox]) {
    const id = String(row.id);
    const existing = byId.get(id);
    if (!existing) {
      byId.set(id, row);
      continue;
    }
    const seen = new Set((existing.items || []).map((it) => String(it.id)));
    const mergedItems = [...(existing.items || [])];
    for (const it of row.items || []) {
      const itemId = String(it.id);
      if (!seen.has(itemId)) {
        mergedItems.push(it);
        seen.add(itemId);
      }
    }
    byId.set(id, { ...existing, ...row, items: mergedItems });
  }
  return [...byId.values()];
}

/** ورودی + خروجی کارشناس — برای legacy store و کارتابل */
export function listExpertKartablMerged(): Promise<TimingPermissionCase[]> {
  const key = timingCasesCacheKey('kartabl', timingCasesUserKeyFromWindow());
  return coalesceTimingCasesFetch(key, async () => {
    const [inbox, outbox] = await Promise.all([
      api<TimingPermissionCase[]>('/timing-permissions?scope=kartabl'),
      api<TimingPermissionCase[]>('/timing-permissions?scope=kartabl-outbox'),
    ]);
    return mergeTimingCaseRows(inbox, outbox);
  });
}

export function getCase(id: string): Promise<TimingPermissionCase> {
  return api<TimingPermissionCase>(`/timing-permissions/${id}`);
}

async function mutateTimingCase<T>(call: () => Promise<T>): Promise<T> {
  const result = await call();
  invalidateTimingCasesCache();
  return result;
}

export function saveCase(payload: Record<string, unknown>): Promise<TimingPermissionCase> {
  return mutateTimingCase(() =>
    api<TimingPermissionCase>('/timing-permissions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  );
}

export function cancelCase(id: string, reason?: string): Promise<TimingPermissionCase> {
  return mutateTimingCase(() =>
    api<TimingPermissionCase>(`/timing-permissions/${id}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),
  );
}

export function deleteCase(id: string): Promise<{ id: string }> {
  return mutateTimingCase(() => api<{ id: string }>(`/timing-permissions/${id}`, { method: 'DELETE' }));
}

export function decideItem(
  caseId: string,
  itemId: string,
  decision: 'approve' | 'reject' | 'return',
  comment?: string,
  formData?: Record<string, unknown>,
): Promise<TimingPermissionCase> {
  return mutateTimingCase(() =>
    api<TimingPermissionCase>(`/timing-permissions/${caseId}/items/${itemId}/${decision}`, {
      method: 'POST',
      body: JSON.stringify({ comment, formData }),
    }),
  );
}

export type LegacyStageKey = 'region' | 'province' | 'hq';

export interface InternshipReviewStageDto {
  nodeId: string;
  flowRole: string;
  label: string;
  formKey?: string;
  iamRoleSpecs: string[];
  legacyKey?: LegacyStageKey;
  stageNumber: number;
  reviewPolicyKey?: string;
  kartablModuleId?: string;
}

export interface InternshipFlowCatalogDto {
  flowKey: string;
  flowVersion: number;
  flowName: string;
  iamRoleBindings: Record<string, string>;
  roleLabels: Record<string, string>;
  reviewStages: InternshipReviewStageDto[];
  managerNodeIds: string[];
  terminalNodeIds: string[];
}

export function getFlowCatalog(): Promise<{ ok: boolean; data: InternshipFlowCatalogDto }> {
  return fetch(`${APP_API_BASE}/flow-catalog`, {
    credentials: 'include',
    cache: 'no-store',
  }).then(async (res) => {
    const body = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      data?: InternshipFlowCatalogDto;
      message?: string;
    };
    if (!res.ok || body.ok === false) {
      throw new Error(body.message || res.statusText || 'flow-catalog unavailable');
    }
    return body as { ok: boolean; data: InternshipFlowCatalogDto };
  });
}
