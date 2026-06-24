export type OfferingType = 'home' | 'experience' | 'service';

export type WizardStep =
  | 'offering'
  | 'category'
  | 'activity'
  | 'details'
  | 'location'
  | 'notes'
  | 'amenities'
  | 'photos'
  | 'pricing';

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
