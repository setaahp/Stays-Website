import type { OfferingType, WizardStep } from './types';

export const HOME_WIZARD_STEPS: WizardStep[] = [
  'offering',
  'details',
  'location',
  'amenities',
  'photos',
  'pricing',
];

export const EXPERIENCE_WIZARD_STEPS: WizardStep[] = [
  'offering',
  'category',
  'activity',
  'location',
  'notes',
  'photos',
  'pricing',
];

export const SERVICE_WIZARD_STEPS: WizardStep[] = [
  'offering',
  'category',
  'activity',
  'location',
  'notes',
  'photos',
  'pricing',
];

export function getWizardSteps(offering: OfferingType | ''): WizardStep[] {
  if (offering === 'experience') return EXPERIENCE_WIZARD_STEPS;
  if (offering === 'service') return SERVICE_WIZARD_STEPS;
  return HOME_WIZARD_STEPS;
}

export const STEP_LABELS: Record<WizardStep, string> = {
  offering: 'What will you offer?',
  category: 'Category',
  activity: 'Specific activity',
  details: 'Property details',
  location: 'Location',
  notes: 'Extra details',
  amenities: 'Amenities',
  photos: 'Photos',
  pricing: 'Pricing & availability',
};

export const STEP_HEADINGS: Record<WizardStep, string> = {
  offering: 'Which of these best describes your place?',
  category: 'What type of experience or service is it?',
  activity: 'What exactly will guests do?',
  details: 'What kind of place will guests have?',
  location: 'Where will this take place?',
  notes: 'Anything else guests should know?',
  amenities: 'Tell guests what your place has to offer',
  photos: 'Add some photos',
  pricing: 'Now, set your price and availability',
};

export const STORAGE_KEY = 'stays_host_wizard_v1';

export const DEFAULT_PHOTO =
  'https://upload.wikimedia.org/wikipedia/commons/thumb/8/87/2018-09-26_Iran%2C_Tehran%2C_Azadi_Tower_%281%29.jpg/1280px-2018-09-26_Iran%2C_Tehran%2C_Azadi_Tower_%281%29.jpg';

export const PROPERTY_TYPES = [
  { value: 'apartment', label: 'Apartment' },
  { value: 'house', label: 'House' },
  { value: 'villa', label: 'Villa' },
  { value: 'townhouse', label: 'Townhouse' },
  { value: 'cabin', label: 'Cabin' },
] as const;

export const ROOM_TYPES = [
  { value: 'entire_place', label: 'Entire place', hint: 'Guests have the whole place to themselves.' },
  { value: 'private_room', label: 'A room', hint: 'Guests have their own room in a home, plus shared spaces.' },
  { value: 'shared_room', label: 'A shared room', hint: 'Guests sleep in a shared room.' },
] as const;

export const AMENITY_KEYS = [
  'wifi',
  'kitchen',
  'washer',
  'ac',
  'parking',
  'pool',
  'breakfast',
  'beach_access',
  'workspace',
  'tv',
  'heating',
  'elevator',
] as const;

export const CITY_COORDS: Record<string, { lat: number; lng: number }> = {
  Tehran: { lat: 35.6892, lng: 51.389 },
  Isfahan: { lat: 32.6546, lng: 51.668 },
  Shiraz: { lat: 29.5918, lng: 52.5837 },
  Mashhad: { lat: 36.2605, lng: 59.6168 },
  Tabriz: { lat: 38.08, lng: 46.2919 },
  Yazd: { lat: 31.8974, lng: 54.3569 },
  Kerman: { lat: 30.2839, lng: 57.0834 },
  Rasht: { lat: 37.2808, lng: 49.5832 },
  Qom: { lat: 34.6416, lng: 50.8746 },
  Kish: { lat: 26.557, lng: 53.98 },
  'Bandar Abbas': { lat: 27.1865, lng: 56.2808 },
};
