export type OfferingType = 'home' | 'experience' | 'service';

export type WizardStep =
  | 'offering'
  | 'category'
  | 'activity'
  | 'property'
  | 'placement'
  | 'location'
  | 'basics'
  | 'notes'
  | 'amenities'
  | 'photos'
  | 'title'
  | 'description'
  | 'pricing'
  | 'availability'
  | 'review'
  /** @deprecated use `property` */
  | 'details';

export type OfferingProfile = {
  category: string;
  activity_preset: string;
  activity_custom: string;
  extra_notes: string;
};

export type HostWizardForm = {
  offering_type: OfferingType | '';
  offering_profile: OfferingProfile;
  property_type: string;
  room_type: string;
  title: string;
  description: string;
  description_space: string;
  description_access: string;
  description_other: string;
  city: string;
  country: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  amenities: string[];
  photos: string[];
  max_guests: number;
  bedrooms: number;
  beds: number;
  baths: number;
  price_per_night: number;
  cleaning_fee: number;
  weekend_price: number | null;
  smart_pricing: boolean;
  smart_pricing_min: number;
  smart_pricing_max: number;
  min_nights: number;
  max_nights: number;
  instant_book: boolean;
  cancellation_policy: string;
  available_from: string;
  blocked_dates: string[];
  /** Experience: first session when publishing */
  session_starts_at: string;
  session_capacity: number;
};

export const EMPTY_OFFERING_PROFILE: OfferingProfile = {
  category: '',
  activity_preset: '',
  activity_custom: '',
  extra_notes: '',
};

export type WizardPersistedState = {
  workflowId: string | null;
  draftId: number | null;
  step: WizardStep;
  form: HostWizardForm;
  updatedAt: string;
};

/** Map legacy workflow step ids to the current home flow. */
export function normalizeWizardStep(step: string): WizardStep {
  if (step === 'details') return 'property';
  return step as WizardStep;
}
