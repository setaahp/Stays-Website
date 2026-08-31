import type { NavigateFunction } from 'react-router-dom';
import { persistWizardSession } from '../../becomeHost/draftStorage';
import {
  experiencePath,
  servicePath,
  stayPath,
  type ExperienceStep,
  type ServiceStep,
  type StayStep,
} from './hostFlowNav';

export type WizardFlow = 'stay' | 'service' | 'experience';

export type WizardDraft = {
  version: 1;
  flow: WizardFlow;
  flowId: string;
  step: string;
  updatedAt: string;
  listingId?: number | null;
  session: Record<string, string>;
};

const STORAGE_PREFIX = 'stays:wizard-draft:v1';

const FLOW_SESSION_PREFIX: Record<WizardFlow, string> = {
  stay: 'bh_',
  service: 'svc_',
  experience: 'exp_',
};

const FLOW_ID_KEY: Record<WizardFlow, string> = {
  stay: 'bh_flow_id',
  service: 'svc_flow_id',
  experience: 'exp_flow_id',
};

/** Remove in-progress wizard keys from sessionStorage after publish or reset. */
export function clearFlowSessionStorage(flow: WizardFlow): void {
  const prefix = FLOW_SESSION_PREFIX[flow];
  const keys: string[] = [];
  for (let i = 0; i < sessionStorage.length; i++) {
    const key = sessionStorage.key(i);
    if (key?.startsWith(prefix)) keys.push(key);
  }
  keys.forEach((key) => sessionStorage.removeItem(key));
}

function storageKey(flow: WizardFlow): string {
  return `${STORAGE_PREFIX}:${flow}`;
}

/** Snapshot all flow-prefixed keys from sessionStorage (offline fallback + publish input). */
export function snapshotSession(flow: WizardFlow): Record<string, string> {
  const prefix = FLOW_SESSION_PREFIX[flow];
  const out: Record<string, string> = {};
  for (let i = 0; i < sessionStorage.length; i++) {
    const key = sessionStorage.key(i);
    if (key && key.startsWith(prefix)) {
      const value = sessionStorage.getItem(key);
      if (value != null) out[key] = value;
    }
  }
  return out;
}

function restoreSession(session: Record<string, string>): void {
  for (const [key, value] of Object.entries(session)) {
    sessionStorage.setItem(key, value);
  }
}

export function loadWizardDraft(flow: WizardFlow): WizardDraft | null {
  try {
    const raw = localStorage.getItem(storageKey(flow));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WizardDraft;
    if (!parsed || parsed.version !== 1 || parsed.flow !== flow || !parsed.flowId || !parsed.step) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

/** Persist offline snapshot; listingId is set after a successful server sync. */
export function saveWizardDraft(
  flow: WizardFlow,
  flowId: string,
  step: string,
  listingId?: number | null,
): boolean {
  sessionStorage.setItem(FLOW_ID_KEY[flow], flowId);
  const previous = loadWizardDraft(flow);
  const draft: WizardDraft = {
    version: 1,
    flow,
    flowId,
    step,
    updatedAt: new Date().toISOString(),
    listingId: listingId ?? previous?.listingId ?? null,
    session: snapshotSession(flow),
  };
  try {
    localStorage.setItem(storageKey(flow), JSON.stringify(draft));
    return localStorage.getItem(storageKey(flow)) != null;
  } catch {
    return false;
  }
}

export function clearWizardDraft(flow: WizardFlow): void {
  try {
    localStorage.removeItem(storageKey(flow));
  } catch {
    /* ignore */
  }
}

export function restoreWizardDraft(flow: WizardFlow): WizardDraft | null {
  const draft = loadWizardDraft(flow);
  if (!draft) return null;
  restoreSession(draft.session);
  sessionStorage.setItem(FLOW_ID_KEY[flow], draft.flowId);
  return draft;
}

/** Restore session from a server draft snapshot (used by WizardResumeBanner). */
export function restoreWizardSessionSnapshot(
  flow: WizardFlow,
  flowId: string,
  step: string,
  session: Record<string, string>,
  listingId?: number | null,
): void {
  restoreSession(session);
  sessionStorage.setItem(FLOW_ID_KEY[flow], flowId);
  saveWizardDraft(flow, flowId, step, listingId ?? null);
}

export function resumePathFromDraft(draft: WizardDraft): string {
  switch (draft.flow) {
    case 'stay':
      return stayPath(draft.flowId, draft.step as StayStep);
    case 'service':
      return servicePath(draft.flowId, draft.step as ServiceStep);
    case 'experience':
      return experiencePath(draft.flowId, draft.step as ExperienceStep);
    default:
      return '/';
  }
}

export function resumePathFromServerDraft(
  flow: WizardFlow,
  flowId: string,
  step: string,
): string {
  switch (flow) {
    case 'stay':
      return stayPath(flowId, step as StayStep);
    case 'service':
      return servicePath(flowId, step as ServiceStep);
    case 'experience':
      return experiencePath(flowId, step as ExperienceStep);
    default:
      return '/';
  }
}

/** Restore session when user returns to a wizard URL after refresh (sessionStorage cleared). */
export function ensureWizardSession(flow: WizardFlow, flowId: string | undefined): void {
  if (!flowId) return;
  const draft = loadWizardDraft(flow);
  if (!draft || draft.flowId !== flowId) return;

  const prefix = FLOW_SESSION_PREFIX[flow];
  let hasFlowData = false;
  for (let i = 0; i < sessionStorage.length; i++) {
    const key = sessionStorage.key(i);
    if (key?.startsWith(prefix)) {
      hasFlowData = true;
      break;
    }
  }
  if (!hasFlowData && Object.keys(draft.session).length > 0) {
    restoreSession(draft.session);
  }
}

/** Primary save: map session via wizardApiAdapter → saveListingDraft; local snapshot is offline fallback. */
export async function syncWizardDraftToServer(
  userId: number,
  flow: WizardFlow,
  flowId: string,
  step: string,
): Promise<{ listingId: number | null; synced: boolean }> {
  sessionStorage.setItem(FLOW_ID_KEY[flow], flowId);
  const session = snapshotSession(flow);
  const existing = loadWizardDraft(flow);
  const record = await persistWizardSession(
    userId,
    flow,
    flowId,
    step,
    session,
    existing?.listingId ?? null,
  );
  saveWizardDraft(flow, flowId, step, record.listingId);
  return { listingId: record.listingId, synced: Boolean(record.listingId) };
}

export function saveAndExitWizard(
  navigate: NavigateFunction,
  options: {
    flow: WizardFlow;
    flowId: string;
    step: string;
    beforeSave?: () => void;
    exitTo?: string;
    onResult?: (ok: boolean) => void;
  },
): boolean {
  try {
    options.beforeSave?.();
  } catch {
    options.onResult?.(false);
    return false;
  }
  const ok = saveWizardDraft(options.flow, options.flowId, options.step);
  options.onResult?.(ok);
  if (ok) {
    navigate(options.exitTo ?? '/');
  }
  return ok;
}

export function getWizardFlowId(flow: WizardFlow): string {
  return sessionStorage.getItem(FLOW_ID_KEY[flow]) || loadWizardDraft(flow)?.flowId || '';
}

export function wizardDraftLabel(flow: WizardFlow): string {
  switch (flow) {
    case 'stay':
      return 'اقامتگاه';
    case 'service':
      return 'سرویس';
    case 'experience':
      return 'تجربه';
  }
}
