# ۱۲. راه‌اندازی sandbox (پورت جدا)

[← عیب‌یابی](11-troubleshooting.md) · [فهرست](README.md)

PostgreSQL و Redis روی پورت‌های جدا (پیش‌فرض PG **5433**، Redis **6380**) برای اجرای stack بدون تداخل با PostgreSQL لوکال روی 5432.

## پیش‌نیاز

- Docker
- Node 18+ و `npm install` در روت
- `psql` در PATH (اختیاری — اگر نباشد اسکریپت‌ها از `docker exec` استفاده می‌کنند)
- پورت‌های `5433` و `6380` آزاد

## راه سریع

```bash
npm run sandbox:setup
npm run dev:stack
```

`sandbox:setup`:

1. `docker compose -f docker-compose.sandbox.yml up -d`
2. ایجاد DBها و بارگذاری `databases/*-schema.sql`
3. seed (فلو کارورزی، IAM، سازمان/شخص دمو، کاربر SSO)
4. نوشتن `.env` سرویس‌ها برای پورت sandbox

## اسکریپت‌های npm

| دستور | کار |
|--------|-----|
| `npm run sandbox:up` | Docker PG + Redis |
| `npm run sandbox:init-db` | DB + اسکیما |
| `npm run sandbox:seed` | seed SQL + SSO |
| `npm run sandbox:env` | `.env` سرویس‌ها |
| `npm run sandbox:setup` | همهٔ مراحل |
| `npm run sandbox:reset` | حذف volume + setup از نو |
| `npm run sandbox:down` | توقف containerها |

## تنظیم پورت

`scripts/sandbox/config.local.env`:

```env
SANDBOX_PG_PORT=5434
SANDBOX_REDIS_PORT=6381
SANDBOX_DEMO_PASSWORD=my-test-pass
```

## ورود پس از seed

| فیلد | مقدار |
|------|--------|
| موبایل | `09120000001` |
| رمز | `sandbox-dev` (یا `SANDBOX_DEMO_PASSWORD`) |

یک کاربر چندنقشی؛ نقش‌ها از سوییچر در اپ عوض می‌شوند (مدیر هنرستان، هنرجو، ستاد، منطقه، workflow-admin، …).

ورود: http://localhost:5176/login/ (`SSO_PASSWORD_LOGIN_ENABLED=true`)

### فرم مجوز دوره کارآموزی

1. نقش **مدیر هنرستان** (`roles.admin@IR2O2OsbxPrOsbxRgOsbxSch`)
2. `/internship/#/timing-permission-create`
3. کد مدرسه seed: `12502310` — با `INTERNSHIP_SIDA_CAPACITY_MODE=mock` رشته‌های پایه ۱۱/۱۲ از CSV سرویس کارورزی بارگذاری می‌شود

## مسیر سازمانی دمو

```
IR2O2                         → ستاد
IR2O2OsbxPr                   → استان دمو
IR2O2OsbxPrOsbxRg             → منطقه دمو
IR2O2OsbxPrOsbxRgOsbxSch      → هنرستان (local_id=12502310, stagetype_id=12)
```

## محتوای seed

| دیتابیس | محتوا |
|---------|--------|
| `flow_orchestrator` | workspace، فلو کارورزی، فلوهای Stays (`03`…`21`)، فرم‌ها و قوانین |
| `sso_runtime` | اپ‌ها، نقش‌ها، بخش‌های mf-iam/internship، api_access_rules، gateway_apis |
| `base_entity_runtime` | سازمان/شخص دمو، UPRO |
| `internship` | اسکیما؛ CSV رشته‌ها در اولین اجرای سرویس |
| `stays_assessment` | اسکیمای Stays از `services/assessment/04-stays/database/schema.sql` |

## بازگشت به PostgreSQL 5432

1. `.env.backup-*` هر سرویس را به `.env` برگردانید
2. `npm run sandbox:down`

## عیب‌یابی

| مشکل | راه‌حل |
|------|--------|
| `connection refused :5433` | `npm run sandbox:up` |
| `relation does not exist` | `npm run sandbox:init-db` |
| 503 / Forbidden | `npm run sandbox:env` — `BASE_ENTITY_INTERNAL_SECRET` یکسان در gateway، SSO، BE، internship |
| login ناموفق | `npm run sandbox:seed` |
| تداخل پورت | `config.local.env` |

## فایل‌ها

```
docker-compose.sandbox.yml
scripts/sandbox/
databases/sandbox-fresh/
```

## مراجع

- [راه‌اندازی عمومی](07-getting-started.md)
- [توسعه](08-development.md)
