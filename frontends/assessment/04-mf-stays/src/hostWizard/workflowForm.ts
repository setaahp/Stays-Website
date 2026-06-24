import type { WorkflowSession } from '../api/client';
import { createEmptyForm } from './storage';
import type { HostWizardForm, OfferingType, WizardStep } from './types';
import { EMPTY_OFFERING_PROFILE } from './types';

export function mergeFormFromWorkflow(
  session: Pick<WorkflowSession, 'type' | 'data'>,
  base?: HostWizardForm,
): HostWizardForm {
  const form: HostWizardForm = base ? { ...base } : createEmptyForm();
  form.offering_type = session.type as OfferingType;

  for (const value of Object.values(session.data)) {
    if (!value || typeof value !== 'object') continue;
    const slice = value as Partial<HostWizardForm>;
    if (slice.offering_profile) {
      form.offering_profile = { ...form.offering_profile, ...slice.offering_profile };
    }
    Object.assign(form, {
      ...slice,
      offering_profile: form.offering_profile,
      offering_type: session.type as OfferingType,
    });
  }

  if (!form.offering_profile.category && form.offering_profile === EMPTY_OFFERING_PROFILE) {
    form.offering_profile = { ...EMPTY_OFFERING_PROFILE };
  }

  return form;
}

export function serverStepOrDefault(session: WorkflowSession): WizardStep {
  return session.current_step as WizardStep;
}

export function formToStepPayload(form: HostWizardForm): Record<string, unknown> {
  return { ...form, offering_profile: { ...form.offering_profile } };
}
