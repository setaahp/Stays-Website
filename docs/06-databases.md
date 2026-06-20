# ۶. دیتابیس

[← فرانت‌ها](05-frontends.md) · [فهرست](README.md) · [بعد: راه‌اندازی →](07-getting-started.md)

## نقش پوشه `databases/`

فایل‌های SQL **اسکیمای اولیه** برای راه‌اندازی لوکال. migrationهای Sequelize در هر سرویس (`migrations/`) تغییرات بعدی را اعمال می‌کنند.

## سه دیتابیس پلتفرم

| دیتابیس PostgreSQL | مصرف‌کننده‌ها |
|--------------------|----------------|
| `sso_runtime` | SSO + IAM |
| `base_entity_runtime` | Base Entity |
| `flow_orchestrator` | Flow Admin + Flow Runtime + Flow Monitor |

چرا IAM و SSO یک DB؟ جدول‌های IAM از ابتدا در کنار SSO طراحی شده‌اند (قوانین، نقش، بخش فرانت).

## فایل‌های موجود

| فایل | توضیح |
|------|--------|
| `00-create-databases.sql` | `CREATE DATABASE` سه نام بالا |
| `sso_runtime-schema.sql` | جداول SSO/IAM (schema-only dump) |
| `base_entity_runtime-schema.sql` | جداول Base Entity |
| `flow_orchestrator-schema.sql` | جداول فلو و استودیو |

اسکیماها با `pg_dump --schema-only` از PostgreSQL لوکال `127.0.0.1:5432` گرفته شده‌اند.

## راه‌اندازی اولیه (گام‌به‌گام)

### پیش‌نیاز

PostgreSQL 16 (یا سازگار) روی پورت **5432** در حال اجرا.

### ۱. ایجاد دیتابیس

```bash
psql -h 127.0.0.1 -p 5432 -U postgres -f databases/00-create-databases.sql
```

اگر دیتابیس از قبل وجود داشت، خطا می‌گیرید — یا DB را drop کنید (فقط dev) یا مرحله را رد کنید.

### ۲. بارگذاری اسکیما

```bash
psql -h 127.0.0.1 -p 5432 -U postgres -d sso_runtime -f databases/sso_runtime-schema.sql
psql -h 127.0.0.1 -p 5432 -U postgres -d base_entity_runtime -f databases/base_entity_runtime-schema.sql
psql -h 127.0.0.1 -p 5432 -U postgres -d flow_orchestrator -f databases/flow_orchestrator-schema.sql
```

### ۳. هم‌خوانی env سرویس‌ها

در `.env` هر سرویس نام دیتابیس را درست بگذارید:

```env
# SSO
SSO_DATABASE_URL=postgresql://postgres:YOUR_PASS@127.0.0.1:5432/sso_runtime

# IAM
DATABASE_URL=postgresql://postgres:YOUR_PASS@127.0.0.1:5432/sso_runtime

# Base Entity
BASE_ENTITY_DB_NAME=base_entity_runtime
BASE_ENTITY_DB_HOST=127.0.0.1
BASE_ENTITY_DB_PORT=5432

# Flow (هر سه سرویس)
FLOW_ORCHESTRATOR_DB_NAME=flow_orchestrator
FLOW_ORCHESTRATOR_DB_HOST=127.0.0.1
```

## Redis (جدا از PostgreSQL)

سشن Gateway/SSO در **Redis** است، نه PostgreSQL:

```env
SESSION_SECRET=یک-رشته-طولانی-یکسان-در-gateway-و-sso
SESSION_REDIS_URL=redis://127.0.0.1:6379
```

بدون Redis، login ممکن است کار کند ولی سشن پایدار نماند.

## به‌روزرسانی اسکیما در git

پس از migration در سرویس و تست لوکال:

```bash
pg_dump -h 127.0.0.1 -p 5432 -U postgres -d sso_runtime \
  --schema-only --no-owner --no-privileges \
  > databases/sso_runtime-schema.sql
```

همین کار برای `base_entity_runtime` و `flow_orchestrator`.

## دادهٔ اولیه (seed)

برای محیط آمادهٔ dev: [راه‌اندازی sandbox](12-sandbox-fresh-setup.md) (`npm run sandbox:setup`). در غیر این صورت کاربر و دادهٔ تست را در DB لوکال یا migration/seed سرویس‌ها تعریف کنید.

## عیب‌یابی اتصال

| خطا | بررسی |
|-----|--------|
| `database "sso" does not exist` | نام DB باید `sso_runtime` باشد نه `sso` |
| `relation does not exist` | اسکیما load نشده |
| `password authentication failed` | `.env` با کاربر PostgreSQL |
