import { FLOW_RUNTIME_API_BASE } from './config';

export interface FlowFormSpecSection {
  id: string;
  title?: string;
  columns?: number;
  fields?: Array<Record<string, unknown>>;
}

export interface FlowFormSpecDocument {
  key: string;
  version?: number;
  name?: string;
  description?: string | null;
  spec?: {
    sections?: FlowFormSpecSection[];
    decisions?: string[];
    settings?: Record<string, unknown>;
  };
}

const formSpecCache = new Map<string, { at: number; value: FlowFormSpecDocument }>();
const CACHE_MS = 5 * 60_000;

export async function getFormSpec(
  formKey: string,
  version?: number,
  opts?: { latestAnyVersion?: boolean },
): Promise<FlowFormSpecDocument> {
  const cacheKey = `${formKey}@${version ?? (opts?.latestAnyVersion ? 'latest' : 'published')}`;
  const hit = formSpecCache.get(cacheKey);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.value;

  const q = new URLSearchParams();
  if (version != null) q.set('version', String(version));
  else if (opts?.latestAnyVersion) q.set('mode', 'latest');

  const url = `${FLOW_RUNTIME_API_BASE}/business/forms/${encodeURIComponent(formKey)}${q.size ? `?${q}` : ''}`;
  const res = await fetch(url, { credentials: 'include', cache: 'no-store' });
  const body = (await res.json().catch(() => null)) as {
    ok?: boolean;
    data?: FlowFormSpecDocument;
    error?: string;
  } | null;
  if (!res.ok || !body?.ok || !body.data?.spec) {
    throw new Error(body?.error || `form spec ${formKey} unavailable`);
  }
  formSpecCache.set(cacheKey, { at: Date.now(), value: body.data });
  return body.data;
}

/** @deprecated — از reviewFormKeyForStage در internshipFlowCatalogAccess استفاده کنید */
export const REVIEW_FORM_KEY_BY_STAGE = {
  region: 'internship.region.review.form.v1',
  province: 'internship.province.review.form.v1',
  hq: 'internship.hq-expert.review.form.v1',
} as const;

export type ReviewStageKey = keyof typeof REVIEW_FORM_KEY_BY_STAGE;
