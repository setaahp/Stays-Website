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
  offering: 'نوع پیشنهاد',
  category: 'دسته‌بندی',
  activity: 'فعالیت',
  details: 'جزئیات ملک',
  location: 'موقعیت',
  notes: 'توضیحات بیشتر',
  amenities: 'امکانات',
  photos: 'عکس‌ها',
  pricing: 'قیمت و دسترس‌پذیری',
};

export const STEP_HEADINGS: Record<WizardStep, string> = {
  offering: 'چه چیزی می‌خواهی ارائه دهی؟',
  category: 'چه نوع تجربه یا خدمتی است؟',
  activity: 'مهمان‌ها دقیقاً چه کاری انجام می‌دهند؟',
  details: 'مهمان‌ها چه فضایی در اختیار دارند؟',
  location: 'این پیشنهاد کجا برگزار می‌شود؟',
  notes: 'چیز دیگری هست که مهمان بداند؟',
  amenities: 'امکانات محل‌ات را مشخص کن',
  photos: 'چند عکس اضافه کن',
  pricing: 'قیمت و دسترس‌پذیری را تنظیم کن',
};

export const STORAGE_KEY = 'stays_host_wizard_v1';

export const DEFAULT_PHOTO =
  'https://upload.wikimedia.org/wikipedia/commons/thumb/8/87/2018-09-26_Iran%2C_Tehran%2C_Azadi_Tower_%281%29.jpg/1280px-2018-09-26_Iran%2C_Tehran%2C_Azadi_Tower_%281%29.jpg';

export const PROPERTY_TYPES = [
  { value: 'apartment', label: 'آپارتمان' },
  { value: 'house', label: 'خانه' },
  { value: 'villa', label: 'ویلا' },
  { value: 'townhouse', label: 'خانهٔ شهری' },
  { value: 'cabin', label: 'کلبه' },
] as const;

export const ROOM_TYPES = [
  { value: 'entire_place', label: 'کل واحد', hint: 'مهمان تمام فضا را در اختیار دارد.' },
  { value: 'private_room', label: 'اتاق خصوصی', hint: 'اتاق اختصاصی به‌علاوه فضاهای مشترک.' },
  { value: 'shared_room', label: 'اتاق مشترک', hint: 'مهمان در اتاق مشترک می‌خوابد.' },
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
  تهران: { lat: 35.6892, lng: 51.389 },
  اصفهان: { lat: 32.6546, lng: 51.668 },
  شیراز: { lat: 29.5918, lng: 52.5837 },
  مشهد: { lat: 36.2605, lng: 59.6168 },
  تبریز: { lat: 38.08, lng: 46.2919 },
  یزد: { lat: 31.8974, lng: 54.3569 },
  کرمان: { lat: 30.2839, lng: 57.0834 },
  رشت: { lat: 37.2808, lng: 49.5832 },
  قم: { lat: 34.6416, lng: 50.8746 },
  کیش: { lat: 26.557, lng: 53.98 },
  'بندر عباس': { lat: 27.1865, lng: 56.2808 },
};
