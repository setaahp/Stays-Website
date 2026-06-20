# ۱۱. عیب‌یابی

[← پکیج‌ها](10-packages.md) · [فهرست](README.md)

## Gateway

| علامت | علت محتمل | کار |
|--------|-----------|-----|
| `401 Unauthorized` | سشن نیست یا منقضی | دوباره login؛ Redis و `SESSION_SECRET` |
| `403 Forbidden` | نقش کافی نیست | IAM rules / بخش فرانت |
| `502` / `ECONNREFUSED` | سرویس پایین نیست | `npm run dev:services`؛ URL در gateway `.env` |
| `413` body too large | payload بزرگ | limit در gateway `express.json` |

**تست سلامت:** `curl http://localhost:4000/health`

## سشن و Redis

| علامت | کار |
|--------|-----|
| login موفق ولی API بعدی 401 | `SESSION_SECRET` یکسان Gateway+SSO؛ Redis در دسترس |
| سشن بین tab گم می‌شود | کوکی domain/path؛ از همان localhost استفاده کنید |

## PostgreSQL

| علامت | کار |
|--------|-----|
| `database "sso" does not exist` | از `sso_runtime` در URL استفاده کنید |
| `relation does not exist` | اسکیما load نشده — [06-databases.md](06-databases.md) |
| اتصال رد شد | PostgreSQL روشن؟ پورت 5432؟ user/password در `.env` |

## پورت اشغال

```bash
lsof -i :4000
lsof -i :5173
```

پروسهٔ قبلی را ببندید یا پورت را در vite/env عوض کنید (و Shell `frontendUrls` را هم‌خوان کنید).

## `dev:stack` گیر می‌کند

`dev:frontends:after-gateway` تا 120 ثانیه منتظر `http://127.0.0.1:4000/health` است.

- اول `npm run dev:gateway` جدا اجرا کنید و خطای startup را ببینید
- معمولاً DB یا Redis یا پورت

## Build شکست می‌خورد

```bash
npm run build -w @integrated-systems/base-entity-client
npm run build -w gateway
```

خطای TypeScript را در همان workspace رفع کنید.

## MF سفید / asset 404

- URL باید **اسلش انتها** داشته باشد: `http://localhost:3020/workflow/`
- `base` در `vite.config.ts` با مسیر Shell یکی باشد

## CORS

Gateway `cors({ origin: true, credentials: true })` دارد. درخواست باید `credentials: 'include'` باشد.

## لاگ

- Gateway: خروجی ترمینال `dev:gateway`
- سرویس‌ها: ترمینال همان `dev:sso` و …
- مرورگر: Network tab برای `/api/v1/...`

## کمک بیشتر

1. [07-getting-started.md](07-getting-started.md)
2. [12-sandbox-fresh-setup.md](12-sandbox-fresh-setup.md) (محیط Docker)
3. [03-architecture.md](03-architecture.md)
