# ۱۳. Stays — اجاره اقامتگاه (Assessment)

[← sandbox](12-sandbox-fresh-setup.md) · [فهرست](README.md) · [بعد: —]()

**Stays** یک محصول نمونهٔ شبیه Airbnb است: جستجوی اقامتگاه، تجربه و سرویس، رزرو، سفرها، پنل میزبان و اتصال اختیاری به Workflow Studio برای مشاهدهٔ فلوها.

این assessment **مستقل** از SSO/IAM پلتفرم کار می‌کند (احراز هویت و API داخل خود سرویس stays).

## مسیرها در monorepo

| بخش | پوشه |
|-----|------|
| API | [`services/assessment/04-stays`](../services/assessment/04-stays) |
| UI (میکروفرانت) | [`frontends/assessment/04-mf-stays`](../frontends/assessment/04-mf-stays) |
| Process monitor (اختیاری) | [`frontends/assessment/05-mf-stays-process-monitor`](../frontends/assessment/05-mf-stays-process-monitor) |
| فلوهای SQL (sandbox) | [`databases/sandbox-fresh/03-flow-stays-workflow.sql`](../databases/sandbox-fresh/03-flow-stays-workflow.sql) |

اسناد تکمیلی:

- [DEPLOYMENT_CHECKLIST.md](../services/assessment/04-stays/DEPLOYMENT_CHECKLIST.md) — env و گیت‌های demo برای production
- [BECOME_HOST.md](../services/assessment/04-stays/BECOME_HOST.md) — فلو/فرم/قوانین/فرایند میزبان شوید
- [FLOWS.md](../services/assessment/04-stays/FLOWS.md) — کاتالوگ فلوها در Workflow Studio
- [FORMS.md](../services/assessment/04-stays/FORMS.md) — فرم‌های مرتبط با فلو
- [RULES.md](../services/assessment/04-stays/RULES.md) — قوانین دامنه stays
- [README بک‌اند](../services/assessment/04-stays/README.md)
- [README فرانت](../frontends/assessment/04-mf-stays/README.md)

## پورت‌ها (Development)

| سرویس | پورت | آدرس |
|--------|------|------|
| Shell (ورود از داشبورد) | **5173** | http://localhost:5173 |
| MF Stays | **3024** | http://localhost:3024/stays/ |
| Stays API | **4013** | `http://localhost:4013/api/v1/stays` |
| Stays via Gateway | **4000** | `http://localhost:4000/api/v1/stays` |
| Workflow Studio (فلوها) | 3020 | http://localhost:3020/workflow/ |

> API stays از Gateway (`:4000/api/v1/stays`) هم در دسترس است (پروکسی مستقیم، بدون SSO پلتفرم). مستقیم: `:4013`.

## راه‌اندازی سریع

### از کل monorepo (پیشنهادی)

پیش‌نیاز: PostgreSQL (sandbox روی `5433` یا Postgres محلی).

```bash
npm install
npm run sandbox:setup    # اختیاری — DB روی 5433
npm run dev:stack
```

سپس در Shell: **Stays (اجاره اقامتگاه)** یا مستقیم http://localhost:5173/stays

### فقط Stays (API + UI)

```bash
cd services/assessment/04-stays
copy .env.example .env    # Windows — یا cp روی Linux/macOS
npm install
npm run dev:stack
```

UI: http://127.0.0.1:3024/stays/  
Health: http://localhost:4013/health

## دیتابیس و دادهٔ دمو

سرویس در اولین اجرا اسکیما را اعمال و در صورت نیاز دادهٔ دمو seed می‌کند.

| دستور | محل اجرا | کار |
|--------|----------|-----|
| `npm run db:seed-fresh` | **ریشه monorepo** | پاک کردن لیستینگ‌ها + ۵۰ مکان، ۵۰ تجربه، ۵۰ سرویس |
| `npm run db:seed-bulk` | ریشه monorepo | تکمیل تا ۵۰ از هر نوع (بدون پاک کردن) |
| `npm run db:reset` | `services/assessment/04-stays` | ریست کامل DB + کاربران دمو |
| `npm run db:reset-test` | همان پوشه | حالت تست نهایی (۲ کاربر، ۳ لیستینگ) |

رمز همهٔ اکانت‌های دمو: **`stays-demo`**

### اکانت‌های دمو (حالت عادی)

| ورود | ایمیل | نقش |
|------|--------|-----|
| `demo_guest` | `guest@stays.demo` | مهمان |
| `demo_host` | `host@stays.demo` | میزبان (لیستینگ‌های bulk) |

### اکانت‌های تست (بعد از `db:reset-test`)

| ورود | ایمیل |
|------|--------|
| `user_guest_01` | `guest@test.stays.sandbox` |
| `user_host_01` | `host@test.stays.sandbox` |

در هدر UI می‌توانید بین نقش Guest و Host جابه‌جا شوید (بدون logout).

## انواع محصول در Stays

| نوع | `offering_type` | توضیح کوتاه |
|-----|-----------------|-------------|
| **مکان** | `home` | اقامت شبی — تقویم، check-in/out، soft lock تاریخ |
| **تجربه** | `experience` | جلسهٔ گروهی با ظرفیت و زمان مشخص |
| **سرویس** | `service` | خدمات در محل — آدرس مهمان، بستهٔ قیمت |

## جریان‌های اصلی UI

### مهمان

1. جستجو (شهر، تاریخ، تعداد نفرات) → لیست
2. جزئیات لیستینگ → انتخاب تاریخ / جلسه → **Reserve** یا **Request to book**
3. **Trips** — وضعیت رزرو، پرداخت دمو، لغو، نظر

### میزبان

1. **List your place** — ویزارد چندمرحله‌ای (home / experience / service)
2. **Reservations** — تأیید/رد درخواست‌ها
3. **My listings** — مدیریت آگهی‌ها

### دمو تأیید میزبان (قبل از پرداخت)

API راهنما: `GET /api/v1/stays/demo/guide`

1. ورود به‌عنوان `demo_guest`
2. باز کردن لیستینگ دمو (بدون instant book) → Request to book
3. سوئیچ به Host → Reservations → Approve
4. برگشت به Guest → Trips → Pay (demo)

## API خلاصه

پایه: `http://localhost:4013/api/v1/stays`

| Method | Path | توضیح |
|--------|------|--------|
| POST | `/auth/login` | ورود |
| POST | `/auth/register` | ثبت‌نام |
| GET | `/listings` | جستجو |
| GET | `/listings/:id` | جزئیات + نظرات |
| GET | `/listings/:id/availability` | تقویم |
| POST | `/bookings` | رزرو |
| POST | `/bookings/soft-lock` | نگه‌داشتن موقت تاریخ |
| DELETE | `/bookings/soft-lock/:id` | آزاد کردن تاریخ |
| GET | `/bookings/mine?as=guest\|host` | سفرها / رزروهای میزبان |
| POST | `/bookings/:id/cancel/preview` | پیش‌نمایش بازپرداخت |
| POST | `/bookings/:id/cancel` | لغو رزرو |
| POST | `/bookings/:id/pay` | پرداخت دمو |

## Workflow Studio (اختیاری)

فلوهای دامنهٔ `stays` در orchestrator seed می‌شوند:

```bash
npm run sandbox:seed
```

سپس در Workflow Studio فیلتر domain = `stays`. اجرای واقعی رزرو همچنان در API `:4013` است؛ فلوها برای مستندسازی و مانیتورینگ هستند.

جزئیات: [FLOWS.md](../services/assessment/04-stays/FLOWS.md)

## عیب‌یابی سریع

| مشکل | راه‌حل |
|------|--------|
| Shell `/stays` باز نمی‌شود | `npm run dev:mf-stays` یا `dev:stack` — پورت 3024 |
| API خطای DB | `STAYS_DATABASE_URL` در `services/assessment/04-stays/.env` |
| لیست خالی | `npm run db:seed-fresh` از ریشه monorepo |
| لغو رزرو کار نمی‌کند | preview باید POST باشد — نسخهٔ فعلی client اصلاح شده |
| پورت اشغال | `npm run dev:stack:check` در پوشه stays |
| عکس لیستینگ ۴۰۴ / شکسته | فایل‌ها در `services/assessment/04-stays/uploads` هستند (پایدار روی دیسک، gitignored). اگر پوشه خالی شد در حالی که URL در DB مانده: `npm run media:orphans` |

عیب‌یابی عمومی پلتفرم: [11-troubleshooting.md](11-troubleshooting.md)

## اسکریپت‌های npm (ریشه monorepo)

```bash
npm run dev:mf-stays      # فقط UI
npm run dev:stays-api     # فقط API
npm run db:seed-fresh     # seed دادهٔ نمایشی
```

## مرحله بعد

- ویزارد میزبان و فرم‌ها: `frontends/assessment/04-mf-stays/src/hostWizard/`
- تست یکپارچگی API: `npm run test:integration` در پوشه stays
- افزودن محصول جدید روی پلتفرم: [08-development.md](08-development.md)
