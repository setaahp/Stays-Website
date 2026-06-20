# ۲. ساختار پوشه‌های پروژه

[← معرفی](01-introduction.md) · [فهرست](README.md) · [بعد: معماری →](03-architecture.md)

## نمای کلی

```
integrated-systems/
├── apps/                    # اپلیکیشن‌های «لبه» (Gateway + Shell)
├── services/general/        # میکروسرویس‌های پلتفرم
├── frontends/general/       # میکروفرانت‌های پلتفرم
├── packages/                # کتابخانه‌های مشترک npm
├── databases/               # اسکیمای PostgreSQL
├── docs/                    # همین مستندات
├── scripts/                 # اسکریپت‌های کمکی audit
├── package.json             # workspaces و اسکریپت‌های روت
└── README.md
```

## `apps/` — لبهٔ سیستم

| پوشه | نام workspace | توضیح |
|------|---------------|--------|
| `apps/gateway` | `gateway` | API Gateway — پورت **4000** |
| `apps/shell` | `shell` | فرانت پنجره — پورت **5173** |

این دو نقطهٔ ورود اصلی کاربر و API هستند.

## `services/general/` — بک‌اند

| پوشه | workspace | پورت پیش‌فرض | دیتابیس |
|------|-----------|--------------|---------|
| `00-sso` | `sso` | 3002 | `sso_runtime` |
| `00-iam` | `iam` | 3003 | `sso_runtime` (همان SSO) |
| `02-base-entity` | `base-entity` | 4001 | `base_entity_runtime` |
| `03-1-flow-admin` | `flow-admin` | 4022 | `flow_orchestrator` |
| `03-2-flow-runtime` | `flow-runtime` | 4021 | `flow_orchestrator` |
| `04-flow-monitor` | `flow-monitor` | 4023 | `flow_orchestrator` |

**شماره‌گذاری پوشه‌ها** (`00-`, `02-`, `03-1-`) فقط برای مرتب‌سازی در فایل‌سیستم است؛ در npm نام کوتاه (`sso`, `iam`, …) استفاده می‌شود.

هر سرویس معمولاً:

```
00-sso/
├── src/           # کد TypeScript
├── migrations/    # migrationهای Sequelize (در صورت وجود)
├── config/        # پیکربندی DB
├── package.json
├── tsconfig.json
└── .env.example   # نمونه env — کپی به .env (در git نیست)
```

## `frontends/general/` — میکروفرانت

| پوشه | workspace | پورت dev | base URL |
|------|-----------|----------|----------|
| `00-mf-sso` | `mf-sso` | 5176 | `/login/` |
| `00-mf-iam` | `mf-iam` | 5177 | `/iam/` |
| `02-mf-base-entity` | `mf-base-entity` | 5182 | `/base-entity/` |
| `03-mf-workflow-studio` | `mf-workflow-studio` | 3020 | `/workflow/` |
| `04-mf-flow-monitor` | `mf-flow-monitor` | 3023 | `/flow-monitor/` |

هر MF یک اپ Vite + React است. در dev معمولاً `/api` به Gateway (4000) پروکسی می‌شود.

## `packages/` — کتابخانه مشترک

| پوشه | نام npm |
|------|---------|
| `http-redis-cache` | `@integrated-systems/http-redis-cache` |
| `base-entity-client` | `@integrated-systems/base-entity-client` |
| `form-scoring-core` | `@integrated-systems/form-scoring-core` |
| `file-server-client` | `@integrated-systems/file-server-client` |
| `shared-ui` | `@integrated-systems/shared-ui` |
| `shared-ui-ii` | `@medu/shared-ui` |

جزئیات در [10-packages.md](10-packages.md).

## `databases/`

فقط فایل SQL اسکیما — **نه** migration زنده سرویس‌ها. برای راه‌اندازی اولیه لوکال. توضیح کامل: [06-databases.md](06-databases.md).

## `scripts/`

| فایل | کاربرد |
|------|--------|
| `audit-flow-orchestration.mjs` | بررسی یکپارچگی فایل‌های flow |
| `audit-flow-monitor.mjs` | بررسی migration مانیتور |

## فایل‌های روت مهم

| فایل | نقش |
|------|-----|
| `package.json` | لیست workspaces و `dev:stack`, `dev:services`, … |
| `package-lock.json` | قفل وابستگی npm |
| `.env.example` | نمونه متغیرهای سراسری (اختیاری) |
| `.gitignore` | `.env`, `node_modules`, `dist` |
| `raya-cli.json` | متادیتای deploy داخلی (اختیاری) |

## workspace در `package.json`

لیست کامل workspaceها در روت `package.json` تحت کلید `"workspaces"` است. فقط پکیج‌های لیست‌شده در `npm run dev -w <name>` قابل اجرا هستند.
