# ۸. راهنمای توسعه

[← راه‌اندازی](07-getting-started.md) · [فهرست](README.md) · [بعد: IAM →](09-authentication-and-iam.md)

## اسکریپت‌های npm در روت

| اسکریپت | کار |
|---------|-----|
| `npm run dev:stack` | سرویس‌ها + فرانت‌ها (کامل) |
| `npm run dev:services` | Gateway + SSO + IAM + BE + Flow* |
| `npm run dev:frontends` | Shell + همه MF |
| `npm run dev:gateway` | فقط Gateway |
| `npm run dev:shell` | فقط Shell (5173) |
| `npm run dev:sso` / `dev:iam` / … | یک سرویس |
| `npm run dev:mf-iam` / … | یک MF |
| `npm run build` | build همه workspaceها |
| `npm run audit:flow-orchestration` | audit فلو |

## نام workspace

```bash
npm run dev -w <name>
npm run build -w <name>
```

نام‌ها: `gateway`, `shell`, `sso`, `iam`, `base-entity`, `flow-admin`, `flow-runtime`, `flow-monitor`, `mf-sso`, `mf-iam`, `mf-base-entity`, `mf-workflow-studio`, `mf-flow-monitor`.

## ساختار کد TypeScript

- سرویس‌ها: `src/index.ts` نقطه ورود، `tsc` → `dist/`
- MFها: Vite + `tsc` در build
- Gateway/Shell: مشابه سرویس‌ها

**Hot reload:** `tsx watch` در dev سرویس‌ها؛ Vite HMR در MFها.

## افزودن محصول جدید

فرض: محصول «my-product» با سرویس و MF.

### ۱. سرویس

```
services/<domain>/my-product/
├── package.json    # name: my-product-service
├── src/index.ts
└── .env.example
```

### ۲. میکروفرانت

```
frontends/<domain>/mf-my-product/
├── vite.config.ts  # port منحصربه‌فرد، base: '/my-product/'
└── src/
```

### ۳. ثبت workspace

در `package.json` روت:

```json
"workspaces": [
  ...
  "services/<domain>/my-product",
  "frontends/<domain>/mf-my-product"
],
"scripts": {
  "dev:my-product": "npm run dev -w my-product-service",
  "dev:mf-my-product": "npm run dev -w mf-my-product"
}
```

### ۴. Gateway

در `apps/gateway/src/config/services.ts`:

- اضافه به `apiPathPrefixes`
- تابع `getMyProductUrl()` از env
- شاخه در `getTargetForPath`

در `apps/gateway/.env.example`: `MY_PRODUCT_URL=http://localhost:4xxx`

### ۵. Shell

- `apps/shell/src/routes.tsx` — آیتم منو
- `apps/shell/src/frontendUrls.ts` — URL dev MF

### ۶. IAM

- ثبت API در IAM (gateway-apis)
- قوانین path pattern
- بخش‌های فرانت (JSON import در mf-iam)

### ۷. دیتابیس

- migration در سرویس محصول
- در صورت نیاز dump جدید در `databases/` یا DB جدا

## commit

- `.env` و secretها commit نشوند
- قبل از PR: `npm run build` برای workspaceهای تغییرکرده

## lockfile

```bash
npm install --package-lock-only --ignore-scripts
```

بعد از اضافه/حذف workspace.

## تست

فعلاً اعتبارسنجی اصلی از طریق build (tsc/vite) است:

```bash
npm run build -w gateway
npm run build -w iam
```

## IDE

پروژه VS Code/Cursor بدون `.vscode` commit‌شده — تنظیمات شخصی خودتان را اضافه کنید.

TypeScript paths: هر workspace `tsconfig.json` خودش را دارد؛ برای shared-ui گاهی alias در `vite.config.ts` به `packages/shared-ui/src` است.
