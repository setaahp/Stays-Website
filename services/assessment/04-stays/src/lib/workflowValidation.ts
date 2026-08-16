import type { WorkflowStep, WorkflowType } from './workflowSteps.js';

export type WizardFormData = {
  offering_type?: string;
  offering_profile?: {
    category?: string;
    activity_preset?: string;
    activity_custom?: string;
    extra_notes?: string;
    environment_type?: string;
    requires_marriage_certificate?: boolean;
    party_policy?: string;
    pets_policy?: string;
    province?: string;
    neighborhood?: string;
    plaque?: string;
    unit?: string;
    landline_phone?: string;
    postal_code?: string;
  };
  property_type?: string;
  room_type?: string;
  environment_type?: string;
  title?: string;
  description?: string;
  description_space?: string;
  description_access?: string;
  description_other?: string;
  city?: string;
  country?: string;
  address?: string;
  province?: string;
  neighborhood?: string;
  plaque?: string;
  unit?: string;
  landline_phone?: string;
  postal_code?: string;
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
  check_in_time?: string;
  check_out_time?: string;
  access_instructions?: string;
  instant_book?: boolean;
  cancellation_policy?: string;
  available_from?: string;
  blocked_dates?: string[];
  requires_marriage_certificate?: boolean;
  party_policy?: string;
  pets_policy?: string;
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
    case 'place':
    case 'property':
    case 'placement':
    case 'details':
    case 'location': {
      if (type === 'home') {
        if (!data.property_type) {
          throw new WorkflowValidationError('Select a property type.', 'STEP_DATA');
        }
        if (!data.room_type) {
          throw new WorkflowValidationError('Select how much of the place guests will have.', 'STEP_DATA');
        }
        const env = data.environment_type || data.offering_profile?.environment_type;
        if (!env) {
          throw new WorkflowValidationError('Select the area environment type.', 'STEP_DATA');
        }
        const province = data.province || data.offering_profile?.province;
        if (!province?.trim()) {
          throw new WorkflowValidationError('Select a province.', 'STEP_DATA');
        }
      }
      if (!data.city?.trim()) throw new WorkflowValidationError('City is required.', 'STEP_DATA');
      if (!data.address?.trim()) {
        throw new WorkflowValidationError('Address or meeting point is required.', 'STEP_DATA');
      }
      if (type !== 'home') {
        const province = data.province || data.offering_profile?.province;
        if (!province?.trim()) {
          throw new WorkflowValidationError('Select a province.', 'STEP_DATA');
        }
      }
      if (data.latitude == null || data.longitude == null) {
        throw new WorkflowValidationError('Set your location on the map.', 'STEP_DATA');
      }
      return;
    }
    case 'capacity':
    case 'basics':
    case 'amenities': {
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
      if (!data.amenities?.length) {
        throw new WorkflowValidationError('Select at least one amenity.', 'STEP_DATA');
      }
      return;
    }
    case 'notes':
      return;
    case 'content':
    case 'photos':
    case 'title':
    case 'description': {
      if (!data.photos?.length) {
        throw new WorkflowValidationError('Add at least one photo.', 'STEP_DATA');
      }
      if (type === 'home' && data.photos.length < 3) {
        throw new WorkflowValidationError('Add at least 3 photos.', 'STEP_DATA');
      }
      if (type === 'home' && (step === 'content' || step === 'photos' || step === 'title' || step === 'description')) {
        if (!data.title?.trim()) {
          throw new WorkflowValidationError('Enter a listing title.', 'STEP_DATA');
        }
        if (data.title.trim().length > 45) {
          throw new WorkflowValidationError('Title must be 45 characters or fewer.', 'STEP_DATA');
        }
        if (!hasDescriptionContent(data)) {
          throw new WorkflowValidationError('Add a description for your listing.', 'STEP_DATA');
        }
      }
      return;
    }
    case 'pricing':
    case 'availability': {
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
      if (type === 'home') {
        const party = data.party_policy || data.offering_profile?.party_policy;
        const pets = data.pets_policy || data.offering_profile?.pets_policy;
        if (!party) {
          throw new WorkflowValidationError('Select a party policy.', 'STEP_DATA');
        }
        if (!pets) {
          throw new WorkflowValidationError('Select a pets policy.', 'STEP_DATA');
        }
      }
      return;
    }
    case 'review':
      return;
    default:
      throw new WorkflowValidationError(`Unknown step: ${step}`, 'INVALID_STEP');
  }
}
