# ۹. احراز هویت و IAM

[← توسعه](08-development.md) · [فهرست](README.md) · [بعد: پکیج‌ها →](10-packages.md)

## مدل امنیتی کلی

1. کاربر **login** می‌کند (mf-sso → API SSO).
2. SSO سشن را در **Redis** می‌نویسد.
3. مرورگر کوکی سشن را به **Gateway** می‌فرستد.
4. Gateway کاربر را شناسایی و **قوانین IAM** را اعمال می‌کند.
5. درخواست به سرویس مقصد **forward** می‌شود (با هدرهای کاربر).

## سشن (Session)

| موضوع | جزئیات |
|--------|--------|
| Store | Redis (`SESSION_REDIS_URL`) |
| Secret | `SESSION_SECRET` — **یکسان** در Gateway و SSO |
| کوکی | httpOnly، sameSite=lax |
| کد | `apps/gateway/src/config/session.ts` |

اگر `SESSION_SECRET` بین Gateway و SSO فرق کند، login می‌شود ولی API بعدی 401 می‌دهد.

## نقش‌ها (Role Notation)

نقش‌ها رشته‌هایی مثل:

```
apps.<scope>.roles.<role-name>@<organ-path>
```

مثال مفهومی: نقش «مدیر اپ» روی یک شاخه سازمانی.

- `@` مسیر organ را جدا می‌کند
- SSO لیست نقش‌های کاربر را در سشن نگه می‌دارد
- MF می‌تواند **نقش فعال** per-app داشته باشد (`activeRoleByApp` در سشن)

## IAM چه چیزهایی را نگه می‌دارد؟

| مفهوم | کاربرد |
|--------|--------|
| **Rules** | قوانین دسترسی سطح بالا |
| **Path patterns** | الگوی URL API برای match |
| **Gateway APIs** | ثبت endpointهای مجاز |
| **Frontend access sections** | نقش مجاز برای مسیر/کامپوننت UI |
| **IAM apps / role names** | فراداده نقش برای UI |

دیتابیس: جدول‌ها در `sso_runtime`.

## بخش‌های فرانت (Frontend Spec)

هر MF می‌تواند در `app.spec.ts` کامپوننت‌ها را با `componentAccess` علامت بزند.

IAM لیست **بخش‌ها** را نگه می‌دارد: `frontend_slug`, `section_key`, `allowed_roles`.

### ایمپورت JSON

در mf-iam → صفحه «بخش‌های فرانت»:

1. فایل JSON با ساختار `{ "frontends": [ ... ] }` انتخاب کنید
2. `POST /api/v1/iam/frontend-spec/import` فراخوانی می‌شود
3. بخش‌ها در DB IAM ذخیره می‌شوند

JSON را در mf-iam بارگذاری کنید یا مستقیم `POST /api/v1/iam/frontend-spec/import` بزنید.

### نگاشت نقش

پس از ایمپورت، برای هر فرانت (`slug`) وارد صفحهٔ بخش‌ها شوید و نقش‌های مجاز را تنظیم کنید.

## کنترل دسترسی در Gateway

`accessControlMiddleware` قبل از proxy:

- نقش کاربر را با قوانین IAM مقایسه می‌کند
- برخی مسیرها عمومی‌اند (whitelist در `auth.ts`)

کش قوانین ممکن است از DB Gateway یا IAM خوانده شود (`GATEWAY_DATABASE_URL`).

## Impersonation (جانشینی)

برای تست HQ: SSO می‌تواند سشن را موقتاً به کاربر دیگر switch کند. Gateway TTL را چک می‌کند (`impersonationExpiryMiddleware`).

**فقط محیط dev/test** — در production با سیاست سخت‌گیرانه.

## Base Entity و نقش

SSO/IAM برای تخصیص پروفایل سازمانی به person از Base Entity استفاده می‌کنند (HTTP API، نه SQL مستقیم بین DBها).

## mf-iam صفحات مهم

| مسیر MF | کار |
|---------|-----|
| `/roles` | نقش‌ها |
| `/rules` | قوانین |
| `/gateway-apis` | APIهای ثبت‌شده |
| `/frontend-spec` | ایمپورت و لیست فرانت |
| `/frontend-spec/:slug` | نقش هر بخش |
| `/users` | کاربران |

## نکات امنیتی (dev)

- `SESSION_SECRET` و رمز DB فقط در `.env` لوکال
- Redis و PostgreSQL را در dev به اینترنت عمومی expose نکنید
