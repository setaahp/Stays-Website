# ۳. معماری و جریان درخواست

[← ساختار](02-project-structure.md) · [فهرست](README.md) · [بعد: سرویس‌ها →](04-services.md)

## دیاگرام سطح بالا

```mermaid
flowchart TB
  subgraph browser [مرورگر]
    Shell[Shell :5173]
    MF_SSO[mf-sso :5176]
    MF_IAM[mf-iam :5177]
    MF_BE[mf-base-entity :5182]
    MF_WF[mf-workflow-studio :3020]
    MF_FM[mf-flow-monitor :3023]
  end

  GW[Gateway :4000]
  SSO[SSO :3002]
  IAM[IAM :3003]
  BE[Base Entity :4001]
  FA[Flow Admin :4022]
  FR[Flow Runtime :4021]
  FM[Flow Monitor :4023]

  Redis[(Redis سشن)]
  DB_SSO[(sso_runtime)]
  DB_BE[(base_entity_runtime)]
  DB_FLOW[(flow_orchestrator)]

  Shell -->|redirect| MF_SSO
  Shell -->|redirect| MF_IAM
  Shell -->|redirect| MF_BE
  Shell -->|redirect| MF_WF
  Shell -->|redirect| MF_FM

  MF_SSO & MF_IAM & MF_BE & MF_WF & MF_FM -->|/api/v1/* + cookie| GW
  Shell -->|proxy /api| GW

  GW --> SSO
  GW --> IAM
  GW --> BE
  GW --> FA
  GW --> FR
  GW --> FM

  GW --- Redis
  SSO --- Redis
  SSO --> DB_SSO
  IAM --> DB_SSO
  BE --> DB_BE
  FA & FR & FM --> DB_FLOW
```

## چرا Gateway؟

1. **یک origin برای API** — MFها روی پورت‌های مختلف‌اند ولی همه `localhost:4000/api/v1/...` را صدا می‌زنند (مستقیم یا via vite proxy).
2. **سشن یکپارچه** — کوکی سشن روی Gateway و SSO یکسان است (Redis + `SESSION_SECRET`).
3. **کنترل دسترسی متمرکز** — قبل از رسیدن به سرویس، IAM/Gateway نقش را بررسی می‌کند.

## جریور ورود کاربر

1. کاربر `http://localhost:5173` (Shell) را باز می‌کند.
2. روی «ورود» کلیک → redirect به `http://localhost:5176/login/`.
3. mf-sso فرم login را نشان می‌دهد؛ درخواست به `POST /api/v1/sso/...` می‌رود (پروکسی به Gateway).
4. SSO اعتبار را بررسی و **سشن** را در Redis می‌نویسد؛ کوکی `_lsr` (نام در `SESSION_COOKIE_NAME`) ست می‌شود.
5. کاربر به Shell یا MF دیگر برمی‌گردد؛ Gateway کوکی را می‌خواند و `req.session.user` را پر می‌کند.

## جریان یک API محافظت‌شده

```
مرورگر  →  GET /api/v1/iam/rules  (+ Cookie)
         →  Gateway
              → authMiddleware (سشن؟)
              → accessControlMiddleware (نقش / قانون IAM؟)
              → proxy به IAM:3003
         ←  پاسخ JSON
```

مسیرهای **عمومی** (login، health، …) در whitelist `authMiddleware` از چک سشن معاف‌اند.

## پیشوندهای API فعال

تعریف در `apps/gateway/src/config/services.ts`:

| پیشوند | سرویس مقصد |
|--------|------------|
| `/api/v1/sso` | SSO |
| `/api/v1/iam` | IAM |
| `/api/v1/base-entity` | Base Entity |
| `/api/v1/flow-admin` | Flow Admin |
| `/api/v1/flow-runtime` | Flow Runtime |
| `/api/v1/flow-monitor` | Flow Monitor |

## ارتباط سرویس به سرویس

- **SSO → Base Entity**: lookup نقش/سازمان (HTTP + `BASE_ENTITY_INTERNAL_SECRET`)
- **Flow Runtime → Base Entity**: دادهٔ فرم و موجودیت
- **Gateway → همه**: پروکسی کاربر با هدرهای `X-User-Id`, نقش فعال، workspace فلو

سرویس‌ها **مستقیم به DB یکدیگر** وصل نمی‌شوند (جز SSO/IAM که هر دو `sso_runtime` دارند).

## Workspace فلو

استودیو گردش‌کار یک **workspace** (UUID) انتخاب می‌کند. مقدار در سشن Gateway (`flowWorkspaceId`) ذخیره می‌شود تا درخواست‌های `flow-runtime` بدون هدر `X-Workspace-Id` هم scoped باشند.

## تفاوت dev و production

| موضوع | Development | Production (معمول) |
|--------|-------------|---------------------|
| Shell / MF | پورت‌های جدا (5173, 5177, …) | nginx با path (`/iam/`, `/workflow/`) |
| API | `localhost:4000` | همان دامنه با `/api/v1` |
| کوکی secure | معمولاً false | true روی HTTPS |
| base MF workflow | `/workflow/` | مثلاً `/_workflow/` |

## فایل‌های کلیدی Gateway

| مسیر | نقش |
|------|-----|
| `src/index.ts` | bootstrap، middleware chain |
| `src/config/services.ts` | URL سرویس‌ها |
| `src/config/session.ts` | Redis session |
| `src/middleware/auth.ts` | احراز هویت |
| `src/middleware/accessControl.ts` | قوانین دسترسی |
| `src/routes/proxy.ts` | forward به upstream |

## فایل‌های کلیدی Shell

| مسیر | نقش |
|------|-----|
| `src/App.tsx` | routing، redirect به MF |
| `src/routes.tsx` | لیست منو |
| `src/frontendUrls.ts` | URL کامل MF در dev |
| `vite.config.ts` | پورت 5173، proxy `/api` |
