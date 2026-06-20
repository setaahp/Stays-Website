import { APP_API_BASE, FLOW_RUNTIME_API_BASE } from './config';

const HQ_BASE = `${APP_API_BASE}/hq`;

export type FlowAvailabilityConfig = {
  useWindow: boolean;
  startAt?: string;
  endAt?: string;
  outsideWindowMessageFa?: string;
};

export type InternshipReviewStageGate = {
  enabled: boolean;
  disabledMessageFa?: string;
  useWindow: boolean;
  startAt?: string;
  endAt?: string;
  outsideWindowMessageFa?: string;
  allowedDecisions?: string[];
};

export const INTERNSHIP_REVIEW_STAGE_KEYS = [
  'schoolManager',
  'regionReview',
  'provinceReview',
  'hqReview',
] as const;

export type InternshipReviewStageKey = (typeof INTERNSHIP_REVIEW_STAGE_KEYS)[number];

export const INTERNSHIP_REVIEW_STAGE_LABELS: Record<InternshipReviewStageKey, string> = {
  schoolManager: 'مدیر هنرستان — ثبت و ارسال مجوز',
  regionReview: 'کارشناس منطقه — کارتابل تایید',
  provinceReview: 'کارشناس استان — کارتابل تایید',
  hqReview: 'کارشناس ستاد — کارتابل تایید (ضمن‌سال)',
};

export const REVIEW_STAGE_DECISIONS = [
  { id: 'APPROVE', label: 'تایید' },
  { id: 'REJECT', label: 'رد' },
  { id: 'RETURN', label: 'بازگشت برای اصلاح' },
  { id: 'CONTINUE', label: 'ادامه / ارسال' },
] as const;

export type InternshipFlowRuntimePolicy = {
  availability?: FlowAvailabilityConfig;
  reviewStages?: Partial<Record<InternshipReviewStageKey, InternshipReviewStageGate>>;
};

export type InternshipRuntimePoliciesDocument = Record<string, InternshipFlowRuntimePolicy>;

export type InternshipGuideItem = {
  id: string;
  title: string;
  body: string;
  severity?: 'info' | 'warning' | 'success' | 'error';
  enabled: boolean;
  placement: {
    surface: string;
    trigger?: string;
    flowKey?: string;
    formKey?: string;
    sectionId?: string;
    fieldId?: string;
    role?: string;
    route?: string;
  };
};

export type InternshipGuidesDocument = { guides: InternshipGuideItem[] };

export type InternshipBaleMessageTemplatesDocument = {
  templates: Record<string, string>;
  labels?: Record<string, string>;
  variables?: string[];
  shaadNoteFa?: string;
};

export type InternshipLaunchPhasesDocument = {
  currentLaunchPhase: string;
  unlaunchedNavVisibility: 'dimmed' | 'hidden';
  launchDisabledHint: string;
  launchedRoutesByPhase: Record<string, Record<string, string[]>>;
  phaseLabels: Record<string, string>;
};

export type PublishedFlowSummary = {
  key: string;
  name: string;
  spec?: unknown;
};

export const INTERNSHIP_PUBLISHED_FLOWS_DOMAIN = 'internship';
export const DEFAULT_FLOW_KEY = 'internship.request.approval.v1';

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { credentials: 'include', cache: 'no-store', ...init });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.ok === false) {
    throw new Error(json.message || res.statusText || 'خطا در ارتباط با API');
  }
  return (json.data ?? json) as T;
}

export async function fetchInternshipRuntimePolicies(): Promise<InternshipRuntimePoliciesDocument> {
  return fetchJson(`${HQ_BASE}/runtime-policies`);
}

export async function putInternshipRuntimePolicies(
  doc: InternshipRuntimePoliciesDocument,
): Promise<InternshipRuntimePoliciesDocument> {
  return fetchJson(`${HQ_BASE}/runtime-policies`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ policies: doc }),
  });
}

export async function fetchInternshipLaunchPhases(): Promise<InternshipLaunchPhasesDocument> {
  return fetchJson(`${HQ_BASE}/launch-phases`);
}

export async function putInternshipLaunchPhases(
  doc: InternshipLaunchPhasesDocument,
): Promise<InternshipLaunchPhasesDocument> {
  return fetchJson(`${HQ_BASE}/launch-phases`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(doc),
  });
}

export async function fetchInternshipGuides(): Promise<InternshipGuidesDocument> {
  return fetchJson(`${HQ_BASE}/guides`);
}

export async function putInternshipGuides(doc: InternshipGuidesDocument): Promise<InternshipGuidesDocument> {
  return fetchJson(`${HQ_BASE}/guides`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(doc),
  });
}

export async function fetchInternshipBaleTemplates(): Promise<InternshipBaleMessageTemplatesDocument> {
  return fetchJson(`${HQ_BASE}/bale-message-templates`);
}

export async function putInternshipBaleTemplates(
  doc: InternshipBaleMessageTemplatesDocument,
): Promise<InternshipBaleMessageTemplatesDocument> {
  return fetchJson(`${HQ_BASE}/bale-message-templates`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(doc),
  });
}

export async function fetchInternshipPublishedFlows(): Promise<PublishedFlowSummary[]> {
  try {
    const data = await fetchJson<PublishedFlowSummary[]>(`${HQ_BASE}/published-flows`);
    return Array.isArray(data) ? data : [];
  } catch {
    const q = new URLSearchParams({ status: 'PUBLISHED', domain: INTERNSHIP_PUBLISHED_FLOWS_DOMAIN, limit: '50' });
    const raw = await fetchJson<{ data?: PublishedFlowSummary[]; items?: PublishedFlowSummary[] }>(
      `${FLOW_RUNTIME_API_BASE}/api/flowspecs?${q.toString()}`,
    );
    const rows = Array.isArray(raw) ? raw : Array.isArray((raw as { data?: unknown }).data) ? (raw as { data: PublishedFlowSummary[] }).data : [];
    return rows.length ? rows : [{ key: DEFAULT_FLOW_KEY, name: 'فرآیند کسب مجوز زمان‌بندی' }];
  }
}

let launchConfigInflight: Promise<InternshipLaunchPhasesDocument> | null = null;
let launchConfigCached: { at: number; data: InternshipLaunchPhasesDocument } | null = null;
const LAUNCH_CONFIG_TTL_MS = 120_000;

function applyLaunchConfigToWindow(data: InternshipLaunchPhasesDocument): InternshipLaunchPhasesDocument {
  if (typeof window !== 'undefined') {
    (window as unknown as { __INTERNSHIP_LAUNCH_CONFIG__?: InternshipLaunchPhasesDocument }).__INTERNSHIP_LAUNCH_CONFIG__ =
      data;
  }
  return data;
}

/** تزریق به پروتوتایپ لگاسی قبل از رندر */
export async function bootstrapInternshipLaunchConfig(): Promise<InternshipLaunchPhasesDocument> {
  if (launchConfigCached && Date.now() - launchConfigCached.at < LAUNCH_CONFIG_TTL_MS) {
    return applyLaunchConfigToWindow(launchConfigCached.data);
  }
  if (launchConfigInflight) return launchConfigInflight;

  launchConfigInflight = fetchInternshipLaunchPhases()
    .then((data) => {
      launchConfigCached = { at: Date.now(), data };
      return applyLaunchConfigToWindow(data);
    })
    .finally(() => {
      launchConfigInflight = null;
    });

  return launchConfigInflight;
}
