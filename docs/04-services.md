# ۴. سرویس‌های بک‌اند

[← معماری](03-architecture.md) · [فهرست](README.md) · [بعد: فرانت‌ها →](05-frontends.md)

## خلاصه

| سرویس | پورت | API prefix | دیتابیس |
|--------|------|------------|---------|
| SSO | 3002 | `/api/v1/sso` | sso_runtime |
| IAM | 3003 | `/api/v1/iam` | sso_runtime |
| Base Entity | 4001 | `/api/v1/base-entity` | base_entity_runtime |
| Flow Admin | 4022 | `/api/v1/flow-admin` | flow_orchestrator |
| Flow Runtime | 4021 | `/api/v1/flow-runtime` | flow_orchestrator |
| Flow Monitor | 4023 | `/api/v1/flow-monitor` | flow_orchestrator |

اجرای جدا: `npm run dev:sso`, `npm run dev:iam`, …

---

## SSO (`services/general/00-sso`)

**مسئولیت:** احراز هویت، مدیریت سشن، ورود خارجی (در صورت پیکربندی)، impersonation (جانشینی برای تست).

**دیتابیس:** `SSO_DATABASE_URL` → معمولاً `sso_runtime`.

**Redis:** `SESSION_REDIS_URL` — **باید byte-to-byte با Gateway یکی باشد** (`SESSION_SECRET` هم).

**env نمونه:** `services/general/00-sso/.env.example`

**دستورات مفید:**

```bash
npm run dev -w sso
npm run build -w sso
npm run migrate -w sso    # فقط اگر migration جدید دارید
```

**ارتباط با Base Entity:** برای فیلتر نقش بر اساس UPRO/سازمان، به `BASE_ENTITY_URL` HTTP می‌زند (نه query مستقیم به DB base entity از SSO).

---

## IAM (`services/general/00-iam`)

**مسئولیت:**

- نقش‌ها و قوانین (rules)
- ثبت APIهای Gateway و الگوهای مسیر (path patterns)
- **بخش‌های فرانت** (`FrontendAccessSection`) — نقش مجاز برای هر مسیر/کامپوننت UI
- اپ‌های IAM، نام نقش، مسیر سازمانی

**دیتابیس:** همان `sso_runtime` (جدول‌های IAM در کنار SSO).

**ایمپورت بخش فرانت:** `POST /api/v1/iam/frontend-spec/import` با بدنه JSON شامل آرایهٔ `frontends`. در mf-iam از فایل JSON بارگذاری می‌شود.

**MF:** `frontends/general/00-mf-iam` — مسیر `/iam/`.

---

## Base Entity (`services/general/02-base-entity`)

**مسئولیت:** موجودیت‌های پایه سازمانی:

- اشخاص (persons)
- درخت organ (استان، منطقه، مدرسه، …)
- پروفایل نقش کاربر روی سازمان
- API داخلی (`/api/v1/base-entity/internal/...`) برای سایر سرویس‌ها با `X-Internal-Secret`

**دیتابیس:** `BASE_ENTITY_DB_NAME` → `base_entity_runtime`.

**MF:** `02-mf-base-entity` — پورت 5182، مسیر `/base-entity/`.

**کلاینت npm:** `@integrated-systems/base-entity-client` برای فراخوانی lookup از سرویس‌های دیگر.

---

## Flow Admin (`services/general/03-1-flow-admin`)

**مسئولیت:** **استودیو گردش‌کار** — ویرایش graph فلو، فرم‌ها، دامنه‌ها، workspace، انتشار spec به runtime.

**دیتابیس:** `flow_orchestrator`.

**MF:** همان `03-mf-workflow-studio` (UI استودیو روی `/workflow/`).

**پورت:** 4022.

---

## Flow Runtime (`services/general/03-2-flow-runtime`)

**مسئولیت:** **اجرای** instance فلو — start، submit فرم، transition، scoring (با `form-scoring-core`).

**دیتابیس:** `flow_orchestrator` (جدول instanceها و اجرا).

**پورت:** 4021.

**وابستگی:** اغلب به Base Entity برای دادهٔ فرم و به Redis (اختیاری) برای cache.

---

## Flow Monitor (`services/general/04-flow-monitor`)

**مسئولیت:** داشبورد پایش jobها و instanceهای در حال اجرا.

**دیتابیس:** `flow_orchestrator`.

**MF:** `04-mf-flow-monitor` — `/flow-monitor/`.

**پورت سرویس:** 4023.

---

## Gateway (`apps/gateway`)

Technically under `apps/` not `services/` — اما در stack «بک‌اند» کنار سرویس‌ها اجرا می‌شود.

- پورت **4000**
- `GET /health` — بدون auth
- env: `apps/gateway/.env.example` — URL هر سرویس + `GATEWAY_DATABASE_URL` (برای cache قوانین دسترسی)

---

## چرخهٔ توسعهٔ یک سرویس

1. `npm run dev -w <workspace-name>`
2. تغییر در `src/`
3. `npm run build -w <workspace-name>` قبل از commit
4. در صورت تغییر schema: migration در همان سرویس + به‌روزرسانی dump در `databases/` (اختیاری برای تیم)
