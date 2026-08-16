export type OfferingType = 'home' | 'experience' | 'service';

export type EnvironmentType =
  | 'jungle'
  | 'coastal'
  | 'mountain'
  | 'desert'
  | 'village'
  | 'urban'
  | '';

export type LocalPolicyValue = 'allowed' | 'not_allowed' | 'with_approval' | '';

export type WizardStep =
  | 'intro'
  | 'offering'
  | 'category'
  | 'activity'
  /** Home Step 1 — type, environment & location */
  | 'place'
  /** Home Step 2 — capacity & Iranian amenities */
  | 'capacity'
  /** Home Step 3 — photos, title, description */
  | 'content'
  /** Home Step 4 — pricing & local policies */
  | 'pricing'
  | 'review'
  | 'notes'
  | 'photos'
  | 'location'
  /** @deprecated legacy home steps — normalized via normalizeWizardStep */
  | 'property'
  | 'placement'
  | 'basics'
  | 'amenities'
  | 'title'
  | 'description'
  | 'availability'
  | 'details';

export type OfferingProfile = {
  category: string;
  activity_preset: string;
  activity_custom: string;
  extra_notes: string;
  /** Experience detail timeline steps (optional). */
  what_youll_do?: Array<{ title: string; description: string; photo_url?: string | null }>;
  environment_type?: EnvironmentType;
  requires_marriage_certificate?: boolean;
  party_policy?: LocalPolicyValue;
  pets_policy?: LocalPolicyValue;
  province?: string;
  neighborhood?: string;
  plaque?: string;
  unit?: string;
  landline_phone?: string;
  postal_code?: string;
};

export type HostWizardForm = {
  /** Client-only: host acknowledged onboarding intro (Step 0). */
  intro_acknowledged: boolean;
  offering_type: OfferingType | '';
  offering_profile: OfferingProfile;
  property_type: string;
  room_type: string;
  /** بافت منطقه */
  environment_type: EnvironmentType;
  title: string;
  description: string;
  description_space: string;
  description_access: string;
  description_other: string;
  city: string;
  country: string;
  address: string;
  /** استان — required for home place step */
  province: string;
  /** محله — free text (no neighborhood cascade dataset yet) */
  neighborhood: string;
  /** پلاک */
  plaque: string;
  /** واحد */
  unit: string;
  /** تلفن ثابت */
  landline_phone: string;
  /** کدپستی */
  postal_code: string;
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
  /** پنج‌شنبه/جمعه و ایام پیک */
  weekend_price: number | null;
  smart_pricing: boolean;
  smart_pricing_min: number;
  smart_pricing_max: number;
  min_nights: number;
  max_nights: number;
  check_in_time: string;
  check_out_time: string;
  access_instructions: string;
  instant_book: boolean;
  cancellation_policy: string;
  available_from: string;
  blocked_dates: string[];
  /** ارائه سند ازدواج الزامی است */
  requires_marriage_certificate: boolean;
  party_policy: LocalPolicyValue;
  pets_policy: LocalPolicyValue;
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

const LEGACY_HOME_STEP_MAP: Record<string, WizardStep> = {
  details: 'place',
  property: 'place',
  placement: 'place',
  location: 'place',
  basics: 'capacity',
  amenities: 'capacity',
  photos: 'content',
  title: 'content',
  description: 'content',
  availability: 'pricing',
  offering: 'place',
};

/** Map legacy workflow step ids to the current home flow. */
export function normalizeWizardStep(
  step: string,
  offering: OfferingType | '' = 'home',
): WizardStep {
  if (offering === 'experience' || offering === 'service') {
    if (step === 'details') return 'offering';
    return step as WizardStep;
  }
  const mapped = LEGACY_HOME_STEP_MAP[step];
  if (mapped) return mapped;
  return step as WizardStep;
}
