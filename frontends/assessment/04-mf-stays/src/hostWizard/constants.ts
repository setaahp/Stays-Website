import type { OfferingType, WizardStep } from './types';

export const HOME_WIZARD_STEPS: WizardStep[] = [
  'offering',
  'property',
  'placement',
  'location',
  'basics',
  'amenities',
  'photos',
  'title',
  'description',
  'pricing',
  'availability',
  'review',
];

export const EXPERIENCE_WIZARD_STEPS: WizardStep[] = [
  'offering',
  'category',
  'activity',
  'location',
  'notes',
  'photos',
  'pricing',
  'review',
];

export const SERVICE_WIZARD_STEPS: WizardStep[] = [
  'offering',
  'category',
  'activity',
  'location',
  'notes',
  'photos',
  'pricing',
  'review',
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
  property: 'نوع ملک',
  placement: 'نوع اقامت',
  details: 'جزئیات ملک',
  location: 'موقعیت',
  basics: 'ظرفیت',
  notes: 'توضیحات بیشتر',
  amenities: 'امکانات',
  photos: 'عکس‌ها',
  title: 'عنوان',
  description: 'توضیحات',
  pricing: 'قیمت',
  availability: 'دسترس‌پذیری',
  review: 'بازبینی',
};

export const STEP_HEADINGS: Record<WizardStep, string> = {
  offering: 'چه چیزی می‌خواهی ارائه دهی؟',
  category: 'چه نوع تجربه یا خدمتی است؟',
  activity: 'مهمان‌ها دقیقاً چه کاری انجام می‌دهند؟',
  property: 'کدام یک ملک تو را بهتر توصیف می‌کند؟',
  placement: 'مهمان چه فضایی در اختیار دارد؟',
  details: 'مهمان‌ها چه فضایی در اختیار دارند؟',
  location: 'این اقامتگاه کجاست؟',
  basics: 'ظرفیت و تخت‌ها را مشخص کن',
  notes: 'چیز دیگری هست که مهمان بداند؟',
  amenities: 'امکانات محل‌ات را مشخص کن',
  photos: 'عکس‌های جذاب اضافه کن',
  title: 'عنوانی کوتاه و جذاب انتخاب کن',
  description: 'دربارهٔ اقامتگاهت بنویس',
  pricing: 'قیمت پایه را تنظیم کن',
  availability: 'دسترس‌پذیری و قوانین رزرو',
  review: 'پیش از انتشار، یک‌بار دیگر ببین',
};

export const STEP_LEADS: Record<WizardStep, string> = {
  offering:
    'از اینجا شروع می‌کنیم. نوع پیشنهادت را انتخاب کن تا مراحل بعدی متناسب با آن نمایش داده شوند.',
  category: 'دسته‌ای را انتخاب کن که بهتر از همه توصیف‌کنندهٔ پیشنهادت باشد.',
  activity: 'جزئیات فعالیت را مشخص کن تا مهمان بداند دقیقاً چه تجربه‌ای در انتظارش است.',
  property: 'نوع ملک را انتخاب کن تا مهمان‌ها بدانند چه انتظاری داشته باشند.',
  placement: 'مشخص کن مهمان کل واحد را دارد یا فقط یک اتاق.',
  details: 'ظرفیت و نوع فضا را مشخص کن تا مهمان‌ها انتخاب آگاهانه‌تری داشته باشند.',
  location: 'آدرس را وارد کن و موقعیت دقیق را روی نقشه تنظیم کن.',
  basics: 'تعداد مهمان، اتاق خواب، تخت و حمام را مشخص کن.',
  notes: 'نکته‌های کاربردی را بنویس تا مهمان قبل از رزرو خیالش راحت باشد.',
  amenities: 'امکانات مهم را علامت بزن؛ مهمان‌ها بر اساس همین‌ها فیلتر می‌کنند.',
  photos: 'حداقل ۵ عکس واضح لازم است. اولین عکس، تصویر جلد می‌شود.',
  title: 'عنوان کوتاه و واضح — حداکثر ۳۲ نویسه.',
  description: 'فضا، دسترسی مهمان و نکات دیگر را توضیح بده.',
  pricing: 'قیمت پایه و درآمد تقریبی پس از کمیسیون را ببین.',
  availability: 'حداقل/حداکثر شب، رزرو آنی و سیاست لغو را تنظیم کن.',
  review: 'این همان چیزی است که مهمان‌ها می‌بینند. اگر همه‌چیز درست است، منتشر کن.',
};

export const STORAGE_KEY = 'stays_host_wizard_v1';

export const DEFAULT_PHOTO =
  'https://upload.wikimedia.org/wikipedia/commons/thumb/8/87/2018-09-26_Iran%2C_Tehran%2C_Azadi_Tower_%281%29.jpg/1280px-2018-09-26_Iran%2C_Tehran%2C_Azadi_Tower_%281%29.jpg';

export const TITLE_MAX_LENGTH = 32;

export const PHOTOS_MIN_COUNT = 5;

export const POPULAR_AMENITY_KEYS = [
  'wifi',
  'kitchen',
  'ac',
  'washer',
  'parking',
  'workspace',
  'tv',
  'heating',
  'pool',
  'breakfast',
] as const;

export const PROPERTY_TYPES = [
  { value: 'house', label: 'خانه' },
  { value: 'apartment', label: 'آپارتمان' },
  { value: 'guesthouse', label: 'مهمان‌سرا' },
  { value: 'hotel', label: 'هتل' },
  { value: 'villa', label: 'ویلا' },
  { value: 'cabin', label: 'کلبه' },
  { value: 'townhouse', label: 'خانهٔ شهری' },
] as const;

export const ROOM_TYPES = [
  { value: 'entire_place', label: 'کل واحد', hint: 'مهمان تمام فضا را در اختیار دارد.' },
  { value: 'private_room', label: 'اتاق خصوصی', hint: 'اتاق اختصاصی به‌علاوه فضاهای مشترک.' },
  { value: 'shared_room', label: 'اتاق مشترک', hint: 'مهمان در اتاق مشترک می‌خوابد.' },
] as const;

export const CANCELLATION_POLICIES = [
  {
    value: 'flexible',
    label: 'انعطاف‌پذیر',
    summary: 'تا ۱ روز قبل از ورود: بازگشت کامل · کمتر از ۱ روز: بدون بازگشت',
  },
  {
    value: 'moderate',
    label: 'متوسط',
    summary: 'تا ۵ روز قبل: ۱۰۰٪ · کمتر از ۵ روز تا ورود: ۵۰٪ · بعد از ورود: ۰٪',
  },
  {
    value: 'strict',
    label: 'سخت‌گیرانه',
    summary: 'تا ۷ روز قبل: ۵۰٪ · کمتر از ۷ روز: بدون بازگشت',
  },
] as const;

/** @deprecated use amenityCatalog */
export const AMENITY_KEYS = POPULAR_AMENITY_KEYS;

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

export const HOST_SERVICE_FEE_PCT = 0.03;
