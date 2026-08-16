import { STORAGE_KEY } from './constants';
import type { HostWizardForm, WizardPersistedState, WizardStep } from './types';
import { EMPTY_OFFERING_PROFILE } from './types';

export function createEmptyForm(): HostWizardForm {
  return {
    intro_acknowledged: false,
    offering_type: 'home',
    offering_profile: { ...EMPTY_OFFERING_PROFILE },
    property_type: 'apartment',
    room_type: 'entire_place',
    environment_type: '',
    title: '',
    description: '',
    description_space: '',
    description_access: '',
    description_other: '',
    city: '',
    country: 'ایران',
    address: '',
    province: '',
    neighborhood: '',
    plaque: '',
    unit: '',
    landline_phone: '',
    postal_code: '',
    latitude: null,
    longitude: null,
    amenities: [],
    photos: [],
    max_guests: 2,
    bedrooms: 1,
    beds: 1,
    baths: 1,
    price_per_night: 50,
    cleaning_fee: 0,
    weekend_price: null,
    smart_pricing: false,
    smart_pricing_min: 0,
    smart_pricing_max: 0,
    min_nights: 1,
    max_nights: 365,
    check_in_time: '15:00',
    check_out_time: '11:00',
    access_instructions: '',
    instant_book: false,
    cancellation_policy: 'moderate',
    available_from: '',
    blocked_dates: [],
    requires_marriage_certificate: false,
    party_policy: '',
    pets_policy: '',
    session_starts_at: '',
    session_capacity: 8,
  };
}

export function loadWizardState(): WizardPersistedState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WizardPersistedState;
    return {
      ...parsed,
      form: {
        ...createEmptyForm(),
        ...parsed.form,
        offering_profile: {
          ...EMPTY_OFFERING_PROFILE,
          ...parsed.form?.offering_profile,
        },
      },
    };
  } catch {
    return null;
  }
}

export function saveWizardState(state: WizardPersistedState): void {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ ...state, updatedAt: new Date().toISOString() }),
  );
}

export function clearWizardState(): void {
  localStorage.removeItem(STORAGE_KEY);
}

/** Durable resume hint after Save & Exit (workflow stays in DB; this helps URL-less recovery). */
export function saveDraftResumePointer(draftId: number, workflowId: string, step: WizardStep): void {
  try {
    localStorage.setItem(
      `${STORAGE_KEY}:resume:${draftId}`,
      JSON.stringify({ workflowId, draftId, step, updatedAt: new Date().toISOString() }),
    );
  } catch {
    /* ignore */
  }
}

export function loadDraftResumePointer(
  draftId: number,
): { workflowId: string; draftId: number; step: WizardStep } | null {
  try {
    const raw = localStorage.getItem(`${STORAGE_KEY}:resume:${draftId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { workflowId?: string; draftId?: number; step?: WizardStep };
    if (!parsed.workflowId) return null;
    return {
      workflowId: parsed.workflowId,
      draftId: parsed.draftId ?? draftId,
      step: (parsed.step as WizardStep) || 'place',
    };
  } catch {
    return null;
  }
}

export function stepIndex(step: WizardStep, steps: WizardStep[]): number {
  return steps.indexOf(step);
}
