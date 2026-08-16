# Stays Assessment — Backend

Standalone Airbnb-like rental API. Does **not** use platform Gateway/SSO/IAM.

**Full guide:** [docs/13-stays-assessment.md](../../../docs/13-stays-assessment.md)

## Prerequisites

- Node 18+
- PostgreSQL (sandbox on port `5433` or local Postgres)

## Setup

```powershell
cd services/assessment/04-stays
copy .env.example .env
npm install
```

From repo root, ensure sandbox Postgres is up (`npm run sandbox:up`) or set `STAYS_DATABASE_URL` in `.env`.

## Run

```powershell
npm run dev
```

| URL | Purpose |
|-----|---------|
| http://localhost:4013/health | Health check |
| http://localhost:4013/api/v1/stays | API base |

On first start: creates DB `stays_assessment`, applies schema, seeds demo users when applicable.

### API + UI together

```powershell
npm run dev:stack
```

Starts API (`:4013`) and MF (`:3024`).

## Database scripts

| Script | Description |
|--------|-------------|
| `npm run db:reset` | Truncate + full demo seed |
| `npm run db:reset-test` | Clean state for final tests (2 users, 3 listings) |
| `npm run db:seed-fresh` | Clear listings + seed 50× home/experience/service |
| `npm run db:seed-bulk` | Top up to 50 per offering type |

From monorepo root: `npm run db:seed-fresh`

## Demo accounts

Password for all: **`stays-demo`**

| Email | Username | Role |
|-------|----------|------|
| `guest@stays.demo` | `demo_guest` | Guest |
| `host@stays.demo` | `demo_host` | Host |

## Core API

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/v1/stays/auth/register` | Sign up |
| POST | `/api/v1/stays/auth/login` | Log in |
| GET | `/api/v1/stays/listings` | Search |
| GET | `/api/v1/stays/listings/:id` | Listing + reviews |
| GET | `/api/v1/stays/listings/:id/availability` | Calendar |
| POST | `/api/v1/stays/bookings` | Book |
| POST | `/api/v1/stays/bookings/:id/cancel/preview` | Cancel preview |
| POST | `/api/v1/stays/bookings/:id/cancel` | Cancel booking |
| GET | `/api/v1/stays/bookings/mine?as=guest\|host` | Trips / host reservations |

See also: [BECOME_HOST.md](./BECOME_HOST.md) · [FLOWS.md](./FLOWS.md) · [FORMS.md](./FORMS.md) · [RULES.md](./RULES.md)
