# CONTEXT_FOR_CLAUDE

خلاصهٔ فشرده برای کانتکست Claude — monorepo Integrated Systems / Stays.

---

## 1. Databases (`docs/06-databases.md`)

**مدل:** تقریباً هر دامنه دیتابیس PostgreSQL خودش را دارد؛ فقط چند سرویس هم‌دامنه DB را شریک می‌شوند.

| دیتابیس | مصرف‌کننده‌ها | مشترک؟ |
|---------|----------------|--------|
| `sso_runtime` | SSO + IAM (+ Gateway قوانین) | مشترک SSO/IAM |
| `base_entity_runtime` | Base Entity | اختصاصی |
| `flow_orchestrator` | Flow Admin + Flow Runtime + Flow Monitor | مشترک سه سرویس فلو |
| `internship` | Internship | اختصاصی |
| `stays_assessment` | Stays Assessment API | اختصاصی |

- اسکیماهای اولیه: پوشه `databases/*.sql` + Stays در `services/assessment/04-stays/database/schema.sql`
- **ORM / migration:** پلتفرم (SSO/IAM/Base Entity/Flow): **Sequelize + sequelize-cli migrations**. Stays و Internship: **بدون ORM** — درایور `pg` + SQL خام. Stays اسکیما را روی boot اعمال می‌کند (`schema.sql` سپس `reforms_v1.sql`). Prisma/TypeORM/Knex استفاده نمی‌شود.
- Redis جدا برای سشن Gateway/SSO (`SESSION_REDIS_URL`).

---

## 2. Stays Assessment (`docs/13-stays-assessment.md`) — عیناً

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

- [FLOWS.md](../services/assessment/04-stays/FLOWS.md) — کاتالوگ فلوها در Workflow Studio
- [FORMS.md](../services/assessment/04-stays/FORMS.md) — فرم‌های مرتبط با فلو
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

---

## 3. تمام `.env.example` ها (محتوای کامل)

هیچ `.env.sample` یافت نشد. فایل‌های `.env.example`:

### `.env.example`

```env
# ── Monorepo — نمونهٔ متغیرهای محیطی ─────────────────────────
# هر سرویس .env خودش را دارد؛ این فایل نقشهٔ کلی + Gateway/Shell است.
# کپی: copy .env.example .env   (یا از npm run sandbox:env برای sandbox)

# API Gateway
GATEWAY_PORT=4000
# SERVICES_BASE_URL=http://localhost:3000

# Shell (فرانت پنجره)
# VITE_API_BASE_URL=http://localhost:4000

# سرور فایل (آپلود فیلدهای type=file در DynamicFormRenderer)
# VITE_FILE_SERVER_BASE_URL=https://files.example.test
# VITE_FILE_UPLOAD_TARGET=app-folder
# VITE_FILE_UPLOAD_APP_FOLDER=EXAMPLE_APP_FOLDER

# ── PostgreSQL (لوکال 5432 یا sandbox 5433) ───────────────────
# دیتابیس‌ها: sso_runtime | base_entity_runtime | flow_orchestrator | internship | stays_assessment
# ساخت: psql -f databases/00-create-databases.sql
# اسکیما + seed: npm run sandbox:setup   یا   npm run sandbox:init-db && npm run sandbox:seed

# ── سرویس‌ها (جزئیات در .env.example هر پوشه) ─────────────────
# apps/gateway/.env.example
# services/general/00-sso/.env.example          → SSO_DATABASE_URL=…/sso_runtime
# services/general/00-iam/.env.example          → DATABASE_URL=…/sso_runtime
# services/general/02-base-entity/.env.example  → BASE_ENTITY_DB_NAME=base_entity_runtime
# services/general/03-1-flow-admin/.env.example → FLOW_ORCHESTRATOR_DB_*
# services/general/03-2-flow-runtime/.env.example
# services/general/04-flow-monitor/.env.example
# services/assessment/03-internship/.env.example
# services/assessment/04-stays/.env.example     → STAYS_DATABASE_URL=…/stays_assessment
# frontends/assessment/04-mf-stays/.env.example → VITE_MAPBOX_TOKEN (اختیاری)
```

### `apps/gateway/.env.example`

```env
GATEWAY_PORT=4000

# آدرس سرویس‌های پشت Gateway
SSO_URL=http://localhost:3002
IAM_URL=http://localhost:3003
BASE_ENTITY_URL=http://localhost:4001
BASE_ENTITY_INTERNAL_SECRET=change-me-internal
FLOW_ADMIN_URL=http://localhost:4020
FLOW_RUNTIME_URL=http://localhost:4021
FLOW_MONITOR_URL=http://localhost:4022
INTERNSHIP_URL=http://localhost:4012
STAYS_URL=http://localhost:4013

JWT_SECRET=change-me
# همان DB سرویس SSO (قوانین Gateway)
GATEWAY_DATABASE_URL=postgresql://postgres:sandbox-dev@127.0.0.1:5433/sso_runtime

# ─── سشن express (Redis) — باید byte-to-byte با SSO یکی باشد ───
SESSION_SECRET=secret-123
SESSION_REDIS_URL=redis://localhost:6379

# سایر سرویس‌ها (پیش‌فرض localhost؛ در docker-compose نام سرویس را بگذارید)
# SERVICES_BASE_URL=http://localhost:3000

# ورک‌اسپیس فلو: فرانت Workflow Studio پس از انتخاب ورک‌اسپیس، POST /api/v1/session/flow-workspace
# را صدا می‌زند؛ Gateway برای پروکسی به flow-runtime اگر X-Workspace-Id نباشد، مقدار سشن را می‌فرستد.

# محدودیت نرخ (اختیاری)
# GATEWAY_RATE_LIMIT_MAX=10000
# GATEWAY_RATE_LIMIT_WINDOW_MS=900000

# دیتابیس قوانین دسترسی — یا به‌صورت جدا:
# GATEWAY_DB_HOST, GATEWAY_DB_PORT, GATEWAY_DB_NAME, GATEWAY_DB_USER, GATEWAY_DB_PASSWORD
```

### `services/general/00-sso/.env.example`

```env
PORT=3002

# دیتابیس SSO (+ جداول IAM هم‌مکان)
SSO_DATABASE_URL=postgresql://postgres:sandbox-dev@127.0.0.1:5433/sso_runtime

# دیتابیس base-entity (برای UPRO / نقش‌ها — مدل‌های legacy SSO)
BASE_ENTITY_DATABASE_URL=postgresql://postgres:sandbox-dev@127.0.0.1:5433/base_entity_runtime

# lookup هنرستان برای فیلتر نقش internship — HTTP به سرویس base-entity (بدون direct SQL)
BASE_ENTITY_URL=http://localhost:4001
BASE_ENTITY_INTERNAL_SECRET=change-me-internal

JWT_SECRET=change-me
JWT_EXPIRES_IN=7d

# ─── سشن express (Redis) — مشترک با Gateway ───
SESSION_SECRET=secret-123
SESSION_REDIS_URL=redis://localhost:6379

# ─── سیاست ورود ───
# production: false (فقط SSO بیرونی) | development/local: true (موبایل+رمز برای تست)
SSO_PASSWORD_LOGIN_ENABLED=true

# SSO بیرونی — URLها را از محیط خودتان تنظیم کنید
EXTERNAL_SSO_PROVIDERS=my-medu
EXTERNAL_SSO_MY_MEDU_LOGIN_URL=https://sso.example.test/api/login
EXTERNAL_SSO_MY_MEDU_USERINFO_URL=https://sso.example.test/api/userinfo
EXTERNAL_SSO_MY_MEDU_USERINFO_AUTHORIZATION=
EXTERNAL_SSO_MY_MEDU_SITE_NAME=example-app
EXTERNAL_SSO_MY_MEDU_SITE_NAME_BY_HOST=localhost=example-app,app.example.test=example-app
EXTERNAL_SSO_MY_MEDU_ALLOWED_HOSTS=localhost,app.example.test
EXTERNAL_SSO_MY_MEDU_DEFAULT_RETURN_TO=/internship/dashboard
EXTERNAL_SSO_MY_MEDU_RETURN_TO_PREFIXES=/internship
```

### `services/general/00-iam/.env.example`

```env
PORT=3003
# همان دیتابیس سرویس SSO (قوانین و نقش‌ها اینجا ذخیره می‌شوند)
DATABASE_URL=postgresql://postgres:sandbox-dev@127.0.0.1:5433/sso_runtime
# یا به‌صورت جدا:
# DB_HOST=127.0.0.1
# DB_PORT=5433
# DB_NAME=sso_runtime
# DB_USER=postgres
# DB_PASSWORD=sandbox-dev

JWT_SECRET=change-me
```

### `services/general/02-base-entity/.env.example`

```env
# Base Entity Service — نمونهٔ متغیرهای محیطی
# کپی به .env و مقادیر را تنظیم کنید.

# دیتابیس (اسکیمای entity در همین دیتابیس است)
BASE_ENTITY_DB_HOST=127.0.0.1
BASE_ENTITY_DB_PORT=5433
BASE_ENTITY_DB_NAME=base_entity_runtime
BASE_ENTITY_DB_USER=postgres
BASE_ENTITY_DB_PASSWORD=sandbox-dev

# یا یک URL یکجا (در صورت استفاده، BASE_ENTITY_DB_* نادیده گرفته می‌شود)
# DATABASE_URL=postgresql://postgres:sandbox-dev@127.0.0.1:5433/base_entity_runtime

# پورت سرویس
BASE_ENTITY_SERVICE_PORT=4001

# احراز هویت JWT (برای routeهای حفاظت‌شده)
JWT_SECRET=your-jwt-secret-change-in-production

# فراخوانی داخلی سرویس-to-service (internship، gateway، SSO، myprofile)
INTERNAL_API_SECRET=change-me-internal

# eligibility هنرجو — preset کارورزی (اختیاری؛ scope داینامیک هم در API هست)
# CURRENT_ACADEMIC_YEAR=1404
# INTERNSHIP_CURRENT_ACADEMIC_YEAR=1404
# INTERNSHIP_ELIGIBLE_STUDENT_GRADES=11,12
#
# API داخلی داینامیک (X-Internal-Secret):
# POST /internal/lookup/student-profile-scope/filter-roles
#   { personId, roles, scope: { academicYear, branch, meta[], organ: { sida2[] } } }
# POST /internal/lookup/student-enrollment/resolve
#   { personId, academicYear?, includeDetails?, schoolOrgPath? }
# POST /internal/lookup/organ-sida2-scope/check-paths
#   { paths, sida2: [{ field, op, value }] }  — op: eq|neq|in|nin|exists|not_exists
# مثال هنرستان+پایه ۱۱/۱۲ در ۱۴۰۴:
#   scope.meta: [{ "field":"grade","op":"in","value":[11,12] }]
#   scope.organ.sida2: [{ "field":"stagetype_id","op":"in","value":[12,15] }]
# INTERNSHIP_ORGAN_SIDA2_SCOPE='[{"field":"stagetype_id","op":"in","value":[12,15]}]'
# (gw / sso / internship — preset هنرستان؛ بدون env همان default)

# Redis — کش HTTP (prereg-student-family، organs/hierarchy — همان Redis سشن SSO/Gateway)
# REDIS_URL=redis://localhost:6379
# HTTP_CACHE_TTL_GENERAL_SEC=1800
# HTTP_CACHE_TTL_PRERG_STUDENT_FAMILY_SEC=1800
# HTTP_CACHE_DEBUG_HEADER=1
```

### `services/general/03-1-flow-admin/.env.example`

```env
# پورت سرویس (پیش‌فرض 4020؛ Gateway به این آدرس پروکسی می‌کند)
FLOW_ADMIN_PORT=4020

# دیتابیس فلو (flow-admin و flow-runtime هر دو از همین DB استفاده می‌کنند)
FLOW_ORCHESTRATOR_DB_HOST=127.0.0.1
FLOW_ORCHESTRATOR_DB_PORT=5433
FLOW_ORCHESTRATOR_DB_NAME=flow_orchestrator
FLOW_ORCHESTRATOR_DB_USER=postgres
FLOW_ORCHESTRATOR_DB_PASSWORD=sandbox-dev

# یا یک خط:
# DATABASE_URL=postgres://postgres:sandbox-dev@127.0.0.1:5433/flow_orchestrator
```

### `services/general/03-2-flow-runtime/.env.example`

```env
# پورت سرویس (پیش‌فرض 4021؛ Gateway به این آدرس پروکسی می‌کند)
FLOW_RUNTIME_PORT=4021

# دیتابیس فلو (همان flow_orchestrator؛ flow-admin و flow-runtime مشترک)
FLOW_ORCHESTRATOR_DB_HOST=127.0.0.1
FLOW_ORCHESTRATOR_DB_PORT=5433
FLOW_ORCHESTRATOR_DB_NAME=flow_orchestrator
FLOW_ORCHESTRATOR_DB_USER=postgres
FLOW_ORCHESTRATOR_DB_PASSWORD=sandbox-dev

# برای کارتابل سنجش: مدارس دارای فرم بدون فرایند (در انتظار شروع فرایند)
BASE_ENTITY_URL=http://localhost:4001
EXAM_CENTERS_URL=http://localhost:4010

# همان مقدار در سرویس پیش‌ثبت‌نام (برای HQ reset، همگام‌سازی اسپک شاهد → form_specs، internal-flow API)
FLOW_RUNTIME_INTERNAL_SECRET=local-dev-change-in-production

# کش اسپک app_config ستاد هنگام submit ویزارد شاهد (پیش‌فرض ۵ دقیقه؛ پس از Save HQ باطل می‌شود)
# PREREG_SHAHED_SCORING_APP_CONFIG_CACHE_TTL_MS=300000
# STUDENT_PRE_REGISTRATION_SERVICE_URL=http://localhost:4011

# Redis — کش HTTP (form spec، flow spec — همان Redis سشن SSO/Gateway)
# REDIS_URL=redis://localhost:6379
# HTTP_CACHE_TTL_GENERAL_SEC=1800
# HTTP_CACHE_TTL_FORM_SPEC_SEC=1800
# HTTP_CACHE_DEBUG_HEADER=1
```

### `services/general/04-flow-monitor/.env.example`

```env
FLOW_MONITOR_PORT=4022

FLOW_RUNTIME_URL=http://127.0.0.1:4021

FLOW_ORCHESTRATOR_DB_HOST=127.0.0.1
FLOW_ORCHESTRATOR_DB_PORT=5433
FLOW_ORCHESTRATOR_DB_NAME=flow_orchestrator
FLOW_ORCHESTRATOR_DB_USER=postgres
FLOW_ORCHESTRATOR_DB_PASSWORD=sandbox-dev

JWT_SECRET=change-me
```

### `services/assessment/03-internship/.env.example`

```env
# پورت سرویس (Gateway به این آدرس پروکسی می‌کند: INTERNSHIP_URL)
INTERNSHIP_SERVICE_PORT=4012

# ساخت خودکار دیتابیس در صورت نبود (لوکال)
INTERNSHIP_AUTO_CREATE_DATABASE=1

# دیتابیس اختصاصی سرویس (جدا از سایر سرویس‌ها)
INTERNSHIP_DB_HOST=localhost
INTERNSHIP_DB_PORT=5432
INTERNSHIP_DB_NAME=internship
INTERNSHIP_DB_USER=postgres
INTERNSHIP_DB_PASSWORD=postgres

# اختیاری: به‌جای فیلدهای بالا
# INTERNSHIP_DATABASE_URL=postgresql://postgres:postgres@localhost:5432/internship

# سال تحصیلی پیش‌فرض
INTERNSHIP_ACADEMIC_YEAR=1404-1405

# flow-runtime — ساخت instance/پیشروی/کارتابل + ریست ستاد (internal-flow)
FLOW_RUNTIME_URL=http://127.0.0.1:4021
FLOW_RUNTIME_INTERNAL_SECRET=local-dev-change-in-production

# ظرفیت/رشته‌های مدرسه از upstream خارجی — URL را در محیط خود تنظیم کنید
# INTERNSHIP_SIDA_SERVICES_BASE_URL=https://upstream.example.test
INTERNSHIP_SIDA_CAPACITY_MODE=mock
# mock = بدون upstream (کاتالوگ لوکال) | live = فراخوانی upstream

# ── Redis (همان SSO/Gateway) ──
INTERNSHIP_REDIS_URL=redis://localhost:6379

# base-entity — lookup از HTTP (بدون direct DB)
# باید byte-to-byte با INTERNAL_API_SECRET سرویس base-entity یکی باشد
BASE_ENTITY_URL=http://localhost:4001
BASE_ENTITY_INTERNAL_SECRET=change-me-internal
INTERNSHIP_CURRENT_ACADEMIC_YEAR=1404

# پیام‌رسان — غیرفعال تا credentials تنظیم شود
# INTERNSHIP_BALE_MESSENGER_ENABLED=0
# INTERNSHIP_BALE_MESSENGER_BASE_URL=https://messenger.example.test
# INTERNSHIP_BALE_MESSENGER_USERNAME=
# INTERNSHIP_BALE_MESSENGER_PASSWORD=
# INTERNSHIP_BALE_MESSENGER_TOKEN=

# واژه‌نامه رشته‌های سیدا (seed خودکار در اولین استارت اگر جدول خالی باشد)
# INTERNSHIP_SIDA_MAJORS_CSV_PATH=/path/to/major_id.csv
# INTERNSHIP_MAJOR_HOURS_CSV_PATH=/path/to/major_internship_hours.csv
```

### `services/assessment/04-stays/.env.example`

```env
# Stays Assessment API — کپی به .env
# Windows: copy .env.example .env
# Sandbox: npm run sandbox:env (از ریشه monorepo) همین مقادیر را می‌نویسد.

STAYS_SERVICE_PORT=4013

# PostgreSQL — دیتابیس اختصاصی stays (جدا از SSO/flow/internship)
# لوکال پیش‌فرض 5432 | sandbox پیش‌فرض 5433
STAYS_DATABASE_URL=postgresql://postgres:sandbox-dev@127.0.0.1:5433/stays_assessment

# JWT داخلی سرویس (مستقل از SSO پلتفرم)
STAYS_JWT_SECRET=stays-assessment-jwt-secret-change-me

# One-time listing backfill (npm run db:geocode-listings) — not used on request path
# MAPBOX_ACCESS_TOKEN=

# Stripe Connect (host onboarding / webhooks).
# Leave empty for local demo: POST /bookings/:id/pay falls back to demo mode
# (sets paid_at + confirmed immediately — no PaymentIntent). When STRIPE_SECRET_KEY
# is set, the real PaymentIntent + webhook flow is used instead.
# STRIPE_SECRET_KEY=sk_test_...
# STRIPE_WEBHOOK_SECRET=whsec_...
# Charge currency for PaymentIntents (Stripe smallest unit; default usd)
# STRIPE_CURRENCY=usd

# Sync host wizard → flow_orchestrator.flow_instances (Workflow Studio :3020)
FLOW_ORCHESTRATOR_DATABASE_URL=postgresql://postgres:sandbox-dev@127.0.0.1:5433/flow_orchestrator
# Optional — defaults to ministry-of-education workspace
# FLOW_ORCHESTRATOR_WORKSPACE_KEY=ministry-of-education
# FLOW_ORCHESTRATOR_WORKSPACE_ID=

# اسکیما: services/assessment/04-stays/database/schema.sql (اعمال خودکار در استارت)
# فلوها: npm run sandbox:seed  →  databases/sandbox-fresh/03…21-flow-stays-*.sql
```

### `frontends/assessment/04-mf-stays/.env.example`

```env
# MF Stays (Vite) — کپی به .env یا .env.local
# Windows: copy .env.example .env

# ژئوکدینگ مقصد در سرچ‌بار (اختیاری). بدون توکن از کاتالوگ شهرها استفاده می‌شود.
# نقشه‌های Leaflet (جستجو، جزئیات، ویزارد) به توکن نیاز ندارند.
VITE_MAPBOX_TOKEN=

# API را MF از طریق proxy Vite به :4013 می‌فرستد؛ معمولاً نیازی به override نیست.
# VITE_STAYS_API_BASE_URL=http://127.0.0.1:4013
```

### `frontends/assessment/03-mf-internship/.env.example`

```env
# dev بدون شل/IAM: همهٔ مسیرها بدون چک visible-sections
VITE_SECTIONS_FILTER_DISABLED=true

# کلید فلو منتشرشده در flow_orchestrator
VITE_FLOW_KEY=internship.request.approval.v1

# ورود نمایشی پروتوتایپ (impersonation) — در production: false
# VITE_ALLOW_DEMO_LOGIN=false

# در dev مستقیم روی :3022 — لاگین شل/SSO روی :5176
# VITE_LOGIN_PATH=http://localhost:5176/login/
```

### `frontends/general/02-mf-base-entity/.env.example`

```env
# Base Entity Microfrontend — نمونهٔ متغیرهای محیطی
# کپی به .env در صورت نیاز.

# مبدأ Shell برای لینک ورود (در حالت توسعه اگر فرانت روی پورت جدا اجرا شود)
# VITE_SHELL_ORIGIN=http://localhost:4000
```

### `frontends/general/03-mf-workflow-studio/.env.example`

```env
# اورراید اختیاری پیشوند استاتیک؛ اگر خالی باشد از پیش‌فرض داخل vite.config.ts استفاده می‌شود.
# مقدار را با / شروع کنید؛ اسلش انتهایی اختیاری است.
# VITE_WORKFLOW_PUBLIC_BASE=/specs/_workflow/

# لینک ویزارد Become a Host در پنل فلوهای Stays (پیش‌فرض: http://127.0.0.1:3024/stays)
# VITE_STAYS_MF_URL=http://127.0.0.1:3024/stays
```

---

## 4. سرویس Stays (`services/assessment/04-stays`)

**مسیر:** `services/assessment/04-stays` (نه `services/general/stays`).

**Schema:** SQL خام — نه Prisma.
- فایل اصلی: `services/assessment/04-stays/database/schema.sql`
- اصلاحات بعدی روی boot: `services/assessment/04-stays/database/reforms_v1.sql`
- کپی مستند: `services/assessment/04-stays/database/documented/schema.sql`

### محتوای کامل `database/schema.sql`

```sql
-- Assessment stays (Airbnb-like) — standalone DB
-- Source of truth for stays_assessment. Applied on service boot and by sandbox:init-db.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE SCHEMA IF NOT EXISTS stays;

CREATE TABLE IF NOT EXISTS stays.users (
  id SERIAL PRIMARY KEY,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(255) NOT NULL,
  avatar_url TEXT,
  is_host BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS stays.listings (
  id SERIAL PRIMARY KEY,
  host_id INTEGER NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  title VARCHAR(500) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  property_type VARCHAR(80) NOT NULL DEFAULT 'apartment',
  room_type VARCHAR(80) NOT NULL DEFAULT 'entire_place',
  city VARCHAR(120) NOT NULL,
  country VARCHAR(120) NOT NULL DEFAULT 'Iran',
  address TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  price_per_night INTEGER NOT NULL,
  cleaning_fee INTEGER NOT NULL DEFAULT 0,
  max_guests INTEGER NOT NULL DEFAULT 2,
  bedrooms INTEGER NOT NULL DEFAULT 1,
  beds INTEGER NOT NULL DEFAULT 1,
  baths INTEGER NOT NULL DEFAULT 1,
  amenities JSONB NOT NULL DEFAULT '[]'::jsonb,
  photos JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS stays.bookings (
  id SERIAL PRIMARY KEY,
  listing_id INTEGER NOT NULL REFERENCES stays.listings(id) ON DELETE CASCADE,
  guest_id INTEGER NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  check_in DATE NOT NULL,
  check_out DATE NOT NULL,
  guests INTEGER NOT NULL DEFAULT 1,
  nights INTEGER NOT NULL,
  nightly_price INTEGER NOT NULL,
  cleaning_fee INTEGER NOT NULL DEFAULT 0,
  service_fee INTEGER NOT NULL DEFAULT 0,
  total_price INTEGER NOT NULL,
  status VARCHAR(40) NOT NULL DEFAULT 'confirmed',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT bookings_dates_chk CHECK (check_out > check_in)
);

CREATE TABLE IF NOT EXISTS stays.reviews (
  id SERIAL PRIMARY KEY,
  listing_id INTEGER NOT NULL REFERENCES stays.listings(id) ON DELETE CASCADE,
  booking_id INTEGER NOT NULL UNIQUE REFERENCES stays.bookings(id) ON DELETE CASCADE,
  reviewer_id INTEGER NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Legacy stays.wishlists removed — use wishlist_collections + items (see reforms_v1.sql)

CREATE TABLE IF NOT EXISTS stays.wishlist_collections (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  name VARCHAR(120) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, name)
);

CREATE TABLE IF NOT EXISTS stays.wishlist_collection_items (
  collection_id INTEGER NOT NULL REFERENCES stays.wishlist_collections(id) ON DELETE CASCADE,
  listing_id INTEGER NOT NULL REFERENCES stays.listings(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (collection_id, listing_id)
);

CREATE INDEX IF NOT EXISTS idx_wishlist_collections_user ON stays.wishlist_collections(user_id);
CREATE INDEX IF NOT EXISTS idx_wishlist_items_listing ON stays.wishlist_collection_items(listing_id);

CREATE INDEX IF NOT EXISTS idx_listings_city ON stays.listings(city);
CREATE INDEX IF NOT EXISTS idx_listings_host ON stays.listings(host_id);
CREATE INDEX IF NOT EXISTS idx_listings_price ON stays.listings(price_per_night);
CREATE INDEX IF NOT EXISTS idx_listings_room_type ON stays.listings(room_type);
CREATE INDEX IF NOT EXISTS idx_listings_property_type ON stays.listings(property_type);
CREATE INDEX IF NOT EXISTS idx_listings_amenities_gin ON stays.listings USING GIN (amenities);
CREATE INDEX IF NOT EXISTS idx_bookings_guest ON stays.bookings(guest_id);
CREATE INDEX IF NOT EXISTS idx_bookings_listing ON stays.bookings(listing_id);
CREATE INDEX IF NOT EXISTS idx_bookings_dates ON stays.bookings(listing_id, check_in, check_out);

-- ── Flow-aligned fields (idempotent) ─────────────────────────
ALTER TABLE stays.users ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE stays.users ADD COLUMN IF NOT EXISTS phone_verified BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE stays.users ADD COLUMN IF NOT EXISTS identity_verified BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE stays.users ADD COLUMN IF NOT EXISTS phone VARCHAR(40);
ALTER TABLE stays.users ADD COLUMN IF NOT EXISTS username VARCHAR(80);
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username ON stays.users (LOWER(username)) WHERE username IS NOT NULL;

ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS listing_status VARCHAR(20) NOT NULL DEFAULT 'published';
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS instant_book BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS instant_book_selective BOOLEAN NOT NULL DEFAULT false;
-- instant_book_dates / blocked_dates moved to listing_calendar_days (reforms_v1.sql)
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS cancellation_policy VARCHAR(20) NOT NULL DEFAULT 'moderate';
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS available_from DATE;
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS offering_type VARCHAR(40) NOT NULL DEFAULT 'home';
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS pricing_model VARCHAR(20) NOT NULL DEFAULT 'per_night';
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS service_area JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS service_types JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS duration_minutes INTEGER;
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS offering_profile JSONB NOT NULL DEFAULT '{}'::jsonb;

CREATE TABLE IF NOT EXISTS stays.listing_sessions (
  id SERIAL PRIMARY KEY,
  listing_id INTEGER NOT NULL REFERENCES stays.listings(id) ON DELETE CASCADE,
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  capacity INTEGER NOT NULL,
  spots_booked INTEGER NOT NULL DEFAULT 0,
  label VARCHAR(200) NOT NULL DEFAULT '',
  status VARCHAR(20) NOT NULL DEFAULT 'open',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT listing_sessions_time_chk CHECK (ends_at > starts_at)
);

CREATE INDEX IF NOT EXISTS idx_listing_sessions_listing ON stays.listing_sessions(listing_id, starts_at);

ALTER TABLE stays.bookings ADD COLUMN IF NOT EXISTS session_id INTEGER REFERENCES stays.listing_sessions(id) ON DELETE SET NULL;
ALTER TABLE stays.bookings ADD COLUMN IF NOT EXISTS booking_kind VARCHAR(20) NOT NULL DEFAULT 'stay';
ALTER TABLE stays.bookings ADD COLUMN IF NOT EXISTS service_address TEXT;
ALTER TABLE stays.bookings ADD COLUMN IF NOT EXISTS service_type TEXT;
ALTER TABLE stays.bookings ADD COLUMN IF NOT EXISTS qr_token VARCHAR(64);

ALTER TABLE stays.bookings ADD COLUMN IF NOT EXISTS message_to_host TEXT NOT NULL DEFAULT '';
-- refund_amount / host_response_status removed — see payments/refunds + FSM status (reforms_v1.sql)

ALTER TABLE stays.reviews ADD COLUMN IF NOT EXISTS rating_host SMALLINT CHECK (rating_host IS NULL OR rating_host BETWEEN 1 AND 5);
ALTER TABLE stays.reviews ADD COLUMN IF NOT EXISTS host_reply TEXT NOT NULL DEFAULT '';
ALTER TABLE stays.reviews ADD COLUMN IF NOT EXISTS categories JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE stays.reviews ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE stays.reviews ADD COLUMN IF NOT EXISTS moderation_status VARCHAR(20) NOT NULL DEFAULT 'published';
ALTER TABLE stays.reviews ADD COLUMN IF NOT EXISTS moderation_reason TEXT;

DO $$ BEGIN
  ALTER TABLE stays.reviews ADD CONSTRAINT reviews_moderation_chk
    CHECK (moderation_status IN ('pending', 'published', 'hidden', 'flagged'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Host reviews of guest (one per booking)
CREATE TABLE IF NOT EXISTS stays.guest_reviews (
  id SERIAL PRIMARY KEY,
  booking_id INTEGER NOT NULL UNIQUE REFERENCES stays.bookings(id) ON DELETE CASCADE,
  listing_id INTEGER NOT NULL REFERENCES stays.listings(id) ON DELETE CASCADE,
  host_id INTEGER NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  guest_id INTEGER NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  categories JSONB NOT NULL DEFAULT '{}'::jsonb,
  comment TEXT NOT NULL DEFAULT '',
  moderation_status VARCHAR(20) NOT NULL DEFAULT 'published',
  moderation_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT guest_reviews_moderation_chk
    CHECK (moderation_status IN ('pending', 'published', 'hidden', 'flagged'))
);

CREATE INDEX IF NOT EXISTS idx_guest_reviews_guest ON stays.guest_reviews(guest_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reviews_moderation ON stays.reviews(listing_id, moderation_status);

CREATE TABLE IF NOT EXISTS stays.messages (
  id SERIAL PRIMARY KEY,
  listing_id INTEGER NOT NULL REFERENCES stays.listings(id) ON DELETE CASCADE,
  sender_id INTEGER NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  recipient_id INTEGER NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  moderated BOOLEAN NOT NULL DEFAULT true,
  blocked_reason TEXT,
  booking_confirmed BOOLEAN NOT NULL DEFAULT false,
  message_kind VARCHAR(20) NOT NULL DEFAULT 'user',
  system_code VARCHAR(64),
  attachment_url TEXT,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_messages_listing ON stays.messages(listing_id, created_at);
CREATE INDEX IF NOT EXISTS idx_messages_participants ON stays.messages(listing_id, sender_id, recipient_id);

ALTER TABLE stays.messages ADD COLUMN IF NOT EXISTS message_kind VARCHAR(20) NOT NULL DEFAULT 'user';
ALTER TABLE stays.messages ADD COLUMN IF NOT EXISTS system_code VARCHAR(64);
ALTER TABLE stays.messages ADD COLUMN IF NOT EXISTS attachment_url TEXT;
ALTER TABLE stays.messages ADD COLUMN IF NOT EXISTS read_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS stays.message_typing (
  listing_id INTEGER NOT NULL REFERENCES stays.listings(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  peer_id INTEGER NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (listing_id, user_id, peer_id)
);

ALTER TABLE stays.bookings ADD COLUMN IF NOT EXISTS checkout_reminder_sent_at TIMESTAMPTZ;
ALTER TABLE stays.bookings ADD COLUMN IF NOT EXISTS review_reminder_sent_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS stays.booking_locks (
  id SERIAL PRIMARY KEY,
  listing_id INTEGER NOT NULL REFERENCES stays.listings(id) ON DELETE CASCADE,
  guest_id INTEGER NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  check_in DATE NOT NULL,
  check_out DATE NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT booking_locks_dates_chk CHECK (check_out > check_in)
);

CREATE INDEX IF NOT EXISTS idx_booking_locks_listing ON stays.booking_locks(listing_id, expires_at);
CREATE INDEX IF NOT EXISTS idx_booking_locks_active ON stays.booking_locks(listing_id, check_in, check_out);

-- ── Host wizard workflow sessions (Become a Host state machine) ──
CREATE TABLE IF NOT EXISTS stays.workflow_sessions (
  workflow_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id INTEGER NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  type VARCHAR(20) NOT NULL CHECK (type IN ('home', 'experience', 'service')),
  current_step VARCHAR(40) NOT NULL DEFAULT 'offering',
  status VARCHAR(20) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'completed')),
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  listing_id INTEGER REFERENCES stays.listings(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_workflow_sessions_user ON stays.workflow_sessions(user_id, status);
CREATE INDEX IF NOT EXISTS idx_workflow_sessions_listing ON stays.workflow_sessions(listing_id);

-- Maps Stays domain subjects → flow_orchestrator.flow_instances.id
CREATE TABLE IF NOT EXISTS stays.flow_process_registry (
  flow_instance_id UUID PRIMARY KEY,
  flow_key VARCHAR(120) NOT NULL,
  flow_version INTEGER NOT NULL DEFAULT 1,
  subject_type VARCHAR(60) NOT NULL,
  subject_id VARCHAR(120) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (flow_key, subject_type, subject_id)
);

CREATE INDEX IF NOT EXISTS idx_flow_process_registry_subject
  ON stays.flow_process_registry(subject_type, subject_id);

-- ── In-app notifications (host requests queue, guest confirmations) ──
CREATE TABLE IF NOT EXISTS stays.notifications (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  type VARCHAR(40) NOT NULL,
  title VARCHAR(200) NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user ON stays.notifications(user_id, read, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_booking ON stays.notifications((payload->>'booking_id'));

-- Airbnb-parity extensions (assessment)
-- price_overrides moved to listing_calendar_days.price_override (reforms_v1.sql)

-- Per-listing stay / booking-window rules (NULL = inherit platform booking_rules)
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS minimum_stay INTEGER;
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS maximum_stay INTEGER;
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS advance_notice_days INTEGER;
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS allow_same_day_booking BOOLEAN;
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS booking_window_days INTEGER;

-- Wizard pricing extras
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS weekend_price INTEGER;
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS smart_pricing BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS smart_pricing_min INTEGER;
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS smart_pricing_max INTEGER;

-- Buffer nights after a stay before the next booking can start (NULL = inherit / 0)
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS preparation_time_days INTEGER;

-- External calendar sync (iCal)
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS ical_import_url TEXT;
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS ical_export_token VARCHAR(64);
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS ical_last_synced_at TIMESTAMPTZ;
-- ical_blocked_dates moved to listing_calendar_days.availability = blocked_ical

CREATE UNIQUE INDEX IF NOT EXISTS idx_listings_ical_export_token
  ON stays.listings (ical_export_token) WHERE ical_export_token IS NOT NULL;

-- Per-listing pricing discounts (NULL = inherit platform booking_rules)
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS pricing_discounts JSONB;

-- Host may require guests to have verified email + phone before booking
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS require_verified_guest BOOLEAN NOT NULL DEFAULT false;

-- Listing-specific check-in / check-out clock times + guest access instructions
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS check_in_time TIME NOT NULL DEFAULT '15:00';
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS check_out_time TIME NOT NULL DEFAULT '11:00';
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS access_instructions TEXT NOT NULL DEFAULT '';

ALTER TABLE stays.users ADD COLUMN IF NOT EXISTS notification_prefs JSONB NOT NULL DEFAULT '{"email":true,"sms":false,"in_app":true}'::jsonb;
ALTER TABLE stays.users ADD COLUMN IF NOT EXISTS refer_code VARCHAR(40);
ALTER TABLE stays.users ADD COLUMN IF NOT EXISTS refer_success_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE stays.users ADD COLUMN IF NOT EXISTS is_admin BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE stays.users ADD COLUMN IF NOT EXISTS preferred_first_name VARCHAR(255);
ALTER TABLE stays.users ADD COLUMN IF NOT EXISTS residential_address TEXT;
ALTER TABLE stays.users ADD COLUMN IF NOT EXISTS mailing_address TEXT;
ALTER TABLE stays.users ADD COLUMN IF NOT EXISTS emergency_contact_name VARCHAR(255);
ALTER TABLE stays.users ADD COLUMN IF NOT EXISTS emergency_contact_phone VARCHAR(40);
ALTER TABLE stays.users ADD COLUMN IF NOT EXISTS show_read_receipts BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE stays.users ADD COLUMN IF NOT EXISTS deactivated_at TIMESTAMPTZ;
ALTER TABLE stays.users ADD COLUMN IF NOT EXISTS profile_prompts JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE stays.users ADD COLUMN IF NOT EXISTS profile_intro TEXT;
ALTER TABLE stays.users ADD COLUMN IF NOT EXISTS travel_stamps JSONB NOT NULL DEFAULT '{"show_public":true,"places":[null,null,null,null,null]}'::jsonb;

ALTER TABLE stays.wishlist_collections ADD COLUMN IF NOT EXISTS share_token VARCHAR(64);
CREATE UNIQUE INDEX IF NOT EXISTS idx_wishlist_share_token
  ON stays.wishlist_collections (share_token) WHERE share_token IS NOT NULL;

CREATE TABLE IF NOT EXISTS stays.platform_settings (
  key VARCHAR(80) PRIMARY KEY,
  value JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO stays.platform_settings (key, value)
VALUES (
  'review_policy',
  '{"edit_window_hours":48,"require_completed":true,"auto_moderate":true}'::jsonb
)
ON CONFLICT (key) DO NOTHING;

INSERT INTO stays.platform_settings (key, value)
VALUES ('instant_book_global', '{"enabled": true}'::jsonb)
ON CONFLICT (key) DO NOTHING;

INSERT INTO stays.platform_settings (key, value)
VALUES (
  'booking_engine',
  '{
    "host_approval_required": true,
    "approval_timeout_hours": 24,
    "payment_timeout_minutes": 30,
    "cancellation_policy": "moderate"
  }'::jsonb
)
ON CONFLICT (key) DO NOTHING;

INSERT INTO stays.platform_settings (key, value)
VALUES ('lock_pending_bookings', '{"enabled": false}'::jsonb)
ON CONFLICT (key) DO NOTHING;

INSERT INTO stays.platform_settings (key, value)
VALUES (
  'booking_rules',
  '{
    "minimum_stay": 1,
    "maximum_stay": null,
    "advance_notice_days": 0,
    "allow_same_day_booking": true,
    "booking_window_days": null,
    "weekly_discount_pct": 0,
    "monthly_discount_pct": 0,
    "early_bird_days": 0,
    "early_bird_pct": 0,
    "last_minute_days": 0,
    "last_minute_pct": 0,
    "lock_pending_bookings": false,
    "approval_timeout_hours": 24,
    "payment_timeout_minutes": 30
  }'::jsonb
)
ON CONFLICT (key) DO NOTHING;

-- ── Booking FSM columns ──────────────────────────────────────
ALTER TABLE stays.bookings ADD COLUMN IF NOT EXISTS booking_mode VARCHAR(32);
ALTER TABLE stays.bookings ADD COLUMN IF NOT EXISTS approval_deadline TIMESTAMPTZ;
ALTER TABLE stays.bookings ADD COLUMN IF NOT EXISTS payment_deadline TIMESTAMPTZ;
-- paid_at moved to stays.payments.captured_at (reforms_v1.sql)
ALTER TABLE stays.bookings ADD COLUMN IF NOT EXISTS cancelled_by VARCHAR(16);

-- Trip change (amend dates) — child request rows point at the original booking
ALTER TABLE stays.bookings ADD COLUMN IF NOT EXISTS amends_booking_id INTEGER REFERENCES stays.bookings(id) ON DELETE SET NULL;
ALTER TABLE stays.bookings ADD COLUMN IF NOT EXISTS change_kind VARCHAR(32);
CREATE INDEX IF NOT EXISTS idx_bookings_amends
  ON stays.bookings (amends_booking_id) WHERE amends_booking_id IS NOT NULL;

-- Migrate legacy statuses → FSM (idempotent); money/host_response handled in reforms_v1.sql
UPDATE stays.bookings SET status = 'waiting_for_host_approval'
WHERE status IN ('pending', 'pending_approval');
UPDATE stays.bookings SET status = 'confirmed' WHERE status = 'paid';
UPDATE stays.bookings SET status = 'checked_in' WHERE status = 'in_stay';
UPDATE stays.bookings SET status = 'declined_by_host' WHERE status = 'rejected';
UPDATE stays.bookings SET status = 'cancelled_by_guest', cancelled_by = COALESCE(cancelled_by, 'guest')
WHERE status = 'cancelled';

CREATE INDEX IF NOT EXISTS idx_bookings_approval_deadline
  ON stays.bookings (approval_deadline) WHERE approval_deadline IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_bookings_payment_deadline
  ON stays.bookings (payment_deadline) WHERE payment_deadline IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_bookings_status ON stays.bookings (status);

ALTER TABLE stays.bookings ADD COLUMN IF NOT EXISTS decline_reason VARCHAR(64);
ALTER TABLE stays.bookings ADD COLUMN IF NOT EXISTS decline_note TEXT;

-- Host pre-approve for inquiry guests (discounted hold without a guest request)
CREATE TABLE IF NOT EXISTS stays.preapprovals (
  id SERIAL PRIMARY KEY,
  listing_id INTEGER NOT NULL REFERENCES stays.listings(id) ON DELETE CASCADE,
  host_id INTEGER NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  guest_id INTEGER NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  check_in DATE NOT NULL,
  check_out DATE NOT NULL,
  guests INTEGER NOT NULL DEFAULT 1,
  offer_price INTEGER NOT NULL,
  message TEXT NOT NULL DEFAULT '',
  status VARCHAR(20) NOT NULL DEFAULT 'active',
  expires_at TIMESTAMPTZ NOT NULL,
  lock_id INTEGER REFERENCES stays.booking_locks(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT preapprovals_dates_chk CHECK (check_out > check_in),
  CONSTRAINT preapprovals_status_chk CHECK (status IN ('active', 'accepted', 'expired', 'cancelled'))
);

CREATE INDEX IF NOT EXISTS idx_preapprovals_guest ON stays.preapprovals(guest_id, status, expires_at);
CREATE INDEX IF NOT EXISTS idx_preapprovals_listing ON stays.preapprovals(listing_id, status);

CREATE TABLE IF NOT EXISTS stays.cohost_invites (
  id SERIAL PRIMARY KEY,
  host_id INTEGER NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  email VARCHAR(255) NOT NULL,
  role VARCHAR(40) NOT NULL,
  status VARCHAR(40) NOT NULL DEFAULT 'sent',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cohost_invites_host ON stays.cohost_invites(host_id, created_at DESC);

CREATE TABLE IF NOT EXISTS stays.gift_cards (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES stays.users(id) ON DELETE SET NULL,
  code VARCHAR(40) NOT NULL UNIQUE,
  amount INTEGER NOT NULL,
  demo BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── Spec parity extensions (idempotent) ───────────────────────
ALTER TABLE stays.reviews ADD COLUMN IF NOT EXISTS revealed_at TIMESTAMPTZ;
ALTER TABLE stays.reviews ADD COLUMN IF NOT EXISTS private_feedback TEXT NOT NULL DEFAULT '';
ALTER TABLE stays.guest_reviews ADD COLUMN IF NOT EXISTS revealed_at TIMESTAMPTZ;

ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS avg_rating NUMERIC(3,2) NOT NULL DEFAULT 0;
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS review_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS category_averages JSONB NOT NULL DEFAULT '{}'::jsonb;

CREATE INDEX IF NOT EXISTS idx_reviews_revealed ON stays.reviews(listing_id, revealed_at)
  WHERE revealed_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_reviews_unrevealed ON stays.reviews(booking_id)
  WHERE revealed_at IS NULL;

-- Existing published reviews are already public — backfill reveal timestamps
UPDATE stays.reviews
SET revealed_at = COALESCE(revealed_at, created_at)
WHERE revealed_at IS NULL AND moderation_status = 'published';

UPDATE stays.guest_reviews
SET revealed_at = COALESCE(revealed_at, created_at)
WHERE revealed_at IS NULL AND moderation_status = 'published';

-- Seed denormalized listing ratings from revealed published reviews
UPDATE stays.listings l SET
  avg_rating = COALESCE(sub.avg_rating, 0),
  review_count = COALESCE(sub.review_count, 0)
FROM (
  SELECT listing_id,
         ROUND(AVG(rating)::numeric, 2) AS avg_rating,
         COUNT(*)::int AS review_count
  FROM stays.reviews
  WHERE moderation_status = 'published' AND revealed_at IS NOT NULL
  GROUP BY listing_id
) sub
WHERE l.id = sub.listing_id;

CREATE INDEX IF NOT EXISTS idx_bookings_listing_status ON stays.bookings(listing_id, status);
CREATE INDEX IF NOT EXISTS idx_listings_city_country ON stays.listings(city, country);
CREATE INDEX IF NOT EXISTS idx_listings_geo ON stays.listings(latitude, longitude);

-- ── Host analytics (views, attribution, response timing) ──
ALTER TABLE stays.bookings ADD COLUMN IF NOT EXISTS booking_source VARCHAR(32) NOT NULL DEFAULT 'direct';
ALTER TABLE stays.bookings ADD COLUMN IF NOT EXISTS host_responded_at TIMESTAMPTZ;
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS view_count INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS stays.listing_views (
  id BIGSERIAL PRIMARY KEY,
  listing_id INTEGER NOT NULL REFERENCES stays.listings(id) ON DELETE CASCADE,
  viewer_id INTEGER REFERENCES stays.users(id) ON DELETE SET NULL,
  source VARCHAR(32) NOT NULL DEFAULT 'direct',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_listing_views_listing_created
  ON stays.listing_views(listing_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_listing_views_created ON stays.listing_views(created_at);
CREATE INDEX IF NOT EXISTS idx_bookings_source ON stays.bookings(booking_source);

-- ── Stripe Connect (host payouts) ──
ALTER TABLE stays.users ADD COLUMN IF NOT EXISTS stripe_account_id VARCHAR(255);
ALTER TABLE stays.users ADD COLUMN IF NOT EXISTS stripe_onboarding_status VARCHAR(40);
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_stripe_account_id
  ON stays.users (stripe_account_id)
  WHERE stripe_account_id IS NOT NULL;

-- PaymentIntent / refund columns live on stays.payments + stays.refunds (reforms_v1.sql)

-- ── Stripe Connect payout ledger (destination-charge transfers) ──
CREATE TABLE IF NOT EXISTS stays.payouts (
  id SERIAL PRIMARY KEY,
  host_id INTEGER NOT NULL REFERENCES stays.users(id) ON DELETE RESTRICT,
  amount INTEGER NOT NULL,
  stripe_transfer_id VARCHAR(255),
  status VARCHAR(40) NOT NULL DEFAULT 'pending',
  scheduled_for TIMESTAMPTZ,
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_payouts_stripe_transfer_id
  ON stays.payouts (stripe_transfer_id)
  WHERE stripe_transfer_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_payouts_host_paid
  ON stays.payouts (host_id, paid_at DESC NULLS LAST);

-- ── Integrity constraints (idempotent) — prevent invalid domain values later ──
DO $$ BEGIN
  ALTER TABLE stays.listings ADD CONSTRAINT listings_offering_type_chk
    CHECK (offering_type IN ('home', 'experience', 'service'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE stays.listings ADD CONSTRAINT listings_listing_status_chk
    CHECK (listing_status IN ('draft', 'published', 'unpublished', 'deleted'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE stays.listings ADD CONSTRAINT listings_cancellation_policy_chk
    CHECK (cancellation_policy IN ('flexible', 'moderate', 'strict'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE stays.listings ADD CONSTRAINT listings_pricing_model_chk
    CHECK (pricing_model IN ('per_night', 'per_person', 'flat_session', 'per_session', 'fixed'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE stays.listings ADD CONSTRAINT listings_stay_bounds_chk
    CHECK (
      minimum_stay IS NULL
      OR maximum_stay IS NULL
      OR maximum_stay >= minimum_stay
    );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE stays.listings ADD CONSTRAINT listings_price_nonneg_chk
    CHECK (price_per_night >= 0 AND cleaning_fee >= 0);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE stays.bookings ADD CONSTRAINT bookings_kind_chk
    CHECK (booking_kind IN ('stay', 'experience', 'service'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE stays.bookings ADD CONSTRAINT bookings_mode_chk
    CHECK (
      booking_mode IS NULL
      OR booking_mode IN ('instant_book', 'request_to_book')
    );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Canonical FSM only (legacy aliases migrated above / in reforms_v1.sql)
DO $$ BEGIN
  ALTER TABLE stays.bookings ADD CONSTRAINT bookings_status_fsm_chk
    CHECK (status IN (
      'draft',
      'request_submitted',
      'waiting_for_host_approval',
      'waiting_for_payment',
      'confirmed',
      'checked_in',
      'checked_out',
      'completed',
      'cancelled_by_guest',
      'cancelled_by_host',
      'declined_by_host',
      'expired_approval',
      'expired_payment',
      'refunded'
    ));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE stays.bookings ADD CONSTRAINT bookings_cancelled_by_chk
    CHECK (cancelled_by IS NULL OR cancelled_by IN ('guest', 'host', 'system'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE stays.bookings ADD CONSTRAINT bookings_money_nonneg_chk
    CHECK (
      nights >= 0
      AND nightly_price >= 0
      AND cleaning_fee >= 0
      AND service_fee >= 0
      AND total_price >= 0
    );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS idx_listings_offering_type ON stays.listings (offering_type);
CREATE INDEX IF NOT EXISTS idx_listings_listing_status ON stays.listings (listing_status)
  WHERE listing_status <> 'deleted';
CREATE INDEX IF NOT EXISTS idx_listings_instant_book ON stays.listings (instant_book)
  WHERE instant_book = true;
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_refer_code
  ON stays.users (refer_code) WHERE refer_code IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_messages_recipient_unread
  ON stays.messages (recipient_id, created_at DESC) WHERE read_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_bookings_guest_status
  ON stays.bookings (guest_id, status);

-- ── updated_at on users/bookings/payments/payouts (+ BEFORE UPDATE auto-touch) ──
-- Stays had no updated_at triggers before; app often also sets updated_at = NOW().
ALTER TABLE stays.users ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE stays.bookings ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

DO $$ BEGIN
  ALTER TABLE stays.payments ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE stays.payouts ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

CREATE OR REPLACE FUNCTION stays.tg_set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_users_set_updated_at ON stays.users;
CREATE TRIGGER trg_users_set_updated_at
  BEFORE UPDATE ON stays.users
  FOR EACH ROW EXECUTE FUNCTION stays.tg_set_updated_at();

DROP TRIGGER IF EXISTS trg_bookings_set_updated_at ON stays.bookings;
CREATE TRIGGER trg_bookings_set_updated_at
  BEFORE UPDATE ON stays.bookings
  FOR EACH ROW EXECUTE FUNCTION stays.tg_set_updated_at();

DO $$ BEGIN
  DROP TRIGGER IF EXISTS trg_payments_set_updated_at ON stays.payments;
  CREATE TRIGGER trg_payments_set_updated_at
    BEFORE UPDATE ON stays.payments
    FOR EACH ROW EXECUTE FUNCTION stays.tg_set_updated_at();
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

DO $$ BEGIN
  DROP TRIGGER IF EXISTS trg_payouts_set_updated_at ON stays.payouts;
  CREATE TRIGGER trg_payouts_set_updated_at
    BEFORE UPDATE ON stays.payouts
    FOR EACH ROW EXECUTE FUNCTION stays.tg_set_updated_at();
EXCEPTION WHEN undefined_table THEN NULL;
END $$;
```

### Seed / migration / DB scripts (فقط نام)

**SQL**
- `schema.sql`
- `reforms_v1.sql`
- `documented/schema.sql`

**`src/scripts/`**
- `seed.ts`
- `seedBulkOnly.ts`
- `seedLocalAdmin.ts`
- `seedDemoApproval.ts`
- `seedExperiences.ts`
- `seedMockHosts.ts`
- `seedRichData.ts`
- `seedListings.ts`
- `resetDb.ts`
- `geocodeListings.ts`
- `refreshPhotos.ts`

**`scripts/`**
- `db-reset.js`
- `verify-reforms.mjs`

npm scripts مرتبط: `db:init`, `db:reset`, `db:seed-bulk`, `db:seed-fresh`, `db:seed-local-admin`, `db:reset-test`, `db:geocode-listings`.

---

## 5. IAM/SSO → سرویس‌ها (`docs/09-authentication-and-iam.md`) — خلاصه ۱۰ خطی

1. Login از mf-sso به API SSO؛ سشن در **Redis** ذخیره می‌شود (`SESSION_REDIS_URL` + `SESSION_SECRET` یکسان با Gateway).
2. مرورگر کوکی httpOnly (sameSite=lax) را به **Gateway** می‌فرستد.
3. Gateway کاربر را از سشن می‌شناسد و **قوانین IAM** (`accessControlMiddleware`) را چک می‌کند.
4. درخواست به سرویس مقصد **forward** می‌شود (با هدرهای هویت کاربر).
5. نقش‌ها به شکل `apps.<scope>.roles.<role>@<organ-path>`؛ لیست نقش و نقش فعال (`activeRoleByApp`) در سشن SSO است.
6. جداول IAM داخل همان DB `sso_runtime` هستند (Rules، path patterns، Gateway APIs، frontend access sections).
7. MFها بخش‌های UI را با `componentAccess` / frontend-spec به IAM می‌بندند.
8. Base Entity برای پروفایل سازمانی از HTTP API استفاده می‌شود (نه SQL مستقیم بین DBها).
9. **Stays assessment مستقل از SSO/IAM پلتفرم است** — auth خودش (`POST /auth/login` + JWT داخلی `STAYS_JWT_SECRET`)؛ Gateway فقط پروکسی `/api/v1/stays` می‌کند بدون الزام SSO پلتفرم.
10. اگر `SESSION_SECRET` بین Gateway و SSO فرق کند، login می‌شود ولی API بعدی 401 می‌دهد.

---

## 6. Runtime / Sandbox defaults

| مورد | مقدار |
|------|--------|
| Node.js | `>=18` (`engines` در ریشه `package.json`) |
| Package manager | فیلد `packageManager`: **pnpm@10.29.3**؛ اسکریپت‌ها/README عمدتاً با **npm workspaces** (`npm install`, `npm run …`) |
| PostgreSQL image | `postgres:16-alpine` (`docker-compose.sandbox.yml`) |
| DB name (پیش‌فرض کانتینر) | `postgres` (سپس `00-create-databases.sql` پنج DB دامنه را می‌سازد) |
| PG host port (sandbox) | **5433** → داخل کانتینر 5432 (`SANDBOX_PG_PORT`) |
| PG لوکال معمول | **5432** |
| User / password (sandbox) | `postgres` / `sandbox-dev` |
| Redis sandbox host port | **6380** → داخل 6379 |
| Stays DB | `stays_assessment` |

```bash
# sandbox
docker compose -f docker-compose.sandbox.yml up -d
# یا
npm run sandbox:setup
```
