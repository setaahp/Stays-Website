import type { WorkflowSession } from '../api/client';
import { createEmptyForm } from './storage';
import type { HostWizardForm, OfferingType, WizardStep } from './types';
import { EMPTY_OFFERING_PROFILE } from './types';

export function mergeFormFromWorkflow(
  session: Pick<WorkflowSession, 'type' | 'data'>,
  base?: HostWizardForm,
): HostWizardForm {
  const form: HostWizardForm = base ? { ...base } : createEmptyForm();
  form.offering_type = (session.type as OfferingType) || form.offering_type || 'home';

  for (const value of Object.values(session.data)) {
    if (!value || typeof value !== 'object') continue;
    const slice = value as Partial<HostWizardForm>;
    if (slice.offering_profile) {
      form.offering_profile = { ...form.offering_profile, ...slice.offering_profile };
    }
    Object.assign(form, {
      ...slice,
      offering_profile: form.offering_profile,
      offering_type: (session.type as OfferingType) || form.offering_type,
    });
  }

  // Hydrate Iranian extras from offering_profile when top-level fields are empty.
  const p = form.offering_profile;
  if (!form.environment_type && p.environment_type) form.environment_type = p.environment_type;
  if (!form.party_policy && p.party_policy) form.party_policy = p.party_policy;
  if (!form.pets_policy && p.pets_policy) form.pets_policy = p.pets_policy;
  if (!form.requires_marriage_certificate && p.requires_marriage_certificate) {
    form.requires_marriage_certificate = true;
  }
  if (!form.province && p.province) form.province = p.province;
  if (!form.neighborhood && p.neighborhood) form.neighborhood = p.neighborhood;
  if (!form.plaque && p.plaque) form.plaque = p.plaque;
  if (!form.unit && p.unit) form.unit = p.unit;
  if (!form.landline_phone && p.landline_phone) form.landline_phone = p.landline_phone;
  if (!form.postal_code && p.postal_code) form.postal_code = p.postal_code;

  if (!form.offering_profile.category && form.offering_profile === EMPTY_OFFERING_PROFILE) {
    form.offering_profile = { ...EMPTY_OFFERING_PROFILE };
  }

  return form;
}

export function serverStepOrDefault(session: WorkflowSession): WizardStep {
  return session.current_step as WizardStep;
}

/** Persist Iranian policy fields inside offering_profile for draft/listing JSON. */
export function formToStepPayload(form: HostWizardForm): Record<string, unknown> {
  return {
    ...form,
    offering_type: form.offering_type || 'home',
    offering_profile: {
      ...form.offering_profile,
      environment_type: form.environment_type || form.offering_profile.environment_type || '',
      requires_marriage_certificate: form.requires_marriage_certificate,
      party_policy: form.party_policy || form.offering_profile.party_policy || '',
      pets_policy: form.pets_policy || form.offering_profile.pets_policy || '',
      province: form.province || form.offering_profile.province || '',
      neighborhood: form.neighborhood || form.offering_profile.neighborhood || '',
      plaque: form.plaque || form.offering_profile.plaque || '',
      unit: form.unit || form.offering_profile.unit || '',
      landline_phone: form.landline_phone || form.offering_profile.landline_phone || '',
      postal_code: form.postal_code || form.offering_profile.postal_code || '',
    },
  };
}
