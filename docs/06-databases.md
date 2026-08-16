# ۶. دیتابیس

[← فرانت‌ها](05-frontends.md) · [فهرست](README.md) · [بعد: راه‌اندازی →](07-getting-started.md)

## نقش پوشه `databases/`

فایل‌های SQL **اسکیمای اولیه** برای راه‌اندازی لوکال. migrationهای Sequelize در هر سرویس (`migrations/`) تغییرات بعدی را اعمال می‌کنند. اسکیمای Stays در `services/assessment/04-stays/database/schema.sql` است و روی boot سرویس / `sandbox:init-db` اعمال می‌شود.

## دیتابیس‌های پلتفرم + assessment

| دیتابیس PostgreSQL | مصرف‌کننده‌ها |
|--------------------|----------------|
| `sso_runtime` | SSO + IAM |
| `base_entity_runtime` | Base Entity |
| `flow_orchestrator` | Flow Admin + Flow Runtime + Flow Monitor |
| `internship` | سرویس کارورزی |
| `stays_assessment` | Stays Assessment API |

چرا IAM و SSO یک DB؟ جدول‌های IAM از ابتدا در کنار SSO طراحی شده‌اند (قوانین، نقش، بخش فرانت).

## فایل‌های موجود

| فایل | توضیح |
|------|--------|
| `00-create-databases.sql` | `CREATE DATABASE` پنج نام بالا (idempotent با `\gexec`) |
| `sso_runtime-schema.sql` | جداول SSO/IAM (schema-only dump) |
| `base_entity_runtime-schema.sql` | جداول Base Entity |
| `flow_orchestrator-schema.sql` | جداول فلو و استودیو |
| `internship-schema.sql` | جداول کارورزی |
| `services/assessment/04-stays/database/schema.sql` | جداول Stays |
| `sandbox-fresh/` | seed فلو/IAM/سازمان (`npm run sandbox:seed`) |

اسکیماهای پلتفرم با `pg_dump --schema-only` از PostgreSQL لوکال گرفته شده‌اند.

## راه‌اندازی اولیه (گام‌به‌گام)

### پیش‌نیاز

PostgreSQL 16 (یا سازگار) روی پورت **5432** در حال اجرا — یا sandbox روی **5433**.

### ۱. ایجاد دیتابیس

```bash
psql -h 127.0.0.1 -p 5432 -U postgres -f databases/00-create-databases.sql
```

### ۲. بارگذاری اسکیما

```bash
psql -h 127.0.0.1 -p 5432 -U postgres -d sso_runtime -f databases/sso_runtime-schema.sql
psql -h 127.0.0.1 -p 5432 -U postgres -d base_entity_runtime -f databases/base_entity_runtime-schema.sql
psql -h 127.0.0.1 -p 5432 -U postgres -d flow_orchestrator -f databases/flow_orchestrator-schema.sql
psql -h 127.0.0.1 -p 5432 -U postgres -d internship -f databases/internship-schema.sql
psql -h 127.0.0.1 -p 5432 -U postgres -d stays_assessment -f services/assessment/04-stays/database/schema.sql
```

### ۳. هم‌خوانی env سرویس‌ها

در `.env` هر سرویس نام دیتابیس را درست بگذارید (نمونه کامل در `.env.example` هر پوشه):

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

# Stays
STAYS_DATABASE_URL=postgresql://postgres:YOUR_PASS@127.0.0.1:5432/stays_assessment
FLOW_ORCHESTRATOR_DATABASE_URL=postgresql://postgres:YOUR_PASS@127.0.0.1:5432/flow_orchestrator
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

همین کار برای `base_entity_runtime`، `flow_orchestrator`، `internship`. برای Stays فایل `services/assessment/04-stays/database/schema.sql` را مستقیماً ویرایش کنید (idempotent).

## دادهٔ اولیه (seed)

برای محیط آمادهٔ dev: [راه‌اندازی sandbox](12-sandbox-fresh-setup.md) (`npm run sandbox:setup`). این کار فلوهای Stays (`03`…`21`) را هم در `flow_orchestrator` import می‌کند.

## عیب‌یابی اتصال

| خطا | بررسی |
|-----|--------|
| `database "sso" does not exist` | نام DB باید `sso_runtime` باشد نه `sso` |
| `database "stays_assessment" does not exist` | `00-create-databases.sql` یا `sandbox:init-db` |
| `relation does not exist` | اسکیما load نشده |
| `password authentication failed` | `.env` با کاربر PostgreSQL |
