import type { WorkflowStep, WorkflowType } from './workflowSteps.js';

export type WizardFormData = {
  offering_type?: string;
  offering_profile?: {
    category?: string;
    activity_preset?: string;
    activity_custom?: string;
    extra_notes?: string;
  };
  property_type?: string;
  room_type?: string;
  title?: string;
  description?: string;
  city?: string;
  country?: string;
  address?: string;
  latitude?: number | null;
  longitude?: number | null;
  amenities?: string[];
  photos?: string[];
  max_guests?: number;
  bedrooms?: number;
  beds?: number;
  baths?: number;
  price_per_night?: number;
  cleaning_fee?: number;
  instant_book?: boolean;
  cancellation_policy?: string;
  available_from?: string;
  blocked_dates?: string[];
  session_starts_at?: string;
  session_capacity?: number;
};

export class WorkflowValidationError extends Error {
  constructor(
    message: string,
    readonly code: 'INVALID_STEP' | 'STEP_DATA' | 'WRONG_STEP' | 'TYPE_MISMATCH',
    readonly expectedStep?: string,
  ) {
    super(message);
    this.name = 'WorkflowValidationError';
  }
}

function profileActivityOk(form: WizardFormData): boolean {
  const p = form.offering_profile ?? {};
  if (p.activity_preset === 'custom' || p.activity_custom?.trim()) {
    return (p.activity_custom?.trim().length ?? 0) >= 3;
  }
  return Boolean(p.activity_preset);
}

export function validateStepData(
  step: WorkflowStep,
  type: WorkflowType,
  data: WizardFormData,
): void {
  switch (step) {
    case 'offering': {
      const offering = data.offering_type as WorkflowType | undefined;
      if (!offering || !['home', 'experience', 'service'].includes(offering)) {
        throw new WorkflowValidationError('Choose what you want to offer.', 'STEP_DATA');
      }
      return;
    }
    case 'category':
      if (!data.offering_profile?.category) {
        throw new WorkflowValidationError(
          type === 'service' ? 'Select a service category.' : 'Select an experience type.',
          'STEP_DATA',
        );
      }
      return;
    case 'activity':
      if (!profileActivityOk(data)) {
        throw new WorkflowValidationError(
          'Pick a specific activity or describe what guests will do (at least 3 characters).',
          'STEP_DATA',
        );
      }
      return;
    case 'details':
      if (!data.property_type) {
        throw new WorkflowValidationError('Select a property type.', 'STEP_DATA');
      }
      if (!data.room_type) {
        throw new WorkflowValidationError('Select how much of the place guests will have.', 'STEP_DATA');
      }
      return;
    case 'location':
      if (!data.city?.trim()) throw new WorkflowValidationError('City is required.', 'STEP_DATA');
      if (!data.address?.trim()) {
        throw new WorkflowValidationError('Address or meeting point is required.', 'STEP_DATA');
      }
      if (data.latitude == null || data.longitude == null) {
        throw new WorkflowValidationError('Set your location on the map.', 'STEP_DATA');
      }
      return;
    case 'notes':
      return;
    case 'amenities':
      if (!data.amenities?.length) {
        throw new WorkflowValidationError('Select at least one amenity.', 'STEP_DATA');
      }
      return;
    case 'photos':
      if (!data.photos?.length) {
        throw new WorkflowValidationError('Add at least one photo.', 'STEP_DATA');
      }
      return;
    case 'pricing':
      if (!data.price_per_night || data.price_per_night < 1) {
        throw new WorkflowValidationError(
          type === 'experience' ? 'Set a price per person.' : 'Set a price.',
          'STEP_DATA',
        );
      }
      if (type === 'experience' && (!data.max_guests || data.max_guests < 1)) {
        throw new WorkflowValidationError('Set maximum guests per session.', 'STEP_DATA');
      }
      if (type === 'experience' && !data.session_starts_at) {
        throw new WorkflowValidationError('Add at least one upcoming session (date & time).', 'STEP_DATA');
      }
      return;
    default:
      throw new WorkflowValidationError(`Unknown step: ${step}`, 'INVALID_STEP');
  }
}
