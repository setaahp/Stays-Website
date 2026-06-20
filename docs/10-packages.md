# ۱۰. پکیج‌های مشترک (packages)

[← IAM](09-authentication-and-iam.md) · [فهرست](README.md) · [بعد: عیب‌یابی →](11-troubleshooting.md)

## چرا packages؟

کد تکراری UI و کلاینت HTTP بین سرویس‌ها/MFها در `packages/` متمرکز شده تا:

- یک نسخه از کامپوننت نگه داریم
- با `npm run build -w @integrated-systems/...` قابل build باشد

## لیست پکیج‌های فعال

| پوشه | نام npm | مصرف‌کننده اصلی |
|------|---------|------------------|
| `http-redis-cache` | `@integrated-systems/http-redis-cache` | Gateway |
| `base-entity-client` | `@integrated-systems/base-entity-client` | SSO، Flow، Gateway helpers |
| `form-scoring-core` | `@integrated-systems/form-scoring-core` | Flow Runtime، Workflow Studio |
| `file-server-client` | `@integrated-systems/file-server-client` | shared-ui |
| `shared-ui` | `@integrated-systems/shared-ui` | mf-sso, mf-iam, mf-base-entity |
| `shared-ui-ii` | `@medu/shared-ui` | mf-workflow-studio |

## `@integrated-systems/shared-ui`

کامپوننت‌های React مشترک: `Button`, `DataGrid`, `Modal`, `AuthGuard`, `PageTabsRoutes`, `ThemeProvider`, …

**وابستگی peer:** MUI 6، Emotion، React 18.

در dev MFها اغلب alias مستقیم به `packages/shared-ui/src` دارند (بدون build قبلی shared-ui).

**Build:**

```bash
npm run build -w @integrated-systems/shared-ui
```

## `@medu/shared-ui` (shared-ui-ii)

نسخهٔ UI مخصوص **استودیو workflow** — API جدا (`DataTable`, theme، …).

Workflow studio در `package.json`:

```json
"@medu/shared-ui": "file:../../../packages/shared-ui-ii"
```

## `@integrated-systems/base-entity-client`

کلاینت HTTP برای lookupهای داخلی Base Entity:

- `findCellphonesForPersonIds`
- `resolveSchoolOrgPathsForManagers`
- `filterRolesByStudentProfileScope`
- …

**قبل از dev:services** باید build شود:

```bash
npm run build -w @integrated-systems/base-entity-client
```

(`dev:services` این را خودکار اجرا می‌کند.)

## `@integrated-systems/http-redis-cache`

ابزار cache پاسخ HTTP با Redis — در Gateway.

## `@integrated-systems/form-scoring-core`

منطق امتیازدهی فرم — Flow Runtime و Studio.

```bash
npm run build -w @integrated-systems/form-scoring-core
```

## `@integrated-systems/file-server-client`

آپلود/دانلود فایل — وابستگی shared-ui.

## افزودن پکیج جدید

1. پوشه در `packages/my-lib/` + `package.json` با `"name": "@integrated-systems/my-lib"`
2. اضافه به `workspaces` در روت
3. `"@integrated-systems/my-lib": "file:../../packages/my-lib"` در consumer
4. `npm install`

## وابستگی file:

در monorepo از `"file:../../../packages/..."` استفاده می‌شود تا npm لینک محلی بسازد.
