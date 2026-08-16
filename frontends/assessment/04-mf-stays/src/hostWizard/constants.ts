import type { EnvironmentType, OfferingType, WizardStep } from './types';

/** Iranian home listing flow: intro + 5 steps. */
export const HOME_WIZARD_STEPS: WizardStep[] = [
  'intro',
  'place',
  'capacity',
  'content',
  'pricing',
  'review',
];

export const EXPERIENCE_WIZARD_STEPS: WizardStep[] = [
  'intro',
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
  'intro',
  'offering',
  'category',
  'activity',
  'location',
  'notes',
  'photos',
  'pricing',
  'review',
];

/** First server-driven step after the client-only intro gate (home). */
export const WIZARD_FIRST_SERVER_STEP: WizardStep = 'place';

/** Optional onboarding video; empty → poster + play overlay fallback. */
export const INTRO_VIDEO_SRC = '';
export const INTRO_VIDEO_POSTER = '/brand/sabat-hero-art.png';

export function getWizardSteps(offering: OfferingType | ''): WizardStep[] {
  if (offering === 'experience') return EXPERIENCE_WIZARD_STEPS;
  if (offering === 'service') return SERVICE_WIZARD_STEPS;
  return HOME_WIZARD_STEPS;
}

export const STEP_LABELS: Record<WizardStep, string> = {
  intro: 'آشنایی',
  offering: 'نوع پیشنهاد',
  category: 'دسته‌بندی',
  activity: 'فعالیت',
  place: 'نوع و موقعیت',
  capacity: 'ظرفیت و امکانات',
  content: 'عکس و متن',
  pricing: 'قیمت و قوانین',
  review: 'بازبینی',
  notes: 'توضیحات بیشتر',
  photos: 'عکس‌ها',
  location: 'موقعیت',
  property: 'نوع ملک',
  placement: 'نوع اقامت',
  basics: 'ظرفیت',
  amenities: 'امکانات',
  title: 'عنوان',
  description: 'توضیحات',
  availability: 'دسترس‌پذیری',
  details: 'جزئیات ملک',
};

export const STEP_HEADINGS: Record<WizardStep, string> = {
  intro: 'شرایط ثبت اقامتگاه',
  offering: 'چه چیزی می‌خواهی ارائه دهی؟',
  category: 'چه نوع تجربه یا خدمتی است؟',
  activity: 'مهمان‌ها دقیقاً چه کاری انجام می‌دهند؟',
  place: 'نوع اقامتگاه، بافت منطقه و موقعیت',
  capacity: 'ظرفیت و امکانات محلی',
  content: 'عکس‌ها، عنوان و توضیحات',
  pricing: 'قیمت‌گذاری و قوانین ایرانی',
  review: 'بازبینی و انتشار',
  notes: 'چیز دیگری هست که مهمان بداند؟',
  photos: 'عکس‌های جذاب اضافه کن',
  location: 'این اقامتگاه کجاست؟',
  property: 'کدام یک ملک تو را بهتر توصیف می‌کند؟',
  placement: 'مهمان چه فضایی در اختیار دارد؟',
  basics: 'ظرفیت و تخت‌ها را مشخص کن',
  amenities: 'امکانات محل‌ات را مشخص کن',
  title: 'عنوانی کوتاه و جذاب انتخاب کن',
  description: 'دربارهٔ اقامتگاهت بنویس',
  availability: 'دسترس‌پذیری و قوانین رزرو',
  details: 'مهمان‌ها چه فضایی در اختیار دارند؟',
};

export const STEP_LEADS: Record<WizardStep, string> = {
  intro: 'قبل از شروع، چند نکتهٔ مهم دربارهٔ ثبت اقامتگاه در ساباط را بخوان.',
  offering:
    'از اینجا شروع می‌کنیم. نوع پیشنهادت را انتخاب کن تا مراحل بعدی متناسب با آن نمایش داده شوند.',
  category: 'دسته‌ای را انتخاب کن که بهتر از همه توصیف‌کنندهٔ پیشنهادت باشد.',
  activity: 'جزئیات فعالیت را مشخص کن تا مهمان بداند دقیقاً چه تجربه‌ای در انتظارش است.',
  place: 'نوع ملک، فضای مهمان، بافت منطقه و موقعیت روی نقشه را مشخص کن.',
  capacity: 'تعداد مهمان و امکانات پرکاربرد اقامتگاه‌های ایران را انتخاب کن.',
  content: 'حداقل ۳ عکس واضح، عنوان تا ۴۵ نویسه و یک توضیح یکپارچه لازم است.',
  pricing: 'قیمت پایه، نرخ آخر هفته (پنج‌شنبه و جمعه) و قوانین محلی را تنظیم کن.',
  review: 'خلاصه را ببین؛ اگر درست است، اقامتگاه را منتشر کن.',
  notes: 'نکته‌های کاربردی را بنویس تا مهمان قبل از رزرو خیالش راحت باشد.',
  photos: 'حداقل ۳ عکس واضح لازم است. اولین عکس، تصویر جلد می‌شود.',
  location: 'آدرس را وارد کن و موقعیت دقیق را روی نقشه تنظیم کن.',
  property: 'نوع ملک را انتخاب کن تا مهمان‌ها بدانند چه انتظاری داشته باشند.',
  placement: 'مشخص کن مهمان کل واحد را دارد یا فقط یک اتاق.',
  basics: 'تعداد مهمان، اتاق خواب، تخت و حمام را مشخص کن.',
  amenities: 'امکانات مهم را علامت بزن؛ مهمان‌ها بر اساس همین‌ها فیلتر می‌کنند.',
  title: 'عنوان کوتاه و واضح — حداکثر ۴۵ نویسه.',
  description: 'فضا و نکات مهم را در یک متن توضیح بده.',
  availability: 'حداقل/حداکثر شب، رزرو آنی و سیاست لغو را تنظیم کن.',
  details: 'ظرفیت و نوع فضا را مشخص کن تا مهمان‌ها انتخاب آگاهانه‌تری داشته باشند.',
};

export const INTRO_BULLETS = [
  'اطلاعات و تصاویر اقامتگاه باید واقعی باشد. درج موارد غیر واقعی ممکن است به لغو رزرو و بازگشت وجه مهمان منجر شود.',
  'اگر مراحل ثبت اقامتگاه را تا انتها کامل نکردید، نگران نباشید! اطلاعات شما ذخیره شده و می‌توانید بعداً از همین مرحله ادامه دهید.',
  'بارگذاری سند ملک یا اجاره‌نامه یا اذن بهره‌برداری و تصاویر باکیفیت از اقامتگاه الزامی است.',
] as const;

export const STORAGE_KEY = 'stays_host_wizard_v1';

export const DEFAULT_PHOTO =
  'https://upload.wikimedia.org/wikipedia/commons/thumb/8/87/2018-09-26_Iran%2C_Tehran%2C_Azadi_Tower_%281%29.jpg/1280px-2018-09-26_Iran%2C_Tehran%2C_Azadi_Tower_%281%29.jpg';

export const TITLE_MAX_LENGTH = 45;

export const PHOTOS_MIN_COUNT = 3;

export const ENVIRONMENT_TYPES: Array<{ value: Exclude<EnvironmentType, ''>; label: string }> = [
  { value: 'jungle', label: 'جنگلی' },
  { value: 'coastal', label: 'ساحلی' },
  { value: 'mountain', label: 'کوهستانی' },
  { value: 'desert', label: 'کویری' },
  { value: 'village', label: 'روستایی' },
  { value: 'urban', label: 'شهری' },
];

/** Localized amenity grid for Iranian stays (Step 2). */
export const IRANIAN_AMENITY_OPTIONS = [
  { key: 'heating', label: 'گرمایش' },
  { key: 'ac', label: 'سرمایش' },
  { key: 'parking', label: 'پارکینگ' },
  { key: 'barbecue', label: 'منقل / کباب‌پز' },
  { key: 'iranian_wc', label: 'سرویس ایرانی' },
  { key: 'western_wc', label: 'سرویس فرنگی' },
  { key: 'pool', label: 'استخر' },
] as const;

export const LOCAL_POLICY_OPTIONS = [
  { value: 'allowed' as const, label: 'مجاز' },
  { value: 'not_allowed' as const, label: 'غیرمجاز' },
  { value: 'with_approval' as const, label: 'با هماهنگی میزبان' },
];

export const POPULAR_AMENITY_KEYS = [
  'heating',
  'ac',
  'parking',
  'barbecue',
  'iranian_wc',
  'western_wc',
  'pool',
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

/** @deprecated use IRANIAN_AMENITY_OPTIONS */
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

export const HOST_SERVICE_FEE_PCT = 0.12;
