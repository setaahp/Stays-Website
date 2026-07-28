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
  description_space?: string;
  description_access?: string;
  description_other?: string;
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
  weekend_price?: number | null;
  smart_pricing?: boolean;
  smart_pricing_min?: number;
  smart_pricing_max?: number;
  min_nights?: number;
  max_nights?: number;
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

function hasDescriptionContent(form: WizardFormData): boolean {
  return Boolean(
    form.description?.trim() ||
      form.description_space?.trim() ||
      form.description_access?.trim() ||
      form.description_other?.trim(),
  );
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
    case 'property':
    case 'details':
      if (!data.property_type) {
        throw new WorkflowValidationError('Select a property type.', 'STEP_DATA');
      }
      return;
    case 'placement':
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
    case 'basics':
      if (!data.max_guests || data.max_guests < 1) {
        throw new WorkflowValidationError('Set at least 1 guest.', 'STEP_DATA');
      }
      if (data.bedrooms == null || data.bedrooms < 0) {
        throw new WorkflowValidationError('Set number of bedrooms.', 'STEP_DATA');
      }
      if (!data.beds || data.beds < 1) {
        throw new WorkflowValidationError('Set at least 1 bed.', 'STEP_DATA');
      }
      if (!data.baths || data.baths < 1) {
        throw new WorkflowValidationError('Set at least 1 bathroom.', 'STEP_DATA');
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
      if (type === 'home' && data.photos.length < 5) {
        throw new WorkflowValidationError('Add at least 5 photos.', 'STEP_DATA');
      }
      return;
    case 'title':
      if (!data.title?.trim()) {
        throw new WorkflowValidationError('Enter a listing title.', 'STEP_DATA');
      }
      if (data.title.trim().length > 32) {
        throw new WorkflowValidationError('Title must be 32 characters or fewer.', 'STEP_DATA');
      }
      return;
    case 'description':
      if (!hasDescriptionContent(data)) {
        throw new WorkflowValidationError('Add a description for your listing.', 'STEP_DATA');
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
    case 'availability':
      if (!data.cancellation_policy) {
        throw new WorkflowValidationError('Select a cancellation policy.', 'STEP_DATA');
      }
      if (!data.min_nights || data.min_nights < 1) {
        throw new WorkflowValidationError('Set minimum nights.', 'STEP_DATA');
      }
      if (!data.max_nights || data.max_nights < data.min_nights) {
        throw new WorkflowValidationError('Maximum nights must be at least minimum nights.', 'STEP_DATA');
      }
      return;
    case 'review':
      return;
    default:
      throw new WorkflowValidationError(`Unknown step: ${step}`, 'INVALID_STEP');
  }
}
