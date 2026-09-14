# ساباط (Sabat) — Stays Assessment

محصول شبیه Airbnb برای **اقامتگاه‌ها**، **تجربه‌ها** و **سرویس‌های حضوری**: جستجو، جزئیات آگهی، رزرو، سفرها، پیام‌رسانی، علاقه‌مندی‌ها، ویزارد میزبان و داشبورد.

| بخش | مسیر |
|-----|------|
| UI (این پکیج) | `frontends/assessment/04-mf-stays` |
| API | `services/assessment/04-stays` |
| راهنمای کامل | [`docs/13-stays-assessment.md`](../../../docs/13-stays-assessment.md) |
| فلوها / فرم‌ها / قوانین | [`FLOWS.md`](../../../services/assessment/04-stays/FLOWS.md) · [`FORMS.md`](../../../services/assessment/04-stays/FORMS.md) · [`RULES.md`](../../../services/assessment/04-stays/RULES.md) · [`BECOME_HOST.md`](../../../services/assessment/04-stays/BECOME_HOST.md) |

احراز هویت داخل خود سرویس stays است (مستقل از SSO/IAM پلتفرم).

---

## راه‌اندازی سریع

### فقط Stays (API + UI)

```bash
cd services/assessment/04-stays
copy .env.example .env   # Windows
npm install
npm run dev:stack
```

- UI: **http://127.0.0.1:3024/stays/**
- API: **http://127.0.0.1:4013/api/v1/stays**
- Health: `http://localhost:4013/health`

### از کل monorepo

```bash
npm install
npm run sandbox:setup    # اختیاری — Postgres روی 5433
npm run dev:stack
```

سپس Shell → **Stays** یا `http://localhost:5173/stays`

### متغیرهای محیطی UI

در `frontends/assessment/04-mf-stays/.env` (یا `.env.local`) برای ژئوکدینگ مقصد:

```env
VITE_MAPBOX_TOKEN=pk....
```

بدون این توکن، پیشنهاد مقصد از کاتالوگ شهرها استفاده می‌کند. نقشه‌های Leaflet (جستجو، جزئیات، ویزارد) با تایل‌های CARTO کار می‌کنند و به توکن نیاز ندارند.

### پورت‌ها

| سرویس | پورت | آدرس |
|--------|------|------|
| MF Stays | **3024** | `/stays/` |
| Stays API | **4013** | `/api/v1/stays` |
| Shell | 5173 | لینک به MF |
| Gateway (اختیاری) | 4000 | پروکسی `/api/v1/stays` |

MF درخواست‌های `/api` را مستقیم به `:4013` پروکسی می‌کند.

### حساب‌های دمو

فقط sandbox (`PAYMENT_MODE=demo` و `NODE_ENV≠production`). رمز همه: **`stays-demo1`**

`demo_guest` از قبل ایمیل و موبایل تأییدشده دارد — checkout بدون OTP/لینک ایمیل.

| ورود | نقش |
|------|-----|
| `demo_guest` / `guest@stays.demo` | مهمان (از پیش تأییدشده) |
| `demo_host` / `host@stays.demo` | میزبان |

در هدر می‌توانید بدون خروج، نمای Guest / Host را عوض کنید.

### Seed

```bash
# از ریشهٔ monorepo
npm run db:seed-fresh   # ۵۰ اقامتگاه + ۵۰ تجربه + ۵۰ سرویس
```

---

## انواع محصول

| `offering_type` | رفتار |
|-----------------|--------|
| `home` | اقامت شبانه، تقویم، قفل نرم، check-in/out |
| `experience` | جلسات زمان‌دار با ظرفیت |
| `service` | پکیج سرویس حضوری + آدرس مهمان / محدوده سرویس |

---

## فیچرهای مهمان

### خانه (`/`)
- تب‌های Homes / Experiences / Services
- سرچ‌بار بزرگ (مقصد، تاریخ، مهمان)
- ریل‌های کشف: محبوب، جدید، نزدیک، پیشنهاد ویژه، ادامهٔ مرور
- چیپ مقصد (اصفهان، یزد، شیراز، ماسوله، …)
- قلب علاقه‌مندی روی کارت‌ها
- انیمیشن Framer Motion روی تب‌ها

### جستجو (`/search`)
- نتایج صفحه‌بندی‌شده (۱۸ تایی)
- فیلترها: نوع مکان، بازه قیمت، نوع ملک، اتاق/تخت/حمام، Instant Book، Self check-in، حیوان خانگی، Superhost، Guest Favorite، امکانات، دسترسی‌پذیری، زبان میزبان، سیاست کنسلی
- Quick filters (Instant Book، کنسل رایگان، امکانات، دسته، زمان روز برای تجربه)
- هیستوگرام قیمت و search-meta برای UI فیلتر
- نقشهٔ اسپلیت با **Leaflet** + تایل‌های CARTO: پین قیمتی pill، کلاستر، همگام‌سازی hover کارت↔مارکر، فیلتر bbox، «Search as I move»
- پیشنهاد مقصد (کاتالوگ + Mapbox Geocoding)

### جزئیات آگهی (`/listing/:id`)
- گالری + تور عکس کامل (`/listing/:id/photos`)
- اشتراک‌گذاری / ذخیره در wishlist
- هایلایت، توضیحات، چیدمان خواب، امکانات
- نظرات (امتیازهای دسته‌ای، Guest Favorite)
- نقشهٔ موقعیت با **Leaflet** (دایره حریم خصوصی ≈ ۴۵۰ متر)
- بخش میزبان + چک‌لیست اعتماد
- قوانین خانه، کنسلی، ایمنی
- ویجت رزرو جدا برای اقامت / تجربه / سرویس
- شمارش مهمان: بزرگسال / کودک / نوزاد / حیوان
- موتور تقویم سمت کلاینت (min/max stay، بلاک، pending/confirmed، soft lock)
- Instant Book در برابر Request to Book؛ محدودیت مهمان تأییدشده؛ ممنوعیت رزرو خود
- Quote: شب‌ها، نظافت، کارمزد سرویس، مالیات اقامت، تخفیف هفتگی/ماهانه/زودهنگام/دقیقه‌آخر

### تسویه (`/checkout`)
- تازه‌سازی quote، ویرایش تاریخ/مهمان، تقویم موجودی
- پرداخت دمو (کارت‌های `localStorage` + فرم کارت) → API checkout / pay
- تأیید سیاست کنسلی برای moderate/strict
- Soft-lock در طول checkout

### سفرها (`/trips`, `/trips/:id`)
- تب‌های upcoming / past / cancelled
- بج وضعیت، تاریخ جلالی/میلادی
- پرداخت دمو، کنسل با پیش‌نمایش بازپرداخت، درخواست تغییر سفر، واجد شرایط بودن نظر
- جزئیات رزرو: چرخه عمر، لینک پیام‌ها، مودال کنسل

### علاقه‌مندی‌ها
- کالکشن CRUD و جابه‌جایی آیتم‌ها
- لینک اشتراکی فقط‌خواندنی (`/wishlist/shared/:token`)
- قلب از کارت و صفحه جزئیات

### پیام‌ها (`/messages`)
- اینباکس بر اساس آگهی/طرف مقابل
- Polling (~۲٫۲s ترد / ~۸s اینباکس)، typing، ترجیح read receipt
- پیوست با سقف حجم، moderation
- Inquiry قبل از رزرو + ترد بعد از رزرو

### اعلان‌ها (`/notifications`)
- تب: همه / رزرو / پیام / پرداخت / تقویم
- خواندن یکی / نوع / همه

### نظرات
- مهمان → آگهی (دسته‌ها + بازخورد خصوصی)؛ میزبان → مهمان
- آشکارسازی دوطرفه بعد از هر دو طرف (یا timeout)
- پاسخ عمومی میزبان؛ moderation
- واجد شرایط بودن پس از اقامت تکمیل‌شده

### حساب و پروفایل
- مشاهده/ویرایش پروفایل: آواتار، معرفی، پرامپت‌ها، تمبر سفر
- تنظیمات: اطلاعات شخصی، ورود/امنیت (رمز، deactivate)، حریم خصوصی، اعلان‌ها، زبان‌ها
- بنر تأیید ایمیل + verify دمو (ایمیل/تلفن/هویت)
- خلاصه فعالیت

### احراز هویت
- ثبت‌نام / ورود (ایمیل یا نام کاربری)، JWT سمت کلاینت
- Become Host (`/host/become`) → ویزارد؛ `is_host` با اولین publish

### صفحات اضافه
- مرکز راهنما (`/help`)
- گیفت‌کارت (`/gift-cards`)
- دعوت هم‌میزبان (`/host/cohost`)
- معرفی میزبان (`/host/refer`)

### i18n و ارز
- زبان‌ها: **fa** (پیش‌فرض، RTL) و **en** (LTR) — ذخیره در `sabat_locale`
- ارز نمایش: **IRR (تومان) / USD / EUR** (تبدیل نمایشی از تومان ذخیره‌شده)
- تقویم جلالی با `jalaali-js`

---

## فیچرهای میزبان

### ویزارد آگهی (`/host/new-listing`, `/host/become`)
پیش‌نویس محلی + workflow API:

**اقامتگاه:** نوع → ملک → قرارگیری → مکان → پایه → امکانات → عکس (≥۵) → عنوان → توضیحات → قیمت → موجودی → بازبینی/انتشار  

**تجربه / سرویس:** نوع → دسته → فعالیت → مکان → یادداشت → عکس → قیمت → بازبینی  

- API workflow: start / resume / step / next / back / sync / complete  
- همگام‌سازی اختیاری با `flow_orchestrator` (Workflow Studio `:3020`)  
- مکان: Leaflet + ژئوکد Mapbox + مختصات شهرهای ایران  
- Instant Book، min/max stay، مهلت رزرو، سیاست کنسلی، تخفیف قیمت  

### داشبورد (`/host/listings`)
- آگهی‌های منتشر و پیش‌نویس
- ویرایش عنوان/قیمت، publish/unpublish/delete
- اسنپ‌شات رزروهای در انتظار، درآمد تخمینی (کارمزد ۱۲٪)
- نظرات میزبان + پاسخ
- تاگل Instant Book سطح پلتفرم (دمو برای ادمین)
- پنل آنالیتیکس توکار

### تقویم (`/host/listings/:id/calendar`)
- ابزارها: انتخاب / override قیمت / بلاک / Instant Book انتخابی
- دامنه قیمت: یک روز / روز هفته / بازه
- نمایش رزروها روی روزها
- iCal: import URL، sync، لینک export
- قوانین موجودی در سایدبار

### رزروها (`/host/reservations`)
- تأیید / رد / پاسخ با دلیل
- شمارش معکوس پنجره تأیید
- گروه‌بندی جاری / آینده / تاریخچه
- دیپ‌لینک به `/host/bookings/:id`
- Preapproval (API + پیام)

### درآمد (`/host/earnings`)
- لیست payout + نمودار ماهانه (تومان)
- Stripe Connect onboard (در صورت وجود کلید)
- خلاصه: این ماه / پرداخت‌شده / در انتظار

### آنالیتیکس
- بازه: ۷ روز / ۳۰ روز / YTD / سفارشی
- درآمد ناخالص/خالص، کارمزد، اشغال، میانگین شب، نرخ پاسخ، تعداد رزرو
- سری درآمد، منبع رزرو، قیف تبدیل (بازدید → wishlist → درخواست → تأیید)
- جدول هر آگهی + خروجی CSV تراکنش‌ها

### اعتماد و پروفایل عمومی
- چک‌لیست: تأیید ایمیل/تلفن/هویت، نرخ/زمان پاسخ
- صفحه عمومی `/host/:id`

---

## چرخه عمر رزرو

| وضعیت | معنی |
|--------|------|
| `draft` | پیش‌نویس |
| `request_submitted` / `waiting_for_host_approval` | منتظر میزبان |
| `waiting_for_payment` | تأیید شده، پرداخت نشده |
| `confirmed` | رزرو شده / پرداخت‌شده |
| `checked_in` | ورود خودکار در `check_in_date + listing.check_in_time` |
| `completed` | خروج خودکار در `check_out_date + listing.check_out_time`؛ واجد نظر |
| `cancelled_by_guest` / `cancelled_by_host` | لغو |
| `declined_by_host` | رد شده |
| `expired_approval` / `expired_payment` | انقضا (sweep هر ۶۰ث) |
| `refunded` | بازپرداخت |

**حالت‌ها:** `instant_book` | `request_to_book`

ورود/خروج دیگر دکمه دستی میزبان نیست — sweep شصت‌ثانیه‌ای با ساعت‌های آگهی (`check_in_time` / `check_out_time`، پیش‌فرض ۱۵:۰۰ / ۱۱:۰۰، منطقهٔ تهران) وضعیت را جلو می‌برد. کارت «ورود خودکار / راهنمای دسترسی» در `/trips/:id` فقط پس از لحظهٔ ورود دیده می‌شود.

- پرداخت دمو (`POST /bookings/:id/pay`) + checkout
- Soft lock هنگام انتخاب/تسویه
- درخواست تغییر تاریخ (`change-preview` / `change-request`)
- کنسلی با preview بازپرداخت (`full` / `partial` / `none`) بر اساس flexible / moderate / strict
- Stripe Connect اختیاری برای payout میزبان

---

## نقشه

| سطح | تکنولوژی | رفتار |
|------|-----------|--------|
| جستجو | **Leaflet** + CARTO | پین قیمت، کلاستر، hover/select، bbox، search-as-move |
| مقصد / آدرس | Mapbox Geocoding + کاتالوگ | debounced؛ بدون توکن → فقط کاتالوگ |
| جزئیات آگهی | Leaflet + CARTO | فیلتر CSS، کنترل‌های Airbnb-style، پین Home، دایره حریم خصوصی |
| ویزارد میزبان | Leaflet + ژئوکد Mapbox | پین قابل‌جابه‌جایی، کلیک روی نقشه |

---

## استک فنی

**UI:** React 18 · React Router 6 · Vite 5 · Tailwind/PostCSS · Framer Motion · Leaflet · jalaali-js · Lucide  

**API:** Express · PostgreSQL (`pg`) · JWT · bcrypt · Stripe (اختیاری)

قطعه‌های مهم:

| قطعه | مسیر تقریبی |
|------|-------------|
| Booking FSM | `services/.../bookingEngine/` |
| موتور تقویم کلاینت | `src/bookingCalendar/` |
| ویزارد میزبان | `src/hostWizard/` |
| Design system ساباط | `src/design-system/sabat.css` |
| i18n | `src/i18n/fa.ts`, `en.ts` |

---

## محدودیت‌ها و دمو

- پرداخت کارت واقعی نیست؛ کارت‌های دمو در `localStorage`
- بخش Payments در تنظیمات حساب هنوز placeholder است
- Stripe بدون کلید → onboard با 503
- گیفت‌کارت / cohost / refer: UI + API دمو
- Process monitor جدا (`05-mf-stays-process-monitor` روی `:3023`) داخل `dev:stack` ریشه نیست

---

## اسناد مرتبط

- [راهنمای assessment](../../../docs/13-stays-assessment.md)
- [README بک‌اند](../../../services/assessment/04-stays/README.md)
- [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md)
- [FLOWS.md](../../../services/assessment/04-stays/FLOWS.md) · [FORMS.md](../../../services/assessment/04-stays/FORMS.md)
