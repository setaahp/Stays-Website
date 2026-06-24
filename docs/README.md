# مستندات پلتفرم Integrated Systems

فهرست اسناد راه‌اندازی و توسعه. ترتیب پیشنهادی از شمارهٔ ۱ به بعد است.

## این پروژه چیست؟

**Integrated Systems** پلتفرم پایه برای سامانه‌های سازمانی با معماری **میکروسرویس + میکروفرانت** است: SSO، IAM، Gateway، Shell، Base Entity و Flow. سرویس و فرانت محصول روی همین بستر اضافه می‌شوند.

## فهرست اسناد

| # | سند | محتوا |
|---|-----|--------|
| 1 | [معرفی و مفاهیم پایه](01-introduction.md) | میکروسرویس، میکروفرانت، Gateway، Shell، SSO، IAM |
| 2 | [ساختار پوشه‌ها](02-project-structure.md) | درخت ریپو و نقش هر پوشه |
| 3 | [معماری و جریان درخواست](03-architecture.md) | دیاگرام، احراز هویت، پروکسی API |
| 4 | [سرویس‌های بک‌اند](04-services.md) | SSO، IAM، Base Entity، Flow |
| 5 | [فرانت‌اند و Shell](05-frontends.md) | پورت‌ها، URLها، لود MFها |
| 6 | [دیتابیس](06-databases.md) | PostgreSQL، اسکیما، Redis |
| 7 | [راه‌اندازی از صفر](07-getting-started.md) | نصب، env، اجرای stack |
| 8 | [راهنمای توسعه](08-development.md) | اسکریپت‌ها، build، افزودن محصول |
| 9 | [احراز هویت و IAM](09-authentication-and-iam.md) | سشن، نقش، بخش‌های فرانت |
| 10 | [پکیج‌های مشترک](10-packages.md) | shared-ui و وابستگی‌ها |
| 11 | [عیب‌یابی](11-troubleshooting.md) | خطاهای رایج |
| 12 | [راه‌اندازی sandbox](12-sandbox-fresh-setup.md) | PostgreSQL/Redis روی پورت جدا + seed دمو |
| 13 | [Stays — اجاره اقامتگاه](13-stays-assessment.md) | محصول assessment: API، UI، دمو، seed، فلوها |

## شروع سریع

**Sandbox (پورت 5433):** [راه‌اندازی sandbox](12-sandbox-fresh-setup.md)

```bash
npm install
npm run sandbox:setup
npm run dev:stack
```

**PostgreSQL روی 5432:**

```bash
psql -h 127.0.0.1 -p 5432 -U postgres -f databases/00-create-databases.sql
psql -h 127.0.0.1 -p 5432 -U postgres -d sso_runtime -f databases/sso_runtime-schema.sql
psql -h 127.0.0.1 -p 5432 -U postgres -d base_entity_runtime -f databases/base_entity_runtime-schema.sql
psql -h 127.0.0.1 -p 5432 -U postgres -d flow_orchestrator -f databases/flow_orchestrator-schema.sql
# .env هر سرویس را از .env.example کپی و تنظیم کنید
npm run dev:stack
```

| آدرس | نقش |
|------|-----|
| http://localhost:5173 | Shell |
| http://localhost:4000 | Gateway (`/health`) |
| http://localhost:5176/login | ورود (mf-sso) |
| http://localhost:5177/iam | مدیریت دسترسی |
