# ۷. راه‌اندازی از صفر

[← دیتابیس](06-databases.md) · [فهرست](README.md) · [بعد: توسعه →](08-development.md)

راهنمای گام‌به‌گام برای توسعه‌دهندهٔ تازه‌وارد.

## ۱. پیش‌نیازهای نرم‌افزار

| نرم‌افزار | نسخه پیشنهادی |
|-----------|----------------|
| Node.js | 18 یا بالاتر (`node -v`) |
| npm | همراه Node |
| PostgreSQL | 16 روی `localhost:5432` |
| Redis | برای سشن (پورت 6379) |
| Git | clone ریپو |

اختیاری: `psql` در PATH برای اسکریپت‌های دیتابیس. (در حالت sandbox اگر `psql` نصب نباشد، اسکریپت‌ها می‌توانند از `docker exec` استفاده کنند.)

## ۲. Clone و نصب

```bash
git clone <repo-url> integrated-systems
cd integrated-systems
npm install
```

اولین `npm install` ممکن است چند دقیقه طول بکشد (همه workspaceها).

## ۳. PostgreSQL

### ایجاد DB و اسکیما

مطابق [06-databases.md](06-databases.md):

```bash
psql -h 127.0.0.1 -p 5432 -U postgres -f databases/00-create-databases.sql
psql -h 127.0.0.1 -p 5432 -U postgres -d sso_runtime -f databases/sso_runtime-schema.sql
psql -h 127.0.0.1 -p 5432 -U postgres -d base_entity_runtime -f databases/base_entity_runtime-schema.sql
psql -h 127.0.0.1 -p 5432 -U postgres -d flow_orchestrator -f databases/flow_orchestrator-schema.sql
```

### Redis

```bash
# macOS با Homebrew مثال:
brew services start redis
# یا docker:
# docker run -d -p 6379:6379 redis:7
```

## ۴. فایل‌های محیطی (.env)

فایل `.env` در git **نیست**. از `.env.example` کپی کنید:

```bash
cp apps/gateway/.env.example apps/gateway/.env
cp services/general/00-sso/.env.example services/general/00-sso/.env
cp services/general/00-iam/.env.example services/general/00-iam/.env
cp services/general/02-base-entity/.env.example services/general/02-base-entity/.env
cp services/general/03-1-flow-admin/.env.example services/general/03-1-flow-admin/.env
cp services/general/03-2-flow-runtime/.env.example services/general/03-2-flow-runtime/.env
cp services/general/04-flow-monitor/.env.example services/general/04-flow-monitor/.env
```

### چک‌لیست حداقلی env

**Gateway** (`apps/gateway/.env`):

- `GATEWAY_PORT=4000`
- `SSO_URL=http://localhost:3002`
- `IAM_URL=http://localhost:3003`
- `BASE_ENTITY_URL=http://localhost:4001`
- `FLOW_*_URL` برای flow-admin/runtime/monitor
- `SESSION_SECRET` و `SESSION_REDIS_URL` — **همان مقادیر SSO**

**SSO**:

- `SSO_DATABASE_URL=postgresql://...@127.0.0.1:5432/sso_runtime`
- `SESSION_SECRET`, `SESSION_REDIS_URL` — **همان Gateway**
- `SSO_PASSWORD_LOGIN_ENABLED=true` برای dev

**IAM**:

- `DATABASE_URL=postgresql://...@127.0.0.1:5432/sso_runtime`

**Base Entity**:

- `BASE_ENTITY_DB_NAME=base_entity_runtime`

**Flow (هر سه)**:

- `FLOW_ORCHESTRATOR_DB_NAME=flow_orchestrator`

## ۵. اجرای stack

### همه‌چیز یکجا (پیشنهادی)

```bash
npm run dev:stack
```

این دستور:

1. پکیج‌های مشترک را build می‌کند
2. Gateway + همه سرویس‌ها را بالا می‌آورد
3. منتظر `http://127.0.0.1:4000/health` می‌ماند
4. Shell + همه MFها را start می‌کند

### اجرای تدریجی (دیباگ)

ترمینال ۱ — بک‌اند:

```bash
npm run dev:services
```

ترمینال ۲ — فرانت:

```bash
npm run dev:frontends
```

یا تک‌تک:

```bash
npm run dev:gateway
npm run dev:sso
npm run dev:shell
```

## ۶. تأیید سلامت

| URL | انتظار |
|-----|--------|
| http://localhost:4000/health | `{"status":"ok","service":"gateway"}` |
| http://localhost:5173 | صفحه Shell |
| http://localhost:5176/login/ | صفحه ورود |

## ۷. اولین login

با sandbox: [12-sandbox-fresh-setup.md](12-sandbox-fresh-setup.md) — موبایل `09120000001`، رمز `sandbox-dev`.

روی PostgreSQL 5432: کاربر را از seed/migration SSO یا دستی در DB dev بسازید. برای ورود با رمز، `SSO_PASSWORD_LOGIN_ENABLED=true` در `.env` SSO.

## ۸. Build کل پروژه

```bash
npm run build
```

یا تک‌تک: `npm run build:gateway`, `npm run build -w sso`, …

## ۹. مرحله بعد

- [راه‌اندازی sandbox روی پورت جدا (5433)](12-sandbox-fresh-setup.md) — تست از صفر بدون تداخل با DB اصلی
- [راهنمای توسعه](08-development.md)
- [احراز هویت و IAM](09-authentication-and-iam.md)
- [عیب‌یابی](11-troubleshooting.md)
