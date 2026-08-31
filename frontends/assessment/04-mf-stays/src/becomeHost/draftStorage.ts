import { staysApi, type Listing } from '../api/client';
import type { BecomeOffering } from './publish';
import {
  saveListingDraft,
  sessionToBecomePublishInput,
  sessionToSaveDraftBody,
  type WizardFlowKind,
  type ServerWizardDraftSummary,
  type WizardSessionSnapshot,
} from './wizardApiAdapter';

export type { SaveListingDraftBody } from './wizardApiAdapter';
export {
  becomePublishInputToListingBody,
  createListingSession,
  fetchWizardDraftsForFlow,
  myDrafts,
  parseWizardDraftsFromListings,
  publishListing,
  saveListingDraft,
  sessionToBecomePublishInput,
  sessionToSaveDraftBody,
  WIZARD_UNMAPPED_SESSION_FIELDS,
} from './wizardApiAdapter';

export type BecomeDraftKind = BecomeOffering;

export type BecomeDraftRecord<T = unknown> = {
  version: 1;
  kind: BecomeDraftKind;
  updatedAt: string;
  listingId: number | null;
  displayTitle: string;
  displaySubtitle?: string;
  displayPhoto: string | null;
  snapshot: T;
};

export type { WizardFlowKind, ServerWizardDraftSummary, WizardSessionSnapshot };

const STORAGE_PREFIX = 'stays:bh-draft:v1';

function storageKey(userId: number, kind: BecomeDraftKind): string {
  return `${STORAGE_PREFIX}:${userId}:${kind}`;
}

function wizardFlowToOffering(flow: WizardFlowKind): BecomeDraftKind {
  return flow === 'stay' ? 'home' : flow;
}

export function buildWizardDraftRecord(
  flow: WizardFlowKind,
  flowId: string,
  step: string,
  session: Record<string, string>,
  listingId: number | null,
): BecomeDraftRecord<WizardSessionSnapshot> {
  const input = sessionToBecomePublishInput(flow, session);
  return {
    version: 1,
    kind: wizardFlowToOffering(flow),
    updatedAt: new Date().toISOString(),
    listingId,
    displayTitle: input.title,
    displaySubtitle: input.description || '',
    displayPhoto: input.photos[0]?.url ?? null,
    snapshot: { flow, flowId, step, session },
  };
}

export function loadLocalDraft<T = unknown>(
  userId: number,
  kind: BecomeDraftKind,
): BecomeDraftRecord<T> | null {
  try {
    const raw = localStorage.getItem(storageKey(userId, kind));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as BecomeDraftRecord<T>;
    if (!parsed || parsed.kind !== kind || parsed.version !== 1) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveLocalDraft<T>(userId: number, record: BecomeDraftRecord<T>): void {
  try {
    localStorage.setItem(storageKey(userId, record.kind), JSON.stringify(record));
  } catch {
    /* quota / private mode */
  }
}

export function clearLocalDraft(userId: number, kind: BecomeDraftKind): void {
  try {
    localStorage.removeItem(storageKey(userId, kind));
  } catch {
    /* ignore */
  }
}

function extractWizard(listing: Listing): BecomeDraftRecord | null {
  const profile = listing.offering_profile as
    | (Listing['offering_profile'] & { become_wizard?: BecomeDraftRecord })
    | undefined;
  const wiz = profile?.become_wizard;
  if (!wiz || wiz.version !== 1 || !wiz.snapshot) return null;
  return {
    ...wiz,
    listingId: listing.id,
    kind: (listing.offering_type as BecomeDraftKind) || wiz.kind,
  };
}

/** Local + account drafts; prefer the newest by updatedAt. */
export async function findBecomeDraft<T = unknown>(
  userId: number,
  kind: BecomeDraftKind,
): Promise<BecomeDraftRecord<T> | null> {
  const local = loadLocalDraft<T>(userId, kind);
  try {
    const res = await staysApi.myDrafts();
    const matches = (res.data || [])
      .filter((l) => (l.offering_type || 'home') === kind)
      .map(extractWizard)
      .filter((d): d is BecomeDraftRecord => Boolean(d));
    const remoteListingIds = new Set(
      (res.data || [])
        .filter((l) => (l.offering_type || 'home') === kind)
        .map((l) => l.id),
    );
    const remote = matches.sort(
      (a, B) => new Date(B.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
    )[0] as BecomeDraftRecord<T> | undefined;
    const localNormalized = local
      ? {
          ...local,
          listingId:
            local.listingId && !remoteListingIds.has(local.listingId) ? null : local.listingId,
        }
      : null;

    if (localNormalized && remote) {
      return new Date(localNormalized.updatedAt) >= new Date(remote.updatedAt)
        ? localNormalized
        : remote;
    }
    return localNormalized ?? remote ?? null;
  } catch {
    return local;
  }
}

/** Persist locally and sync listing draft on the account. */
export async function persistBecomeDraft<T>(
  userId: number,
  record: BecomeDraftRecord<T>,
): Promise<BecomeDraftRecord<T>> {
  const next: BecomeDraftRecord<T> = {
    ...record,
    updatedAt: new Date().toISOString(),
  };
  saveLocalDraft(userId, next);

  try {
    const wizardSnap = next.snapshot as WizardSessionSnapshot | undefined;
    const body =
      wizardSnap?.session != null
        ? sessionToSaveDraftBody(wizardSnap.flow, wizardSnap.session, {
            listingId: next.listingId,
            wizardRecord: next as BecomeDraftRecord,
          })
        : {
            id: next.listingId ?? undefined,
            offering_type: next.kind,
            title: next.displayTitle || 'پیش‌نویس',
            description: next.displaySubtitle || '',
            photos: next.displayPhoto ? [next.displayPhoto] : [],
            offering_profile: {
              become_wizard: next,
            } as Listing['offering_profile'],
          };

    const res = await saveListingDraft(body);
    const listingId = res.data?.id ?? next.listingId;
    const withId = { ...next, listingId: listingId ?? null };
    saveLocalDraft(userId, withId);
    return withId;
  } catch {
    return next;
  }
}

/** Sync page-wizard session snapshot to server draft listing. */
export async function persistWizardSession(
  userId: number,
  flow: WizardFlowKind,
  flowId: string,
  step: string,
  session: Record<string, string>,
  listingId: number | null,
): Promise<BecomeDraftRecord<WizardSessionSnapshot>> {
  const record = buildWizardDraftRecord(flow, flowId, step, session, listingId);
  return persistBecomeDraft(userId, record);
}

export async function clearBecomeDraft(
  userId: number,
  kind: BecomeDraftKind,
  listingId?: number | null,
): Promise<void> {
  clearLocalDraft(userId, kind);
  if (listingId) {
    try {
      await staysApi.deleteListing(listingId);
    } catch {
      /* draft may already be published/deleted */
    }
  }
}
