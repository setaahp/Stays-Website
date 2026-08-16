import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  clearBecomeDraft,
  findBecomeDraft,
  persistBecomeDraft,
  type BecomeDraftKind,
  type BecomeDraftRecord,
} from './draftStorage';

export type DraftDisplay = {
  title: string;
  subtitle?: string;
  photo: string | null;
};

type GateOpts<T> = {
  kind: BecomeDraftKind;
  isMeaningful: () => boolean;
  buildSnapshot: () => T;
  applySnapshot: (snapshot: T) => void;
  getDisplay: () => DraftDisplay;
};

export function useBecomeDraftGate<T>(opts: GateOpts<T>) {
  const { user } = useAuth();
  const [ready, setReady] = useState(false);
  const [showResume, setShowResume] = useState(false);
  const [draftMeta, setDraftMeta] = useState<BecomeDraftRecord<T> | null>(null);
  const [saving, setSaving] = useState(false);
  /** After "start new", do not attach to the previous draft listing id. */
  const freshSessionRef = useRef(false);
  const optsRef = useRef(opts);
  optsRef.current = opts;
  const hydratedRef = useRef(false);

  useEffect(() => {
    if (!user) {
      setReady(true);
      return;
    }
    let cancelled = false;
    (async () => {
      const found = await findBecomeDraft<T>(user.id, opts.kind);
      if (cancelled) return;
      if (found?.snapshot) {
        setDraftMeta(found);
        setShowResume(true);
      }
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, opts.kind]);

  const saveDraft = useCallback(async () => {
    if (!user) return null;
    const o = optsRef.current;
    if (!o.isMeaningful()) return draftMeta;
    setSaving(true);
    try {
      const display = o.getDisplay();
      const listingId = freshSessionRef.current ? null : draftMeta?.listingId ?? null;
      const saved = await persistBecomeDraft(user.id, {
        version: 1,
        kind: o.kind,
        updatedAt: new Date().toISOString(),
        listingId,
        displayTitle: display.title,
        displaySubtitle: display.subtitle,
        displayPhoto: display.photo,
        snapshot: o.buildSnapshot(),
      });
      freshSessionRef.current = false;
      setDraftMeta(saved);
      return saved;
    } finally {
      setSaving(false);
    }
  }, [user, draftMeta]);

  const finishResume = useCallback(() => {
    freshSessionRef.current = false;
    if (draftMeta?.snapshot && !hydratedRef.current) {
      optsRef.current.applySnapshot(draftMeta.snapshot);
      hydratedRef.current = true;
    }
    setShowResume(false);
  }, [draftMeta]);

  const startNew = useCallback(() => {
    freshSessionRef.current = true;
    hydratedRef.current = true; // prevent accidental late hydrate
    setShowResume(false);
  }, []);

  const clearDraft = useCallback(async () => {
    if (!user) return;
    await clearBecomeDraft(user.id, opts.kind, draftMeta?.listingId);
    setDraftMeta(null);
  }, [user, opts.kind, draftMeta?.listingId]);

  return {
    ready,
    showResume,
    draftMeta,
    saving,
    user,
    saveDraft,
    finishResume,
    startNew,
    clearDraft,
  };
}
