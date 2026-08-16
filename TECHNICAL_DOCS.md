# Stays (Sabat) — Technical Documentation

> Generated from the current codebase (verified against source). Where a claim could not be confirmed in code, it is marked **UNCERTAIN**.
>
> Primary packages: `services/assessment/04-stays` (API) · `frontends/assessment/04-mf-stays` (UI)

---

## 1. Architecture overview

### 1.1 What this is

An Airbnb-like **assessment / sandbox** product for homes, experiences, and on-site services. Auth, bookings, and payments run inside the stays service itself — not through platform SSO/IAM.

### 1.2 Stack

| Layer | Technology | Source |
|--------|------------|--------|
| Backend | Node.js, TypeScript (ESM), Express 4 | `services/assessment/04-stays/package.json` |
| Database | PostgreSQL via `pg` (`stays_assessment`, schema `stays`) | `database/schema.sql`, `.env.example` |
| Auth | Local JWT (`jsonwebtoken`) + bcrypt passwords | `src/middleware/auth.ts`, `routes/auth.ts` |
| Payments | Stripe SDK (optional); demo-pay fallback without keys | `lib/stripePayments.ts`, `.env.example` |
| Frontend | React 18, Vite 5, TypeScript, Tailwind 3, Framer Motion | `frontends/assessment/04-mf-stays/package.json` |
| Maps | Leaflet + CARTO tiles; optional Mapbox Geocoding | `SearchMap.tsx`, `utils/mapboxGeocoding.ts` |
| Calendar/locale | `jalaali-js` (Jalali display when locale = `fa`) | package.json |

### 1.3 Runtime topology

```
MF Stays UI  :3024  basename /stays/
      │  Vite proxies /api → http://127.0.0.1:4013
      ▼
Stays API    :4013  prefix /api/v1/stays
      │
      ▼
PostgreSQL   stays_assessment (schema stays)

Optional:
  Gateway :4000  proxies /api/v1/stays → STAYS_URL (bypasses SSO middleware)
  FLOW_ORCHESTRATOR_DATABASE_URL → sync wizard/booking subjects into flow_instances
                                 (Studio visualization only; booking executes in stays-service)
  SSO / IAM / base-entity → used by other monorepo apps; NOT required for stays JWT auth
```

Boot sequence (`src/index.ts`): apply schema → `seedDemoData()` → listen → 60s interval sweeps (booking timeouts, stay lifecycle, preapprovals, message reminders, review reveal/complete, iCal sync).

### 1.4 Monorepo folder structure (relevant)

```
Stays-Website/
├── apps/
│   ├── gateway/                 # optional proxy to stays + other services
│   └── shell/                   # shell that can link to /stays
├── databases/
│   ├── 00-create-databases.sql  # creates stays_assessment among platform DBs
│   └── sandbox-fresh/           # flow_orchestrator Studio seeds (03…21-flow-stays-*.sql)
├── docs/                        # monorepo docs (may lag code — prefer this file)
├── frontends/
│   └── assessment/04-mf-stays/  # Sabat UI
│       └── src/
│           ├── api/             # staysApi client + JWT storage
│           ├── bookingCalendar/ # client stay-calendar engine
│           ├── components/      # widgets, maps, reviews, …
│           ├── hostWizard/      # become-a-host wizard
│           ├── i18n/            # fa / en
│           ├── pages/           # route pages
│           └── utils/
├── services/
│   ├── assessment/04-stays/     # Stays API (this product)
│   │   ├── database/schema.sql
│   │   └── src/
│   │       ├── bookingEngine/   # FSM states, transitions, actions
│   │       ├── lib/             # stripe, reviews, workflows, iCal, …
│   │       ├── middleware/
│   │       ├── routes/
│   │       └── scripts/         # seed, bulk listings, geocode, …
│   └── general/                 # SSO, IAM, flow-admin/runtime/monitor, …
└── scripts/sandbox/             # sandbox env / DB init helpers
```

---

## 2. API endpoints

Base path: **`/api/v1/stays`**. Also: `GET /health`, `GET /`, `GET /api/v1/stays` (index JSON).

Auth: `Authorization: Bearer <jwt>` via `requireAuth` / `optionalAuth` unless noted. Mounted in `src/index.ts`.

### 2.1 Auth — `/auth`

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/auth/register` | Sign up (`is_host` always false) |
| POST | `/auth/login` | Login by email or username → JWT |
| GET | `/auth/me` | Current profile |
| PUT | `/auth/profile` | Update profile fields |
| PUT | `/auth/password` | Change password |
| POST | `/auth/deactivate` | Soft-deactivate account |
| POST | `/auth/verify` | Demo verification flags (email / phone / identity) |
| POST | `/auth/enable-host` | **Deprecated no-op** — host via listing publish |
| GET | `/auth/me/activity` | Profile activity |

### 2.2 Listings — `/listings`

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/listings/price-histogram` | Search price histogram |
| GET | `/listings/search-meta` | Search filter metadata |
| GET | `/listings/` | Search / list listings |
| GET | `/listings/destinations/suggest` | Destination suggestions |
| GET | `/listings/mine` | Host’s listings |
| GET | `/listings/mine/drafts` | Host drafts |
| GET | `/listings/mine/sessions` | Host experience/service sessions |
| POST | `/listings/draft` | Create draft listing |
| POST | `/listings/` | Create listing (host) |
| GET | `/listings/:id` | Listing detail (includes reviews) |
| GET | `/listings/:id/sessions` | Public sessions |
| POST | `/listings/:id/sessions` | Create session |
| GET | `/listings/:id/availability` | Availability calendar |
| GET | `/listings/:id/quote` | Price quote |
| POST | `/listings/:id/publish` | Publish; sets `users.is_host = true` |
| POST | `/listings/:id/unpublish` | Unpublish |
| PUT/PATCH | `/listings/:id` | Update listing |
| DELETE | `/listings/:id` | Delete (soft/hard path in handler) |
| GET | `/listings/:id/ical/export.ics` | iCal export feed |
| POST | `/listings/:id/ical/export-link` | Create/export token |
| POST | `/listings/:id/ical/import` | Set import URL |
| POST | `/listings/:id/ical/sync` | Pull external iCal |

### 2.3 Bookings — `/bookings`

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/bookings/soft-lock` | Temporary date lock |
| DELETE | `/bookings/soft-lock/:id` | Release lock |
| GET | `/bookings/mine` | Guest trips / host reservations (`?as=`) |
| GET | `/bookings/:id` | Booking detail |
| POST | `/bookings/` | Create booking (stay / experience / service) |
| POST | `/bookings/checkout` | Stay checkout confirm + revalidation |
| POST | `/bookings/:id/race-check` | Availability race check before confirm |
| POST | `/bookings/:id/respond` | Host respond (legacy-style) |
| POST | `/bookings/:id/approve` | Host approve |
| POST | `/bookings/:id/reject` | Host decline |
| POST | `/bookings/:id/pay` | Guest pay (Stripe or demo) |
| POST | `/bookings/:id/check-in` | Check-in |
| POST | `/bookings/:id/check-out` | Check-out |
| POST | `/bookings/:id/complete` | Complete stay |
| GET | `/bookings/:id/eligible-for-review` | Review eligibility |
| POST | `/bookings/:id/change-preview` | Trip change preview |
| POST | `/bookings/:id/change-request` | Trip change request |
| GET | `/bookings/:id/process` | Flow/process view for booking |
| POST | `/bookings/:id/cancel/preview` | Cancel refund preview |
| POST | `/bookings/:id/cancel` | Cancel |

### 2.4 Reviews — `/reviews`

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/reviews/mine/host` | Host’s reviews of guests |
| GET | `/reviews/mine/guest` | Guest’s listing reviews |
| POST | `/reviews/` | Guest reviews listing/stay |
| PATCH | `/reviews/:id` | Edit listing review |
| POST | `/reviews/:id/host-reply` | Host reply |
| POST | `/reviews/:id/moderate` | Moderate listing review |
| POST | `/reviews/guest` | Host reviews guest |
| PATCH | `/reviews/guest/:id` | Edit guest review |
| POST | `/reviews/guest/:id/moderate` | Moderate guest review |

Public listing reviews are loaded with `GET /listings/:id` (no standalone public list route).

### 2.5 Wishlists — `/wishlist`

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/wishlist/` | Flat wishlist |
| POST | `/wishlist/:listingId` | Add item |
| DELETE | `/wishlist/:listingId` | Remove item |
| GET | `/wishlist/collections` | List collections |
| POST | `/wishlist/collections` | Create collection |
| GET | `/wishlist/collections/:collectionId/items` | Collection items |
| POST | `/wishlist/collections/:collectionId/items/:listingId` | Add to collection |
| POST | `…/items/:listingId/move` | Move item |
| DELETE | `…/items/:listingId` | Remove from collection |
| GET | `/wishlist/membership/:listingId` | Membership check |
| POST | `/wishlist/collections/:collectionId/share` | Create share token |
| GET | `/wishlist/shared/:token` | Public shared collection (no auth) |

### 2.6 Messages — `/messages`

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/messages/inbox` | Inbox threads |
| GET | `/messages/listing/:listingId` | Thread messages |
| GET | `/messages/listing/:listingId/context` | Thread context |
| POST | `/messages/listing/:listingId/read` | Mark read |
| POST | `/messages/` | Send message |
| POST | `/messages/:listingId/reply` | Reply |
| POST | `/messages/typing` | Typing indicator |
| GET | `/messages/typing` | Get typing |
| POST | `/messages/moderate` | Moderate message text |

### 2.7 Notifications — `/notifications`

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/notifications/mine` | Inbox |
| POST | `/notifications/mark-read` | Bulk mark read |
| POST | `/notifications/:id/read` | Mark one read |

### 2.8 Payments / host Stripe / analytics

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/bookings/:id/pay` | Guest payment (see §2.3) |
| POST | `/webhooks/stripe` | Stripe webhook (raw body) |
| GET | `/host/payouts` | Host payout ledger |
| POST | `/host/stripe/onboard` | Stripe Connect onboarding link |
| GET | `/analytics/host` | Host analytics |
| GET | `/analytics/host/transactions.csv` | CSV export |

### 2.9 Host tools (profiles, wizard, extras)

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/hosts/:id` | Public host profile |
| POST | `/workflows/start` | Start host wizard session |
| POST | `/workflows/resume` | Resume for listing |
| GET | `/workflows/mine` | User sessions |
| GET | `/workflows/:workflowId` | Session |
| GET | `/workflows/:workflowId/progress` | Progress |
| POST | `/workflows/:workflowId/step` | Save step data |
| POST | `/workflows/:workflowId/next` | Next step |
| POST | `/workflows/:workflowId/back` | Previous step |
| POST | `/workflows/:workflowId/sync` | Sync to flow monitor |
| POST | `/workflows/:workflowId/complete` | Complete → listing |
| GET | `/preapprovals/thread` | Thread preapprovals |
| POST | `/preapprovals/` | Create preapproval offer |
| GET | `/extras/platform` | Platform booking settings |
| PUT | `/extras/platform` | Admin update settings |
| GET/POST | `/extras/cohost-invites` | List / create cohost invites |
| POST | `/extras/gift-cards` | Demo gift card |
| GET | `/extras/gift-cards/mine` | My gift cards |
| GET | `/extras/refer` | Referral code |
| POST | `/extras/refer/hit` | Referral hit (public) |
| POST | `/media/sign` | Signed upload URL |
| PUT/POST | `/media/upload` | Upload |
| GET | `/media/files/:key` | Serve file |
| GET | `/demo/guide` | Demo approval/pay walkthrough JSON |

### 2.10 Dev-only (`NODE_ENV !== 'production'`)

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/dev/bookings/:id/force-complete` | Force complete |
| POST | `/dev/bookings/:id/backdate-stay` | Backdate stay |

---

## 3. Database schema

**Source of truth:** `services/assessment/04-stays/database/schema.sql`  
**Database:** `stays_assessment` · **Schema:** `stays`  
Applied automatically on service boot (`ensureDatabaseReady`).

Many columns are added via idempotent `ALTER TABLE` in the same file.

### 3.1 Tables and relationships

| Table | Role | Key columns / relationships |
|-------|------|-----------------------------|
| `users` | Accounts | `email`, `password_hash`, `username`, `is_host`, `is_admin`, verification flags, Stripe Connect cols, profile/prefs |
| `listings` | Offers | `host_id → users`; `offering_type` ∈ home/experience/service; pricing, amenities, photos, IB flags, iCal, stay rules |
| `listing_sessions` | Timed inventory | `listing_id → listings`; `starts_at`/`ends_at`, capacity, `spots_booked` |
| `bookings` | Reservations | `listing_id`, `guest_id`; optional `session_id`, `amends_booking_id`; FSM `status`, money cols, Stripe PI/refund |
| `booking_locks` | Soft locks | `listing_id`, `guest_id`, date range, `expires_at` |
| `reviews` | Guest → listing | Unique `booking_id`; categories, host reply, moderation, `revealed_at` |
| `guest_reviews` | Host → guest | Unique `booking_id`; moderation, `revealed_at` |
| `wishlists` | Flat saves | PK `(user_id, listing_id)` |
| `wishlist_collections` | Named lists | `user_id`; optional `share_token` |
| `wishlist_collection_items` | Collection members | PK `(collection_id, listing_id)` |
| `messages` | Listing threads | `listing_id`, sender/recipient, body, attachments, read_at |
| `message_typing` | Typing presence | PK `(listing_id, user_id, peer_id)` |
| `notifications` | In-app inbox | `user_id`, type, title, body, payload JSON, `read` |
| `workflow_sessions` | Host wizard | `user_id`, `type` home/experience/service, step/status/data, optional `listing_id` |
| `flow_process_registry` | Studio bridge | Maps domain subject → `flow_orchestrator` instance UUID |
| `platform_settings` | Key/value JSON | review_policy, booking_engine, booking_rules, IB global, etc. |
| `preapprovals` | Host offers | listing/host/guest, dates, offer_price, status, optional `lock_id` |
| `cohost_invites` | Cohost invites | `host_id`, email, role, status |
| `gift_cards` | Demo gift cards | code, amount, `demo` default true |
| `listing_views` | Analytics | `listing_id`, optional `viewer_id`, source |
| `payouts` | Stripe transfers | `host_id`, amount, transfer id, status, paid_at |

### 3.2 Important booking columns (FSM / money)

`status`, `booking_mode` (`instant_book` \| `request_to_book`), `booking_kind` (`stay` \| `experience` \| `service`), `approval_deadline`, `payment_deadline`, `paid_at`, `cancelled_by`, `refund_amount`, `host_response_status`, `payment_intent_id`, `stripe_refund_*`, `amends_booking_id`, `change_kind`, `service_address`, `service_type`, `session_id`.

### 3.3 Related DBs (not stays schema)

`databases/sandbox-fresh/03`–`21-flow-stays-*.sql` seed **flow_orchestrator** Studio definitions for domain `stays`. They do not create `stays.*` tables.

---

## 4. Booking FSM

**Canonical code:** `src/bookingEngine/states.ts`, `transitions.ts`, `machine.ts`, `actions.ts`  
**DB constraint:** `bookings_status_fsm_chk` in `schema.sql`  
**UI labels:** `frontends/.../utils/bookingStatusLabel.ts`

> **Flag:** `FLOWS.md` still mentions older checkpoint names (`pending`, `paid`, `in_stay`). Treat `states.ts` + DB constraint as source of truth.

### 4.1 States

| State | Terminal? | Locks inventory? |
|-------|-----------|------------------|
| `draft` | No | No |
| `request_submitted` | No | If platform `lock_pending_bookings` |
| `waiting_for_host_approval` | No | If platform `lock_pending_bookings` |
| `waiting_for_payment` | No | Always |
| `confirmed` | No | Always |
| `checked_in` | No | Always |
| `checked_out` | No | Always |
| `completed` | Yes | — |
| `cancelled_by_guest` | Yes | — |
| `cancelled_by_host` | Yes | — |
| `declined_by_host` | Yes | — |
| `expired_approval` | Yes | — |
| `expired_payment` | Yes | — |
| `refunded` | Yes | — |

Legacy aliases normalized on read: `pending` → `waiting_for_host_approval`, `paid` → `confirmed`, `in_stay` → `checked_in`, etc.

### 4.2 Modes

- `instant_book` — guest can pay from draft (or waiting_for_payment) straight to `confirmed`
- `request_to_book` — host must approve first → `waiting_for_payment` → guest pays → `confirmed`

### 4.3 Events → transitions

| Event | From → To |
|-------|-----------|
| `SUBMIT_REQUEST` | `draft` → `waiting_for_host_approval` (request_to_book only) |
| `INSTANT_PAY` | `draft` (IB) or `waiting_for_payment` → `confirmed` |
| `HOST_APPROVE` | pending approval → `waiting_for_payment` |
| `HOST_DECLINE` | pending approval → `declined_by_host` (+ unlock) |
| `GUEST_PAY` | `waiting_for_payment` (or IB `draft`) → `confirmed` |
| `CHECK_IN` | `confirmed` → `checked_in` |
| `CHECK_OUT` | `checked_in` → `checked_out` |
| `COMPLETE` | `checked_out` or `checked_in` → `completed` |
| `CANCEL_BY_GUEST` | draft/pending/waiting_for_payment/confirmed/checked_in → `cancelled_by_guest` |
| `CANCEL_BY_HOST` | pending → `declined_by_host`; waiting_for_payment/confirmed/checked_in → `cancelled_by_host` |
| `EXPIRE_APPROVAL` | pending → `expired_approval` (system sweep ~60s) |
| `EXPIRE_PAYMENT` | `waiting_for_payment` → `expired_payment` |
| `REFUND` | cancelled_* / `confirmed` → `refunded` |

Default platform timeouts (seeded in `platform_settings`): approval **24h**, payment **30 minutes**.

Stay check-in / completion can also advance via `processStayLifecycleSweep` (automatic), not only manual API calls.

---

## 5. Auth and role model

| Aspect | Behavior |
|--------|----------|
| Mechanism | Bearer JWT; secret `STAYS_JWT_SECRET` (fallback `stays-dev-secret` in code) |
| Token payload | `{ id, email, full_name, is_host }` — **no `is_admin` in JWT** |
| Middleware | `requireAuth`, `optionalAuth` only — no `requireHost` / `requireAdmin` middleware |
| Guest | Default; register sets `is_host=false` |
| Host | `users.is_host=true` on listing publish / workflow complete / create listing |
| Admin | `users.is_admin` checked in DB on some routes (e.g. review moderate, platform PUT). Soft admin heuristics also exist in extras (email contains `admin`, or known demo host emails) |
| Booking authz | Mostly “are you `guest_id` or listing host for this booking?” inside booking engine actions |
| Platform SSO | **Not used** for stays API |

Frontend also has a Guest/Host **view-mode switcher** in the header (`AuthContext`) that does not change the JWT — it only changes chrome/routing for demo UX.

---

## 6. Environment variables

### 6.1 Stays service (`services/assessment/04-stays/.env.example`)

| Variable | Required? | Purpose |
|----------|-----------|---------|
| `STAYS_SERVICE_PORT` | Yes (default 4013) | Listen port |
| `STAYS_DATABASE_URL` | Yes | Postgres connection |
| `STAYS_JWT_SECRET` | Yes | JWT signing |
| `FLOW_ORCHESTRATOR_DATABASE_URL` | Optional | Wizard/booking sync to Studio |
| `FLOW_ORCHESTRATOR_WORKSPACE_KEY` / `_ID` | Optional | Workspace for sync |
| `STRIPE_SECRET_KEY` | Optional | Real Stripe; omit → demo pay |
| `STRIPE_WEBHOOK_SECRET` | Optional | Webhook verification |
| `STRIPE_CURRENCY` | Optional | Default `usd` |
| `MAPBOX_ACCESS_TOKEN` | Optional | Geocode script only (not request path) |
| `STAYS_PUBLIC_APP_URL` | Optional (code default) | Stripe return URLs |
| `STAYS_UPLOAD_SECRET` | Optional (code default) | Media signing |
| `NODE_ENV` | Optional | Gates `/dev` routes |

### 6.2 Frontend (`frontends/assessment/04-mf-stays/.env.example`)

| Variable | Used in code? | Purpose |
|----------|---------------|---------|
| `VITE_MAPBOX_TOKEN` | Yes | Destination/address geocoding |
| `VITE_STAYS_API_BASE_URL` | **No** — only commented | API goes through Vite proxy `/api` → `:4013` |

### 6.3 Related services (when running full monorepo)

Gateway (`STAYS_URL`), SSO, IAM, flow-admin/runtime/monitor each have their own `.env.example` ports/DBs. Stays JWT auth does not depend on them.

---

## 7. How to run locally

### 7.1 Stays-only (API + UI)

```bash
cd services/assessment/04-stays
copy .env.example .env   # Windows
npm install
npm run dev:stack
```

- UI: http://127.0.0.1:3024/stays/
- API: http://127.0.0.1:4013/api/v1/stays
- Health: http://localhost:4013/health

`dev:stack` starts the stays API and the MF Vite app together (`scripts/dev-stack.mjs`).

### 7.2 From monorepo root

```bash
npm install
npm run sandbox:setup    # optional — Postgres on 5433, DBs, env
npm run dev:stack
```

Shell may link to Stays at http://localhost:5173/stays (when shell is running).

### 7.3 Seed

- **On every API boot:** `seedDemoData()` ensures demo users + curated catalog if empty.
- **Bulk refresh:** from stays-service workspace — `npm run db:seed-fresh` (50 homes + 50 experiences + 50 services via `seedBulkOnly.ts`).
- **Flow Studio defs:** `npm run sandbox:seed` (monorepo) applies `databases/sandbox-fresh/03…21-flow-stays-*.sql`.

### 7.4 Demo accounts (verified in `src/scripts/seed.ts`)

Password for all: **`stays-demo`**

| Login | Role |
|-------|------|
| `demo_guest` / `guest@stays.demo` | Guest |
| `demo_host` / `host@stays.demo` | Host |

After `db:reset-test`, sandbox usernames `user_guest_01` / `user_host_01` (`*@test.stays.sandbox`) may be present instead.

Boot `seedDemoData()` creates only the two accounts above. `ensureMockHostData` / `ensureRichDemoData` / `ensureDemoApprovalFlow` exist in scripts but are **not** called from boot — extra hosts like `host_maryam` / `host_reza` are not part of the normal demo path.

---

## 8. Payments (technical)

| Mode | Behavior |
|------|----------|
| No `STRIPE_SECRET_KEY` | `POST …/pay` sets `paid_at` + status `confirmed` immediately (demo) |
| With Stripe | PaymentIntent (Connect destination charge; application fee ≈ `service_fee` or 12%); confirmation via webhook |
| Host onboarding | `POST /host/stripe/onboard` → Connect Account Link |
| Webhook events | `account.updated`, `payment_intent.succeeded`, `charge.refunded`, `transfer.created` → `payouts` |
| Guest service fee | Server uses **12%** on booking create paths (`routes/bookings.ts`, `hostAnalytics.ts`, Stripe helper) |
| Wizard host fee UI | Host wizard displays **3%** (`HOST_SERVICE_FEE_PCT = 0.03`) — **presentation only**; **UNCERTAIN** whether any server path uses 3% |

API/storage amounts are treated as Iranian **Toman** in the frontend; Stripe charge currency defaults to `usd` when Stripe is enabled.

---

## 9. Known limitations / TODOs

Verified from code and docs cross-check (no `TODO`/`FIXME` grep hits in `04-stays/src` at doc time):

| Item | Notes |
|------|--------|
| Assessment sandbox, not production | Standalone JWT; no platform SSO/IAM roles for stays login |
| Booking runtime is stays-service | Flow Studio sync is visualization/registry only |
| FLOWS.md status names lag FSM v4 | Prefer `states.ts` |
| Stripe optional | Demo pay without keys |
| `/auth/enable-host` deprecated | No-op |
| `/dev/*` disabled in production | |
| Mock/rich seed functions unwired | maryam/reza accounts may be missing |
| Host fee 3% (wizard UI) vs 12% (booking server) | Inconsistency |
| Frontend README still says Mapbox GL for search map | Code uses **Leaflet** |
| `VITE_STAYS_API_BASE_URL` documented but unread | Proxy-only |
| `BookingLifecycleActions` unused | Not imported by any page; manual lifecycle UI dead |
| Messages are polled | ~2.2s thread / ~8s inbox — not WebSocket |
| Gift cards / cohost / refer | Demo-oriented extras |
| Account Payments settings page | Explicit UI placeholder (`comingSoon`) |

---

## 10. Key source index

| Concern | Path |
|---------|------|
| API boot / mounts | `services/assessment/04-stays/src/index.ts` |
| Routes | `services/assessment/04-stays/src/routes/*.ts` |
| Schema | `services/assessment/04-stays/database/schema.sql` |
| Booking FSM | `services/assessment/04-stays/src/bookingEngine/` |
| Seed | `services/assessment/04-stays/src/scripts/seed.ts` |
| UI routes | `frontends/assessment/04-mf-stays/src/App.tsx` |
| API client | `frontends/assessment/04-mf-stays/src/api/client.ts` |
| Product README | `frontends/assessment/04-mf-stays/README.md` |
| Assessment guide | `docs/13-stays-assessment.md` |
