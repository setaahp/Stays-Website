# ۵. فرانت‌اند و Shell

[← سرویس‌ها](04-services.md) · [فهرست](README.md) · [بعد: دیتابیس →](06-databases.md)

## فلسفه UI در این پلتفرم

- **یک Shell** نقطهٔ ورود کاربر است.
- هر قابلیت بزرگ یک **میکروفرانت جدا** است (repo جدا در monorepo، سرور dev جدا).
- MF فقط از طریق **Gateway** با API صحبت می‌کند (`credentials: 'include'` برای کوکی).

## جدول پورت‌ها و URL (Development)

| نقش | پورت | URL نمونه | workspace npm |
|-----|------|-----------|---------------|
| **Shell** | **5173** | http://localhost:5173 | `shell` |
| mf-sso (ورود) | 5176 | http://localhost:5176/login/ | `mf-sso` |
| mf-iam | 5177 | http://localhost:5177/iam/ | `mf-iam` |
| mf-base-entity | 5182 | http://localhost:5182/base-entity/ | `mf-base-entity` |
| mf-workflow-studio | 3020 | http://localhost:3020/workflow/ | `mf-workflow-studio` |
| mf-flow-monitor | 3023 | http://localhost:3023/flow-monitor/ | `mf-flow-monitor` |
| Gateway (API) | 4000 | http://localhost:4000/api/v1/... | `gateway` |

## Shell چگونه کار می‌کند؟

فایل `apps/shell/src/routes.tsx` منوی اصلی را تعریف می‌کند.

فایل `apps/shell/src/frontendUrls.ts` برای مسیرهایی که MF جدا دارند، URL کامل dev را برمی‌گرداند.

در `App.tsx`:

- مسیر `/` → داشبورد کارت‌ها (`FrontendThumbs`)
- مسیرهایی مثل `/iam`, `/login` → **redirect** به URL پورت MF (نه iframe)
- مسیر `/workflow/instances` → redirect به flow-monitor

**پروکسی API در Shell:** `vite.config.ts` درخواست `/api` را به `http://localhost:4000` می‌فرستد.

## هر میکروفرانت

ساختار معمول:

```
00-mf-iam/
├── src/
│   ├── App.tsx          # routing داخلی MF
│   ├── pages/           # صفحات
│   ├── api/client.ts    # fetch به /api/v1/iam
│   └── app.spec.ts      # تعریف منو/دسترسی کامپوننت
├── vite.config.ts       # port + base + proxy /api
├── package.json
└── .env.example
```

**`base` در Vite:** باید با مسیر Shell هم‌خوان باشد (`/iam/`, `/login/`, …) تا assetها درست لود شوند.

**پروکسی dev:** تقریباً همه MFها:

```ts
proxy: { '/api': { target: 'http://localhost:4000', changeOrigin: true } }
```

## کتابخانه UI

| MF | پکیج UI |
|----|---------|
| mf-sso, mf-iam, mf-base-entity | `@integrated-systems/shared-ui` |
| mf-workflow-studio | `@medu/shared-ui` (`shared-ui-ii`) |

## مسیرهای فعال در Shell (منو)

| مسیر Shell | مقصد |
|------------|------|
| `/` | داشبورد |
| `/login` | mf-sso |
| `/iam` | mf-iam |
| `/base-entity` | mf-base-entity |
| `/workflow` | mf-workflow-studio |
| `/flow-monitor` | mf-flow-monitor |
| `/workflow/instances`, `/workflow/jobs` | زیرمسیر flow-monitor |

## متغیرهای env فرانت (اختیاری)

در Shell یا MF می‌توان override کرد:

- `VITE_IAM_URL`
- `VITE_SSO_LOGIN_URL`
- `VITE_BASE_ENTITY_URL`
- `VITE_WORKFLOW_URL`
- `VITE_FLOW_MONITOR_URL`

پیش‌فرض‌ها در `frontendUrls.ts` هستند.

## اجرای فقط فرانت‌ها

```bash
npm run dev:shell
npm run dev:mf-iam
# یا
npm run dev:frontends
```

**توجه:** بدون Gateway و SSO، APIها 401 می‌دهند.

## Module Federation

برخی MFها (مثل workflow-studio) پلاگین federation دارند؛ در dev فعلی غالباً **redirect کامل** به origin MF استفاده می‌شود. برای embed در production از nginx path استفاده می‌شود.
