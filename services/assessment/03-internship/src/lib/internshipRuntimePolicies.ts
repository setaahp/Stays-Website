/**
 * سیاست‌های زمان اجرای کارورزی (ستاد) — ذخیره در internship.app_config.
 */
import { INTERNSHIP_FLOW_KEY } from './flowRuntime.js';

export { INTERNSHIP_FLOW_KEY };

export const INTERNSHIP_RUNTIME_POLICIES_CONFIG_KEY = 'hq_internship_runtime_policies';

export const INTERNSHIP_PUBLISHED_FLOWS_DOMAIN = 'internship';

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

export type InternshipReviewStages = Partial<Record<InternshipReviewStageKey, InternshipReviewStageGate>>;

export type InternshipFlowRuntimePolicy = {
  availability?: FlowAvailabilityConfig;
  reviewStages?: InternshipReviewStages;
};

export type InternshipRuntimePoliciesDocument = Record<string, InternshipFlowRuntimePolicy>;

const DEFAULT_REVIEW_GATE: InternshipReviewStageGate = {
  enabled: true,
  disabledMessageFa: '',
  useWindow: false,
  startAt: '',
  endAt: '',
  outsideWindowMessageFa: '',
};

function mergeReviewGate(base: InternshipReviewStageGate, patch: unknown): InternshipReviewStageGate {
  if (!patch || typeof patch !== 'object') return base;
  const p = patch as Record<string, unknown>;
  let allowedDecisions = base.allowedDecisions;
  if ('allowedDecisions' in p) {
    if (Array.isArray(p.allowedDecisions)) {
      allowedDecisions =
        p.allowedDecisions.length > 0
          ? (p.allowedDecisions as unknown[])
              .map((x) => String(x ?? '').trim().toUpperCase())
              .filter(Boolean)
          : [];
    } else {
      allowedDecisions = undefined;
    }
  }
  return {
    enabled: typeof p.enabled === 'boolean' ? p.enabled : base.enabled,
    disabledMessageFa:
      typeof p.disabledMessageFa === 'string' ? p.disabledMessageFa : base.disabledMessageFa ?? '',
    useWindow: typeof p.useWindow === 'boolean' ? p.useWindow : base.useWindow,
    startAt: typeof p.startAt === 'string' ? p.startAt : base.startAt ?? '',
    endAt: typeof p.endAt === 'string' ? p.endAt : base.endAt ?? '',
    outsideWindowMessageFa:
      typeof p.outsideWindowMessageFa === 'string'
        ? p.outsideWindowMessageFa
        : base.outsideWindowMessageFa ?? '',
    allowedDecisions,
  };
}

export const DEFAULT_INTERNSHIP_FLOW_POLICY: InternshipFlowRuntimePolicy = {
  availability: {
    useWindow: false,
    startAt: '',
    endAt: '',
    outsideWindowMessageFa: 'در حال حاضر امکان ثبت یا پیگیری مجوز دوره کارآموزی وجود ندارد.',
  },
  reviewStages: {
    schoolManager: { ...DEFAULT_REVIEW_GATE },
    regionReview: { ...DEFAULT_REVIEW_GATE },
    provinceReview: { ...DEFAULT_REVIEW_GATE },
    hqReview: { ...DEFAULT_REVIEW_GATE },
  },
};

function deepMergeSingle(
  base: InternshipFlowRuntimePolicy,
  patch: unknown,
): InternshipFlowRuntimePolicy {
  if (!patch || typeof patch !== 'object') return base;
  const p = patch as Record<string, unknown>;
  const out: InternshipFlowRuntimePolicy = JSON.parse(JSON.stringify(base)) as InternshipFlowRuntimePolicy;
  if (p.availability && typeof p.availability === 'object') {
    const av = p.availability as Record<string, unknown>;
    out.availability = {
      useWindow: typeof av.useWindow === 'boolean' ? av.useWindow : out.availability?.useWindow ?? false,
      startAt: typeof av.startAt === 'string' ? av.startAt : out.availability?.startAt ?? '',
      endAt: typeof av.endAt === 'string' ? av.endAt : out.availability?.endAt ?? '',
      outsideWindowMessageFa:
        typeof av.outsideWindowMessageFa === 'string'
          ? av.outsideWindowMessageFa
          : out.availability?.outsideWindowMessageFa ?? '',
    };
  }
  if (p.reviewStages && typeof p.reviewStages === 'object') {
    const rs = p.reviewStages as Record<string, unknown>;
    out.reviewStages = { ...(out.reviewStages ?? {}) };
    for (const key of INTERNSHIP_REVIEW_STAGE_KEYS) {
      if (rs[key] != null) {
        out.reviewStages[key] = mergeReviewGate(
          out.reviewStages[key] ?? { ...DEFAULT_REVIEW_GATE },
          rs[key],
        );
      }
    }
  }
  return out;
}

export function defaultInternshipRuntimePoliciesDocument(
  flowKeys: string[] = [INTERNSHIP_FLOW_KEY],
): InternshipRuntimePoliciesDocument {
  const out: InternshipRuntimePoliciesDocument = {};
  for (const k of flowKeys) {
    out[k] = JSON.parse(JSON.stringify(DEFAULT_INTERNSHIP_FLOW_POLICY)) as InternshipFlowRuntimePolicy;
  }
  return out;
}

export function mergeInternshipRuntimePoliciesFromDb(
  raw: unknown,
  flowKeys: string[] = [INTERNSHIP_FLOW_KEY],
): InternshipRuntimePoliciesDocument {
  const base = defaultInternshipRuntimePoliciesDocument(flowKeys);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
  const src = raw as InternshipRuntimePoliciesDocument;
  const out: InternshipRuntimePoliciesDocument = { ...base };
  for (const k of Object.keys({ ...base, ...src })) {
    out[k] = deepMergeSingle(base[k] ?? DEFAULT_INTERNSHIP_FLOW_POLICY, src[k]);
  }
  return out;
}

export function resolveInternshipFlowPolicy(
  doc: InternshipRuntimePoliciesDocument,
  flowKey: string,
): InternshipFlowRuntimePolicy {
  return doc[flowKey] ?? DEFAULT_INTERNSHIP_FLOW_POLICY;
}

export function parsePoliciesDocument(body: unknown): InternshipRuntimePoliciesDocument | null {
  const raw = (body as { policies?: unknown })?.policies ?? (body as { data?: unknown })?.data ?? body;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  return raw as InternshipRuntimePoliciesDocument;
}
