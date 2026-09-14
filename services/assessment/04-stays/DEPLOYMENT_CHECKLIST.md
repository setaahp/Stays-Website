# Stays API — Production deployment checklist

Use this before a public / soft launch. Paths relative to `services/assessment/04-stays`.

## Required env changes for production

| Variable | Dev / sandbox | Production |
|----------|---------------|------------|
| `NODE_ENV` | unset or `development` | **`production`** |
| `PAYMENT_MODE` | `demo` (fake pay + demo HTTP) | **unset** or real provider mode — **never leave `demo`** |
| `ZARINPAL_SANDBOX` | usually `true` / unset | **`false`** (boot refuses otherwise) |
| `STAYS_JWT_SECRET` | long unique secret | long unique secret (**not** placeholders) |
| `STAYS_UPLOAD_SECRET` | long unique secret | long unique secret (**not** placeholders) |
| `STAYS_TRUST_PROXY` | unset (direct local) | **`1`** (or hop count) behind nginx/Caddy/LB |
| `STAYS_ALLOWED_ORIGINS` | leave empty (localhost :3024 / :5173 auto) | **fill with the real production domain(s)** before deploy (comma-separated; no `*`) |
| `STAYS_CORS_ORIGINS` | legacy alias of above | same as `STAYS_ALLOWED_ORIGINS` if still used |
| `STAYS_PUBLIC_APP_URL` | `http://localhost:3024/stays` | public HTTPS app URL |
| `STAYS_DATABASE_URL` | sandbox Postgres | production Postgres URL |
| `REQUIRE_EMAIL_VERIFIED_FOR_BOOKING` | `false` for local demo | **`true` or unset** — boot **fatals** if `false` |
| `ZARINPAL_MERCHANT_ID` / Stripe keys | optional in demo | required for real payments |

**CORS:** set `STAYS_ALLOWED_ORIGINS` to the real production UI origin(s) before deploy. Unknown `Origin` headers are rejected (no `Access-Control-Allow-Origin`). Localhost defaults are **not** added when `NODE_ENV=production`.

## Demo / sandbox surfaces (must stay off in production)

These only run when `PAYMENT_MODE=demo` **and** `NODE_ENV !== production`:

- `POST /api/v1/stays/auth/verify` — fake email/phone/identity verify (**also hard-404 in production even if `PAYMENT_MODE=demo`**)
- `/api/v1/stays/demo/*` — demo guide routes (not mounted in production)
- `/api/v1/stays/dev/*` — force-complete booking helpers
- `recordDemoPayment` / demo checkout charge-now fallback
- Demo user/listing seed on boot (`seedDemoData`)
- `npm run db:reset` / local admin seed scripts

If `NODE_ENV=production` and `PAYMENT_MODE` is still `demo`, the process **refuses to start** (throw from `warnIfPaymentModeDemoInProduction`). Unset `PAYMENT_MODE` or set a real provider.

## Quick verify after deploy

```bash
# Health
curl -sS https://YOUR_API/health

# Must be 404 in production (with or without auth)
curl -sS -o /dev/null -w "%{http_code}\n" -X POST https://YOUR_API/api/v1/stays/auth/verify

# CORS: evil origin must NOT get Access-Control-Allow-Origin
curl -sSI -H "Origin: http://evil.example.com" https://YOUR_API/health | grep -i access-control-allow-origin || echo "OK: no ACAO for evil origin"
```

Expect `404` for `/auth/verify`, `/demo/*`, and `/dev/*`.

## Related docs

- [`.env.example`](./.env.example) — local / sandbox
- [`.env.production.example`](./.env.production.example) — production template
- [`docs/13-stays-assessment.md`](../../../docs/13-stays-assessment.md)
