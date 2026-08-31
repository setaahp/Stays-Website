import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { staysApi, type Listing, type WorkflowProgressStep } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { activityLabel, EXPERIENCE_CATALOG } from './catalogs';
import { createDemoHostForm, HOST_WIZARD_DEMO_MODE } from './demoData';
import { clearWizardState, createEmptyForm, loadWizardState, saveDraftResumePointer, saveWizardState } from './storage';
import type { HostWizardForm, OfferingProfile, WizardStep } from './types';
import { EMPTY_OFFERING_PROFILE, normalizeWizardStep } from './types';
import { getWizardSteps } from './constants';
import { validateStep } from './validation';
import {
  formToStepPayload,
  mergeFormFromWorkflow,
} from './workflowForm';
import { ensureFormGeocoded } from './geocodeLocation';

function parseOfferingProfile(raw: unknown): OfferingProfile {
  if (!raw || typeof raw !== 'object') return { ...EMPTY_OFFERING_PROFILE };
  const o = raw as Record<string, unknown>;
  return {
    category: String(o.category ?? ''),
    activity_preset: String(o.activity_preset ?? ''),
    activity_custom: String(o.activity_custom ?? ''),
    extra_notes: String(o.extra_notes ?? ''),
    environment_type: (o.environment_type as OfferingProfile['environment_type']) || undefined,
    requires_marriage_certificate: Boolean(o.requires_marriage_certificate),
    party_policy: (o.party_policy as OfferingProfile['party_policy']) || undefined,
    pets_policy: (o.pets_policy as OfferingProfile['pets_policy']) || undefined,
    province: o.province != null ? String(o.province) : undefined,
    neighborhood: o.neighborhood != null ? String(o.neighborhood) : undefined,
    plaque: o.plaque != null ? String(o.plaque) : undefined,
    unit: o.unit != null ? String(o.unit) : undefined,
    landline_phone: o.landline_phone != null ? String(o.landline_phone) : undefined,
    postal_code: o.postal_code != null ? String(o.postal_code) : undefined,
  };
}

function listingToForm(d: Listing): HostWizardForm {
  const offering =
    d.offering_type === 'experience' || d.offering_type === 'service' ? d.offering_type : 'home';
  const emptyDraft = d.listing_status === 'draft' && !d.city && !d.address;
  const profile = parseOfferingProfile(d.offering_profile);
  const petsFromAmenity = d.amenities?.includes('pets_allowed') ? 'allowed' : '';
  return {
    intro_acknowledged: !emptyDraft,
    offering_type: emptyDraft ? 'home' : offering,
    offering_profile: profile,
    property_type: d.property_type || 'apartment',
    room_type: d.room_type || 'entire_place',
    environment_type: profile.environment_type || '',
    title: d.title === 'Draft listing' ? '' : d.title || '',
    description: d.description || '',
    description_space: d.description || '',
    description_access: '',
    description_other: '',
    city: d.city || '',
    country: d.country || 'ایران',
    address: d.address || '',
    province: profile.province || '',
    neighborhood: profile.neighborhood || '',
    plaque: profile.plaque || '',
    unit: profile.unit || '',
    landline_phone: profile.landline_phone || '',
    postal_code: profile.postal_code || '',
    latitude: d.latitude ?? null,
    longitude: d.longitude ?? null,
    amenities: d.amenities?.length ? d.amenities : [],
    photos: d.photos?.length ? d.photos : [],
    max_guests: d.max_guests ?? 2,
    bedrooms: d.bedrooms ?? 1,
    beds: d.beds ?? 1,
    baths: d.baths ?? 1,
    price_per_night: d.price_per_night ?? 50,
    cleaning_fee: d.cleaning_fee ?? 0,
    weekend_price: d.weekend_price ?? null,
    smart_pricing: Boolean(d.smart_pricing),
    smart_pricing_min: d.smart_pricing_min ?? 0,
    smart_pricing_max: d.smart_pricing_max ?? 0,
    min_nights: d.minimum_stay ?? 1,
    max_nights: d.maximum_stay ?? 365,
    check_in_time: (d.check_in_time ?? '15:00').toString().slice(0, 5),
    check_out_time: (d.check_out_time ?? '11:00').toString().slice(0, 5),
    access_instructions: d.access_instructions ?? '',
    instant_book: !!d.instant_book,
    cancellation_policy: d.cancellation_policy || 'moderate',
    available_from: d.available_from || '',
    blocked_dates: d.blocked_dates || [],
    requires_marriage_certificate: Boolean(profile.requires_marriage_certificate),
    party_policy: profile.party_policy || '',
    pets_policy: profile.pets_policy || petsFromAmenity || '',
    session_starts_at: '',
    session_capacity: d.max_guests ?? 8,
  };
}

function formHasListingProgress(form: HostWizardForm): boolean {
  return Boolean(
    form.title.trim() ||
      form.city.trim() ||
      form.address.trim() ||
      form.photos.length ||
      form.amenities.length ||
      form.description.trim() ||
      form.environment_type ||
      form.offering_profile.category ||
      form.offering_profile.activity_preset ||
      form.offering_profile.activity_custom,
  );
}

/** Intro is client-only; gate fresh starts before the first server step. */
function shouldShowIntro(
  form: HostWizardForm,
  serverStep: WizardStep,
  urlStep: WizardStep | null,
): boolean {
  if (urlStep === 'intro') return true;
  if (form.intro_acknowledged) return false;
  if (formHasListingProgress(form)) return false;
  const startSteps: WizardStep[] = ['intro', 'place', 'offering'];
  if (!startSteps.includes(serverStep)) return false;
  if (urlStep && !startSteps.includes(urlStep)) return false;
  return true;
}

const ALL_STEPS: WizardStep[] = [
  'intro',
  'offering',
  'category',
  'activity',
  'place',
  'capacity',
  'content',
  'property',
  'placement',
  'details',
  'location',
  'basics',
  'notes',
  'amenities',
  'photos',
  'title',
  'description',
  'pricing',
  'availability',
  'review',
];

export function useHostWizard(userId: number | undefined) {
  const nav = useNavigate();
  const { refresh, setViewMode } = useAuth();
  const [search, setSearch] = useSearchParams();
  const workflowParam = search.get('workflowId');
  const rawStep = search.get('step');
  const draftParam = search.get('draftId');
  const isDemoMode = HOST_WIZARD_DEMO_MODE || search.get('demo') === '1';

  const [workflowId, setWorkflowId] = useState<string | null>(workflowParam);
  const [draftId, setDraftId] = useState<number | null>(draftParam ? Number(draftParam) : null);
  const [form, setForm] = useState<HostWizardForm>(createEmptyForm);
  const [step, setStep] = useState<WizardStep>('intro');
  const [workflowType, setWorkflowType] = useState<'home' | 'experience' | 'service'>('home');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [progressSteps, setProgressSteps] = useState<WorkflowProgressStep[]>([]);
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(null);
  const autosaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refreshProgress = useCallback(async (wfId: string, requested?: string) => {
    const progress = await staysApi.getWorkflowProgress(wfId, requested);
    setProgressSteps(progress.data.steps);
    return progress.data;
  }, []);

  const wizardSteps = useMemo(
    () => getWizardSteps(form.offering_type || workflowType),
    [form.offering_type, workflowType],
  );

  const persistLocal = useCallback(
    (nextForm: HostWizardForm, nextStep: WizardStep, wfId: string | null, nextDraftId: number | null) => {
      saveWizardState({
        workflowId: wfId,
        draftId: nextDraftId,
        step: nextStep,
        form: nextForm,
        updatedAt: new Date().toISOString(),
      });
    },
    [],
  );

  const scheduleAutosave = useCallback(
    (nextForm: HostWizardForm) => {
      if (!workflowId || !hydrated) return;
      // Intro is client-only — never sync step=intro to the workflow API.
      if (step === 'intro') return;
      if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
      autosaveTimer.current = setTimeout(() => {
        void staysApi
          .workflowSync(workflowId, {
            step,
            data: formToStepPayload(nextForm),
          })
          .then((res) => {
            if (res.data.listing_id) setDraftId(res.data.listing_id);
            setDraftSavedAt(new Date().toISOString());
          })
          .catch(() => {
            /* local draft still kept */
          });
      }, 1400);
    },
    [hydrated, step, workflowId],
  );

  useEffect(() => {
    return () => {
      if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
    };
  }, []);

  const patchForm = useCallback(
    (patch: Partial<HostWizardForm>) => {
      setForm((prev) => {
        const next = { ...prev, ...patch };
        persistLocal(next, step, workflowId, draftId);
        scheduleAutosave(next);
        return next;
      });
    },
    [draftId, persistLocal, scheduleAutosave, step, workflowId],
  );

  const goToStep = useCallback(
    (next: WizardStep, wfId: string, listingId: number | null, formOverride?: HostWizardForm) => {
      const snapshot = formOverride ?? form;
      setStep(next);
      const q = new URLSearchParams();
      q.set('workflowId', wfId);
      q.set('step', next);
      if (listingId) q.set('draftId', String(listingId));
      nav(`/host/new-listing?${q.toString()}`);
      persistLocal(snapshot, next, wfId, listingId);
    },
    [form, nav, persistLocal],
  );

  useEffect(() => {
    if (!userId || hydrated) return;

    const load = async () => {
      try {
        let wfId = workflowParam ?? loadWizardState()?.workflowId ?? null;
        let session;

        // Dashboard draft links pass draftId only — resume THAT listing's session (never orphan).
        if (draftParam && Number(draftParam) > 0) {
          try {
            const resumed = await staysApi.resumeWorkflow(Number(draftParam));
            session = resumed.data;
            wfId = session.workflow_id;
          } catch {
            /* fall through to workflowId / start */
          }
        }

        if (!session && wfId) {
          try {
            session = (await staysApi.getWorkflow(wfId)).data;
            // If URL draftId disagrees with session listing, prefer the draft resume path.
            if (
              draftParam &&
              Number(draftParam) > 0 &&
              session.listing_id != null &&
              Number(session.listing_id) !== Number(draftParam)
            ) {
              session = undefined;
              wfId = null;
              const resumed = await staysApi.resumeWorkflow(Number(draftParam));
              session = resumed.data;
              wfId = session.workflow_id;
            }
          } catch {
            wfId = null;
          }
        }

        if (!session) {
          const started = await staysApi.startWorkflow('home');
          session = started.data;
          wfId = session.workflow_id;
        }

        let initialForm = mergeFormFromWorkflow(session);
        const localState = loadWizardState();
        if (localState?.form?.intro_acknowledged) {
          initialForm = { ...initialForm, intro_acknowledged: true };
        }

        if (session.listing_id) {
          try {
            const drafts = await staysApi.myDrafts();
            const d = drafts.data.find((x) => x.id === session.listing_id);
            if (d) {
              const fromListing = listingToForm(d);
              initialForm = {
                ...fromListing,
                intro_acknowledged:
                  fromListing.intro_acknowledged || Boolean(localState?.form?.intro_acknowledged),
              };
            }
          } catch {
            /* use merged workflow data */
          }
          setDraftId(session.listing_id);
        } else if (draftParam) {
          const id = Number(draftParam);
          const drafts = await staysApi.myDrafts();
          const d = drafts.data.find((x) => x.id === id);
          if (d) {
            const fromListing = listingToForm(d);
            initialForm = {
              ...fromListing,
              intro_acknowledged:
                fromListing.intro_acknowledged || Boolean(localState?.form?.intro_acknowledged),
            };
            setDraftId(d.id);
          }
        }

        const urlStep =
          rawStep && ALL_STEPS.includes(rawStep as WizardStep)
            ? normalizeWizardStep(rawStep, session.type)
            : null;
        // Progress API does not know `intro` — ask for first home step when URL is on the gate.
        const progressRequestStep =
          urlStep === 'intro' ? 'place' : urlStep ?? undefined;
        const progress = await refreshProgress(wfId!, progressRequestStep);
        const serverStep = normalizeWizardStep(progress.allowed_step, session.type);

        if (progress.step_access_denied && urlStep && urlStep !== 'intro') {
          setInfo(`You cannot open "${urlStep}" yet. Continuing at "${serverStep}".`);
        }

        const gateIntro = shouldShowIntro(initialForm, serverStep, urlStep);
        const activeStep: WizardStep = gateIntro
          ? 'intro'
          : serverStep === 'intro'
            ? 'place'
            : serverStep;
        if (!gateIntro && !initialForm.intro_acknowledged) {
          initialForm = { ...initialForm, intro_acknowledged: true };
        }

        setWorkflowId(wfId);
        setWorkflowType(session.type);
        setForm(initialForm);
        setStep(activeStep);

        const q = new URLSearchParams();
        q.set('workflowId', wfId!);
        q.set('step', activeStep);
        if (session.listing_id) q.set('draftId', String(session.listing_id));
        else if (draftParam) q.set('draftId', draftParam);
        setSearch(q, { replace: true });
        persistLocal(initialForm, activeStep, wfId!, session.listing_id ?? (draftParam ? Number(draftParam) : null));
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : 'شروع فرایند ممکن نشد');
      } finally {
        setHydrated(true);
      }
    };

    void load();
  }, [userId, hydrated, workflowParam, draftParam, rawStep, setSearch, refreshProgress, persistLocal]);

  const ensureExperienceSession = async (listingId: number, nextForm: HostWizardForm) => {
    if (nextForm.offering_type !== 'experience' || !nextForm.session_starts_at) return;
    const start = new Date(nextForm.session_starts_at);
    const end = new Date(start);
    end.setHours(end.getHours() + 3);
    const sessions = await staysApi.getListingSessions(listingId);
    if (sessions.data.length > 0) return;
    await staysApi.createListingSession(listingId, {
      starts_at: start.toISOString(),
      ends_at: end.toISOString(),
      capacity: nextForm.session_capacity,
      label: activityLabel(
        EXPERIENCE_CATALOG,
        nextForm.offering_profile.category,
        nextForm.offering_profile.activity_preset,
        nextForm.offering_profile.activity_custom,
      ),
    });
  };

  const onNext = async () => {
    if (!workflowId) return;

    // Step 0 (intro): client-only acknowledge → Phase 1 (place) for Iranian home flow.
    if (step === 'intro') {
      const nextForm: HostWizardForm = {
        ...form,
        intro_acknowledged: true,
        offering_type: form.offering_type || 'home',
      };
      setForm(nextForm);
      setError(null);
      setInfo(null);
      const firstStep: WizardStep =
        nextForm.offering_type === 'experience' || nextForm.offering_type === 'service'
          ? 'offering'
          : 'place';
      goToStep(firstStep, workflowId, draftId, nextForm);
      return;
    }

    let nextForm = form;
    if (step === 'location' || step === 'place') {
      nextForm = await ensureFormGeocoded(form);
      if (nextForm !== form) {
        setForm(nextForm);
        persistLocal(nextForm, step, workflowId, draftId);
      }
    }
    const validation = validateStep(step, nextForm);
    if (!validation.ok) {
      setError(validation.message);
      return;
    }
    setError(null);
    setInfo(null);
    setSaving(true);
    try {
      const res = await staysApi.updateWorkflowStep(workflowId, {
        step,
        data: formToStepPayload(nextForm),
      });

      const wfId = res.workflow_id;
      setWorkflowId(wfId);
      setWorkflowType(res.type);
      setDraftId(res.listing_id);
      setInfo(res.message);
      await refreshProgress(wfId, res.current_step);

      if (res.switched_workflow) {
        setForm(
          mergeFormFromWorkflow(
            { type: res.type, data: res.data ?? {} },
            { ...nextForm, intro_acknowledged: true },
          ),
        );
      }

      if (res.next_step) {
        goToStep(res.next_step as WizardStep, wfId, res.listing_id);
      } else {
        setStep(res.current_step as WizardStep);
      }
    } catch (e: unknown) {
      const err = e as Error & { expected_step?: string };
      if (err.expected_step) {
        setError(err.message);
        goToStep(err.expected_step as WizardStep, workflowId, draftId);
      } else {
        setError(err.message || 'ادامهٔ فرایند ممکن نشد');
      }
    } finally {
      setSaving(false);
    }
  };

  const onBack = async () => {
    if (!workflowId) return;
    setError(null);

    if (step === 'intro') {
      nav('/host/listings');
      return;
    }

    // From Phase 1 back to client-only intro (no workflowBack).
    if (step === 'place' || step === 'offering') {
      goToStep('intro', workflowId, draftId);
      return;
    }

    setSaving(true);
    try {
      const res = await staysApi.workflowBack(workflowId);
      await refreshProgress(workflowId, res.data.current_step);
      goToStep(res.data.current_step as WizardStep, workflowId, draftId);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'بازگشت ممکن نشد');
    } finally {
      setSaving(false);
    }
  };

  const saveDraft = async (nextForm = form): Promise<number> => {
    if (!workflowId) throw new Error('فرایند فعالی وجود ندارد');
    const syncStep = step === 'intro' ? 'place' : step;
    const res = await staysApi.workflowSync(workflowId, {
      step: syncStep,
      data: formToStepPayload(nextForm),
    });
    if (res.data.listing_id) setDraftId(res.data.listing_id);
    persistLocal(nextForm, step, workflowId, res.data.listing_id);
    return res.data.listing_id ?? 0;
  };

  const onSaveAndExit = async () => {
    setError(null);
    setSaving(true);
    try {
      const listingId = await saveDraft();
      // Persist resume pointer so dashboard ?draftId= reopens the SAME workflow session.
      if (workflowId && listingId) {
        saveDraftResumePointer(listingId, workflowId, step);
        persistLocal(form, step, workflowId, listingId);
      }
      // Clear active in-progress wizard so "new listing" does not silently resume this draft.
      clearWizardState();
      if (workflowId && listingId) {
        saveDraftResumePointer(listingId, workflowId, step);
      }
      nav('/host/listings');
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'ذخیرهٔ پیش‌نویس ممکن نشد');
    } finally {
      setSaving(false);
    }
  };

  const fillDemoData = async () => {
    setError(null);
    const demo = createDemoHostForm();
    setForm(demo);
    setSaving(true);
    try {
      await saveDraft(demo);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'اعمال دادهٔ نمونه ممکن نشد');
    } finally {
      setSaving(false);
    }
  };

  const onPublish = async () => {
    if (!workflowId) return;
    setError(null);
    setSaving(true);
    try {
      let nextForm = await ensureFormGeocoded(form);
      if (nextForm !== form) {
        setForm(nextForm);
        persistLocal(nextForm, step, workflowId, draftId);
      }
      const syncRes = await staysApi.workflowSync(workflowId, {
        step,
        data: formToStepPayload(nextForm),
      });
      const listingIdBeforeComplete = draftId ?? syncRes.data.listing_id ?? null;
      if (nextForm.offering_type === 'experience' && listingIdBeforeComplete) {
        await ensureExperienceSession(listingIdBeforeComplete, nextForm);
      }
      await staysApi.workflowComplete(workflowId);
      clearWizardState();
      // Pick up is_host=true from completeWorkflow so RequireHost does not lock out.
      await refresh();
      await setViewMode('host');
      nav('/host/listings');
    } catch (e: unknown) {
      const err = e as Error & { expected_step?: string };
      if (err.expected_step) {
        setError(err.message);
        goToStep(err.expected_step as WizardStep, workflowId, draftId);
      } else {
        setError(err.message || 'انتشار ممکن نشد');
      }
    } finally {
      setSaving(false);
    }
  };

  const stepIndex = wizardSteps.indexOf(step);
  const flowSteps: WizardStep[] = wizardSteps.filter((s) => s !== 'intro');
  const flowIndex = flowSteps.indexOf(step);
  const progress =
    step === 'intro'
      ? 0
      : flowSteps.length
        ? ((Math.max(flowIndex, 0) + 1) / flowSteps.length) * 100
        : 0;

  return {
    step,
    wizardSteps,
    stepIndex,
    progress,
    progressSteps,
    form,
    patchForm,
    draftId,
    workflowId,
    error,
    info,
    saving,
    hydrated,
    draftSavedAt,
    onNext,
    onBack,
    onSaveAndExit,
    onPublish,
    saveDraft,
    fillDemoData,
    isDemoMode,
    canGoBack: stepIndex > 0,
    isLastStep: stepIndex === wizardSteps.length - 1 && step !== 'intro',
  };
}
