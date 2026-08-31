/** Central API error → Persian UI copy (phase 1: auth, publish, booking, guest verification). */

export const GENERIC_API_ERROR = 'خطایی رخ داد، لطفاً دوباره تلاش کنید.';

const CODE_MESSAGES: Record<string, string> = {
  DATE_CONFLICT: 'این تاریخ‌ها در دسترس نیست.',
  FORBIDDEN: 'دسترسی مجاز نیست.',
  NOT_FOUND: 'مورد درخواستی پیدا نشد.',
  INVALID_DATES: 'تاریخ‌های انتخاب‌شده نامعتبر است.',
  TOO_MANY_GUESTS: 'تعداد مهمان بیش از حد مجاز است.',
  INVALID_GUESTS: 'تعداد مهمان نامعتبر است.',
  SELF_BOOK: 'نمی‌توانید آگهی خودتان را رزرو کنید.',
  GUEST_NOT_VERIFIED: 'برای رزرو این آگهی باید ایمیل و شماره موبایل تأیید‌شده داشته باشید.',
  INVALID_CREDENTIALS: 'نام کاربری یا رمز عبور اشتباه است.',
  UNAUTHORIZED: 'لطفاً وارد حساب کاربری شوید.',
  INVALID_TOKEN: 'نشست شما منقضی شده — دوباره وارد شوید.',
  TOKEN_REVOKED: 'نشست شما باطل شده — دوباره وارد شوید.',
  MIN_STAY: 'حداقل مدت اقامت رعایت نشده است.',
  MAX_STAY: 'حداکثر مدت اقامت رعایت نشده است.',
  ADVANCE_NOTICE: 'مهلت اطلاع‌رسانی قبل از ورود رعایت نشده است.',
  BOOKING_WINDOW: 'این تاریخ خارج از پنجرهٔ رزرو مجاز است.',
  SAME_DAY_NOT_ALLOWED: 'رزرو همان‌روز برای این آگهی مجاز نیست.',
  INVALID_STATE: 'این عملیات در وضعیت فعلی رزرو ممکن نیست.',
  ALREADY_PAID: 'این رزرو قبلاً پرداخت شده است.',
  HOST_STRIPE_NOT_ACTIVE: 'میزبان هنوز درگاه پرداخت را فعال نکرده است.',
  HOST_STRIPE_REQUIRED: 'میزبان باید درگاه پرداخت را وصل کند.',
  COMMENT_TOO_SHORT: 'متن نظر خیلی کوتاه است.',
  ALREADY_REVIEWED: 'قبلاً نظر ثبت شده است.',
  ZARINPAL_NOT_CONFIGURED: 'درگاه زرین‌پال پیکربندی نشده است.',
  ZARINPAL_INVALID_CALLBACK: 'بازگشت از درگاه پرداخت نامعتبر است.',
};

const EXACT_MESSAGES: Record<string, string> = {
  // Auth
  'Invalid credentials': 'نام کاربری یا رمز عبور اشتباه است.',
  'login and password required': 'نام کاربری و رمز عبور الزامی است.',
  'email, password, full_name required': 'ایمیل، رمز عبور و نام کامل الزامی است.',
  'Email or username already registered': 'این ایمیل یا نام کاربری قبلاً ثبت شده است.',
  'Account deactivated': 'حساب کاربری غیرفعال شده است.',
  'refresh_token required': 'توکن تازه‌سازی الزامی است.',
  'Invalid refresh token': 'نشست منقضی شده — دوباره وارد شوید.',
  'current_password, new_password, confirm_password required':
    'رمز فعلی، رمز جدید و تکرار آن الزامی است.',
  'New passwords do not match': 'رمزهای جدید یکسان نیستند.',
  'Password must be at least 6 characters': 'رمز عبور باید حداقل ۶ کاراکتر باشد.',
  'Current password is incorrect': 'رمز عبور فعلی اشتباه است.',
  'Type your email address to confirm deactivation':
    'برای تأیید غیرفعال‌سازی، ایمیل خود را وارد کنید.',
  Unauthorized: 'لطفاً وارد حساب کاربری شوید.',
  'Invalid token': 'نشست شما منقضی شده — دوباره وارد شوید.',
  'Token revoked': 'نشست شما باطل شده — دوباره وارد شوید.',

  // Publish
  'At least one photo required to publish': 'حداقل یک عکس برای انتشار لازم است.',
  'Home listings need at least 5 photos to publish':
    'آگهی اقامت حداقل به ۵ عکس برای انتشار نیاز دارد.',
  'Service listings need at least 5 photos to publish':
    'آگهی سرویس حداقل به ۵ عکس برای انتشار نیاز دارد.',
  'Experience listings need at least 5 photos to publish':
    'آگهی تجربه حداقل به ۵ عکس برای انتشار نیاز دارد.',
  'title, city, price_per_night required to publish':
    'عنوان، شهر و قیمت پایه برای انتشار الزامی است.',
  'address required for home listings': 'آدرس برای آگهی اقامت الزامی است.',
  'Experience category required': 'دسته‌بندی تجربه الزامی است.',
  'Experience activity required': 'فعالیت تجربه الزامی است.',
  'Service category required': 'دسته‌بندی سرویس الزامی است.',
  'Service type required': 'نوع سرویس الزامی است.',
  'Define at least one service type': 'حداقل یک نوع سرویس تعریف کنید.',
  'Add at least one future session before publishing':
    'قبل از انتشار حداقل یک سانس آینده اضافه کنید.',
  'Listing is deleted': 'این آگهی حذف شده است.',
  'Draft is not published': 'پیش‌نویس منتشر نشده است.',

  // Booking / checkout
  'Dates not available': 'این تاریخ‌ها در دسترس نیست.',
  'check_in, check_out required': 'تاریخ ورود و خروج الزامی است.',
  'check_in and check_out are required': 'تاریخ ورود و خروج الزامی است.',
  'check_out must be after check_in': 'تاریخ خروج باید بعد از ورود باشد.',
  'listing_id, check_in, check_out required': 'شناسه آگهی و تاریخ ورود/خروج الزامی است.',
  'listing_id required': 'شناسه آگهی الزامی است.',
  'Cannot book your own listing': 'نمی‌توانید آگهی خودتان را رزرو کنید.',
  'Too many guests': 'تعداد مهمان بیش از حد مجاز است.',
  'Too many guests for this experience': 'تعداد مهمان برای این تجربه بیش از حد است.',
  'Too many guests for this service': 'تعداد مهمان برای این سرویس بیش از حد است.',
  'Listing not found': 'آگهی پیدا نشد.',
  'This host requires a verified email and phone before booking':
    'برای رزرو این آگهی باید ایمیل و شماره موبایل تأیید‌شده داشته باشید.',
  'Service not available in your area': 'این سرویس در منطقهٔ شما ارائه نمی‌شود.',
  'session_id required for experience bookings': 'برای رزرو تجربه باید سانس انتخاب شود.',
  'session_id, service_address, and service_type required':
    'سانس، آدرس و نوع سرویس الزامی است.',
  'Session not found': 'سانس پیدا نشد.',
  'Session not found or no longer open': 'سانس دیگر در دسترس نیست.',
  'Time slot not available': 'این بازهٔ زمانی در دسترس نیست.',
  'This time slot is already booked': 'این بازهٔ زمانی قبلاً رزرو شده است.',
  'Not enough spots left (session conflict)': 'ظرفیت کافی برای این سانس باقی نمانده است.',
  'Someone else is booking these dates — try different dates':
    'شخص دیگری در حال رزرو این تاریخ‌هاست — تاریخ دیگری انتخاب کنید.',
  'Database Update Failed': 'خطا در به‌روزرسانی — دوباره تلاش کنید.',
  'Booking is not payable in this state': 'در این مرحله امکان پرداخت نیست.',
  'Booking is already paid': 'این رزرو قبلاً پرداخت شده است.',

  // Media / general
  'Invalid data URL': 'فایل تصویر نامعتبر است.',
  'data_url required': 'فایل تصویر ارسال نشده است.',
  'Invalid key': 'کلید آپلود نامعتبر است.',
  'Invalid or expired upload signature': 'امضای آپلود منقضی یا نامعتبر است.',
  'Failed to store upload': 'ذخیرهٔ تصویر ناموفق بود.',
  'Server error': 'خطای سرور — لطفاً بعداً دوباره تلاش کنید.',
  'Request failed': GENERIC_API_ERROR,
  'Export failed': 'خروجی گرفتن ناموفق بود.',

  // HTTP statusText fallbacks
  'Bad Request': 'درخواست نامعتبر است.',
  'Unauthorized': 'لطفاً وارد حساب کاربری شوید.',
  'Forbidden': 'دسترسی مجاز نیست.',
  'Not Found': 'مورد درخواستی پیدا نشد.',
  'Conflict': 'تداخل — دوباره تلاش کنید.',
  'Too Many Requests': 'درخواست‌های زیاد — کمی صبر کنید و دوباره تلاش کنید.',
  'Internal Server Error': 'خطای سرور — لطفاً بعداً دوباره تلاش کنید.',
  'Service Unavailable': 'سرویس موقتاً در دسترس نیست.',
};

type RegexRule = {
  pattern: RegExp;
  format: (match: RegExpMatchArray) => string;
};

const REGEX_RULES: RegexRule[] = [
  {
    pattern: /^Not enough spots left \((\d+) available\)$/,
    format: (m) => `فقط ${m[1]} جای خالی باقی مانده است.`,
  },
  {
    pattern: /^Maximum (\d+) guests$/,
    format: (m) => `حداکثر ${m[1]} مهمان مجاز است.`,
  },
];

const PERSIAN_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;

function looksPersian(text: string): boolean {
  return PERSIAN_RE.test(text);
}

/**
 * Map API error text to Persian for UI display.
 * Priority: already-Persian → code → exact English → regex → fallback.
 */
export function localizeApiError(
  message: string | undefined | null,
  code?: string | null,
): string {
  const raw = String(message ?? '').trim();
  if (!raw) return GENERIC_API_ERROR;
  if (looksPersian(raw)) return raw;

  const normalizedCode = code?.trim();
  if (normalizedCode && CODE_MESSAGES[normalizedCode]) {
    return CODE_MESSAGES[normalizedCode];
  }

  if (EXACT_MESSAGES[raw]) return EXACT_MESSAGES[raw];

  for (const rule of REGEX_RULES) {
    const match = raw.match(rule.pattern);
    if (match) return rule.format(match);
  }

  return GENERIC_API_ERROR;
}
