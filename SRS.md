# Software Requirements Specification (SRS)

**Product:** Sabat / Stays (Assessment Sandbox)  
**Document version:** 1.2  
**Date:** 2026-08-08  
**Status:** As-built (documents the current system, not a target design)  
**v1.2:** Aligned §10 / §20 with architecture reforms (payments/refunds, calendar days, listing members, wishlist collections-only); clarified PRD vs SRS; added API envelope samples and as-built vs proposed markers  
**v1.1:** Added §20 Technical Architecture Supplement  
**Primary sources:**  
- `services/assessment/04-stays` (API)  
- `frontends/assessment/04-mf-stays` (UI)  
- `services/assessment/04-stays/database/schema.sql` + `database/reforms_v1.sql` + `database/documented/schema.sql`  
- `PRODUCT_DOCS.md`, `TECHNICAL_DOCS.md`, `ERD.md` (cross-checked against code)

> **Document roles**  
> - **PRD / Product docs** (`PRODUCT_DOCS.md`) → *what* the product does for users  
> - **This SRS** → *testable requirements* + *how the current stack is built* (§2 overview, §10–§15 contracts, §20 technical how)  
> - **Proposed / TBD** items are explicitly labeled and are **not** shipped requirements  

> **Rule of evidence:** Requirements below describe behavior verified in code, schema, or project docs. Incomplete, demo-only, contradictory, or unconfirmed items are marked **TBD**, **Unclear**, **Partial**, **Not Implemented**, or listed in §18.

---

## Implementation Coverage

| Area | Coverage | Evidence notes |
|------|----------|----------------|
| Authentication & Registration | **Fully Implemented** | Local JWT + bcrypt; register/login/profile/password/deactivate |
| User Profile & Account Settings | **Fully Implemented** (Payments settings **Not Implemented**) | Profile + account sections; `/account-settings/payments` is placeholder |
| Search & Discovery | **Fully Implemented** | Search, filters, histogram, destinations, home map |
| Listings (CRUD / publish) | **Fully Implemented** | Homes, experiences, services; drafts via workflows |
| Listing Details | **Fully Implemented** | Gallery, amenities, reviews, map, booking widgets |
| Availability & Calendar | **Fully Implemented** | Soft locks, blocked dates, iCal, host calendar |
| Booking / Reservation (homes) | **Fully Implemented** | Request-to-book + Instant Book paths |
| Booking (experiences) | **Partially Implemented** | Creates `confirmed` immediately; no guest pay/FSM pay path like stays |
| Booking (services) | **Partially Implemented** | Often `pending` / host-approval oriented; address required |
| Host Approval | **Fully Implemented** | Approve / reject + deadlines + race-check |
| Instant Book | **Fully Implemented** (FE/BE nuance) | Platform + listing + selective dates; checkout FE hardcodes global IB on |
| Payment | **Partially Implemented** | Demo pay default; Stripe optional; money history on `payments`/`refunds` (not booking money columns) |
| Cancellation & Refunds | **Fully Implemented** (refunds Stripe-dependent) | Policy preview + cancel; Stripe refund via webhook when configured |
| Trips | **Fully Implemented** | Guest trips list + detail |
| Reviews | **Fully Implemented** | Guest→listing, host→guest, double-blind reveal |
| Wishlist | **Fully Implemented** | Collections + items + share token; flat `wishlists` table **removed** (reforms) |
| Messaging | **Fully Implemented** (poll-based) | Inbox, thread, typing, attachments; not WebSocket |
| Notifications | **Fully Implemented** (in-app only) | Prefs include email/sms flags; delivery providers **Not Implemented** |
| Host Dashboard / Wizard | **Fully Implemented** | Wizard demo mode always on |
| Host Calendar | **Fully Implemented** | `listing_calendar_days` SoT; blocks, overrides, IB days, stay rules, iCal |
| Payouts / Stripe Connect | **Partially Implemented** | Onboard CTA + `payments`/`refunds`/`payouts` ledger; requires Stripe |
| Co-host | **Partially Implemented** | `listing_members` + invites; invite UX demo-style; not full Airbnb co-host matrix |
| Gift / Referral | **Partially Implemented** | Demo gift cards + refer code/hit |
| Language / Currency | **Fully Implemented** (display) | `fa`/`en`; currency display FX is fixed demo rates |
| Admin / Platform settings | **Partially Implemented** | Explicit `users.is_admin`; no full admin console |
| Manual check-in/out UI | **Not Implemented** | APIs exist; UI lifecycle actions removed / not mounted |
| Email/Phone/Identity verification | **Partially Implemented** | Demo flag flip via `POST /auth/verify` — no OTP/KYC |
| Unit / E2E automated tests | **Not Implemented** | Only two Node integration scripts |
| Realtime messaging | **Not Implemented** | Polling only |
| Platform SSO / IAM for Stays | **Not Implemented** | Stays uses own JWT; SSO used by other monorepo apps |

---

# 1. Introduction

## 1.1 Purpose

This SRS specifies the **as-built** functional and non-functional behavior of the Stays (Sabat) assessment application so that developers, QA, and reviewers can validate the current system against documented requirements.

## 1.2 Scope

**In scope**

- Guest discovery, booking, trips, reviews, wishlist, messaging, notifications  
- Host listing wizard, dashboard, calendar, reservations, earnings UI  
- Stays API (`/api/v1/stays`), PostgreSQL schema `stays`, booking FSM  
- Optional Stripe payments and optional Flow Orchestrator visualization sync  

**Out of scope (not claimed as product requirements)**

- Full production marketplace compliance, KYC, live FX, CDN media  
- Platform SSO/IAM as the Stays auth mechanism  
- Features not present in code (see §18)

## 1.3 Product Overview

Sabat is an Airbnb-like **assessment / sandbox** marketplace for three offering types:

1. **Homes** — overnight stays with calendars and check-in/out  
2. **Experiences** — timed sessions with capacity  
3. **Services** — on-site packages with guest address / service area  

Product name in UI: **ساباط / Sabat**. App base path: `/stays/`. Audience: demo / internship assessment — not a production marketplace.

## 1.4 Intended Audience

| Audience | Use of this document |
|----------|----------------------|
| Developers | Implement/fix against as-built contracts |
| QA | Derive test cases from FR/BR/API IDs |
| Product / mentors | Understand coverage and gaps |
| Reviewers | Trace requirements → API → DB → tests |

## 1.5 Definitions / Acronyms

| Term | Definition |
|------|------------|
| **IB** | Instant Book — booking can confirm without host approval when eligible |
| **RTB** | Request to Book — host must approve before payment |
| **FSM** | Finite-state machine for booking status (`bookingEngine/`) |
| **Soft lock** | Temporary date hold while a guest selects dates (TTL 15 minutes) |
| **Demo pay** | Payment path that marks booking paid without Stripe when keys absent |
| **JWT** | JSON Web Token used for Stays auth (`Authorization: Bearer`) |
| **Toman** | Integer money amounts stored/treated as Toman in DB/API |
| **TBD** | To Be Determined / not evidenced in project |
| **Unclear** | Behavior exists but is ambiguous or contradictory across layers |

---

# 2. System Overview

## 2.1 System Architecture

See also **§20.1** for the expanded high-level diagram, component explanations, and protocol matrix.

```
MF Stays UI  :3024  basename /stays/
      │  Vite proxies /api → http://127.0.0.1:4013
      ▼
Stays API    :4013  prefix /api/v1/stays
      │
      ▼
PostgreSQL   stays_assessment (schema stays)

Optional:
  Gateway :4000  proxies /api/v1/stays → STAYS_URL
  FLOW_ORCHESTRATOR_DATABASE_URL → sync wizard/booking subjects into flow_instances
  Stripe → PaymentIntents / Connect / webhooks
```

Boot (`services/assessment/04-stays/src/index.ts`): apply schema → seed demo data → listen → 60s sweeps (timeouts, lifecycle, preapprovals, message reminders, review reveal/complete) → hourly iCal sync.

## 2.2 Major Components

| Component | Path | Role |
|-----------|------|------|
| Stays UI | `frontends/assessment/04-mf-stays` | React SPA |
| Stays API | `services/assessment/04-stays` | Express API + booking engine |
| DB schema | `…/database/schema.sql` | Idempotent boot schema |
| Gateway | `apps/gateway` | Optional reverse proxy |
| Flow Studio seeds | `databases/sandbox-fresh/*-flow-stays-*.sql` | Visualization only |

## 2.3 Frontend

- React 18, Vite 5, TypeScript, Tailwind 3, Framer Motion  
- i18n: `fa` (default, RTL) / `en` (LTR)  
- Maps: Leaflet + CARTO; optional Mapbox Geocoding via `VITE_MAPBOX_TOKEN`  
- Auth token: `localStorage` key `stays_auth_token`

## 2.4 Backend

- Node.js, TypeScript (ESM), Express 4  
- Auth: `jsonwebtoken` + `bcrypt`  
- Payments: Stripe SDK optional; demo fallback  
- Booking engine: `src/bookingEngine/*`

## 2.5 Database

- PostgreSQL database `stays_assessment`, schema `stays`  
- Boot applies `schema.sql` then `reforms_v1.sql` (see §10 for effective tables)  
- No PostgreSQL ENUM types; constrained `VARCHAR` + CHECK  
- Money amounts: integer **Toman**; payment ledger currency default `IRR`

## 2.6 External Services / Integrations

| Integration | Required? | Notes |
|-------------|-----------|-------|
| PostgreSQL | Yes | Core persistence |
| Stripe | No | Demo pay if `STRIPE_SECRET_KEY` unset |
| Mapbox | No | Geocoding only |
| Flow Orchestrator DB | No | Studio visualization sync |
| Platform SSO/IAM | No for Stays auth | Used by other monorepo apps |

## 2.7 High-level Data Flow

1. Guest searches listings → API filters `listings`  
2. Guest selects dates → optional `booking_locks` soft lock; availability from `listing_calendar_days`  
3. Guest books / checkouts → insert/update `bookings` per FSM rules  
4. Host approves/rejects → status transition + notifications/messages  
5. Guest pays → demo immediate confirm **or** Stripe PI + webhook; rows in `payments` / `refunds`  
6. Sweeps advance stay lifecycle and review eligibility  

---

# 3. User Roles

## 3.1 Guest (authenticated user, not necessarily host)

| Attribute | Detail |
|-----------|--------|
| **Role name** | Guest |
| **How obtained** | Any registered user (`is_host` may be false) |
| **Responsibilities** | Discover, book, pay, cancel, review, message, manage wishlist/trips/profile |
| **Permissions** | Own bookings as `guest_id`; own wishlist/messages/notifications; cannot manage others’ listings |
| **Accessible features** | Home, search, listing detail, checkout (homes), trips, wishlist, messages, notifications, profile/settings, gift cards |

## 3.2 Host

| Attribute | Detail |
|-----------|--------|
| **Role name** | Host |
| **How obtained** | `users.is_host = true` set on listing **create/publish** (not signup). `POST /auth/enable-host` is a **deprecated no-op**. |
| **Responsibilities** | Publish/manage listings, calendar, approve/reject, host reviews, earnings |
| **Permissions** | Own listings (`host_id`); host booking actions; analytics/payouts when `is_host` |
| **Accessible features** | Host wizard, dashboard, calendar, reservations, earnings, cohost/refer pages; UI gated by `RequireHost` (`is_host` + host view mode) |

## 3.3 Soft Admin / Platform setter

| Attribute | Detail |
|-----------|--------|
| **Role name** | Soft admin (not a full RBAC admin console) |
| **How obtained** | Explicit `users.is_admin = true` (seed via `npm run db:seed-local-admin`) |
| **Responsibilities** | Update platform booking settings (e.g. Instant Book global) |
| **Permissions** | `PUT /extras/platform`; review moderation paths allow `is_admin` |
| **Accessible features** | Platform IB toggle in host UI when `is_admin` |

## 3.4 System (background actor)

| Attribute | Detail |
|-----------|--------|
| **Role name** | System |
| **Responsibilities** | Expire approval/payment, stay lifecycle sweeps, iCal sync, review reveal, preapproval expiry |
| **Permissions** | FSM events such as `EXPIRE_*`, lifecycle `CHECK_IN`/`COMPLETE` via sweeps |

## 3.5 View mode (UI-only)

Header `RoleSwitcher` toggles chrome between guest/host via `localStorage` `sabat_view_mode:{userId}`. Host routes still require `is_host`. This is **not** a server role.

---

# 4. Functional Requirements

## 4.1 Authentication & Registration

### FR-001 — User Registration

- **Description:** A visitor creates an account with email/username and password. New users are never hosts at signup (`is_host` always false).
- **Actor:** Visitor  
- **Preconditions:** Valid unique email; password meets server validation  
- **Main Flow:** `POST /auth/register` → user row → JWT returned → client stores token  
- **Alternative Flows:** Username optional/unique (partial unique on `LOWER(username)`)  
- **Error / Exception Cases:** Duplicate email; validation failures → `{ ok: false, error }`  
- **Postconditions:** User exists; not host; JWT issued  
- **Related API:** API-001  
- **Related Database Entities:** `users`  
- **Acceptance Criteria:**  
  - Registration succeeds with unique email  
  - `is_host` is false after register  
  - Subsequent authenticated calls work with returned JWT  

### FR-002 — User Login

- **Description:** User logs in with email **or** username + password.  
- **Actor:** Registered user  
- **Preconditions:** Account exists and is not deactivated (deactivated accounts rejected — see auth route)  
- **Main Flow:** `POST /auth/login` → bcrypt verify → JWT (7d)  
- **Error / Exception Cases:** Invalid credentials; deactivated account  
- **Postconditions:** Client holds Bearer token  
- **Related API:** API-002  
- **Related Database Entities:** `users`  
- **Acceptance Criteria:** Login by email and by username both work when configured  

### FR-003 — Session / Current User

- **Description:** Client loads profile via `GET /auth/me` using Bearer JWT.  
- **Actor:** Authenticated user  
- **Related API:** API-003  
- **Related Database Entities:** `users`  
- **Acceptance Criteria:** Missing/invalid token → 401  

### FR-004 — Demo Verification Flags

- **Description:** `POST /auth/verify` flips `email_verified` / `phone_verified` / `identity_verified` for demo (no OTP).  
- **Actor:** Authenticated user  
- **Coverage:** **Partial** — demo only  
- **Related API:** API-007  
- **Related Database Entities:** `users`  

### FR-005 — Account Deactivate

- **Description:** Soft-deactivate via `POST /auth/deactivate` sets `deactivated_at`.  
- **Actor:** Authenticated user  
- **Related API:** API-006  
- **Related Database Entities:** `users`  

---

## 4.2 User Profile & Settings

### FR-010 — Update Profile

- **Description:** User updates personal/profile fields via `PUT /auth/profile`.  
- **Actor:** Authenticated user  
- **Related API:** API-004  
- **Related Database Entities:** `users`  
- **Acceptance Criteria:** Allowed fields persist; unauthorized fields ignored/rejected per route  

### FR-011 — Change Password

- **Description:** `PUT /auth/password` with current + new password.  
- **Actor:** Authenticated user  
- **Related API:** API-005  
- **Related Database Entities:** `users.password_hash`  

### FR-012 — Notification Preferences & Privacy

- **Description:** Account settings UI updates notification prefs / read-receipt preference stored on user.  
- **Actor:** Authenticated user  
- **Related API:** API-004  
- **Related Database Entities:** `users.notification_prefs`, `users.show_read_receipts`  

### FR-013 — Account Payments Settings

- **Description:** UI route `/account-settings/payments` shows “coming soon” placeholder.  
- **Coverage:** **Not Implemented** (UI placeholder only)  
- **Actor:** Authenticated user  

### FR-014 — Language & Currency Preferences

- **Description:** Locale `fa`/`en` and display currency IRR/USD/EUR stored in browser (`sabat_locale`, `sabat_currency`). FX rates are fixed demo constants.  
- **Actor:** Any user (client-side)  
- **Related API:** None (client-only)  
- **Acceptance Criteria:** RTL/LTR and Jalali display switch with locale  

---

## 4.3 Search & Discovery

### FR-020 — Search Listings

- **Description:** Guests search published listings with filters (location, dates, guests, price, amenities, offering type, instant book, etc.).  
- **Actor:** Guest (optionalAuth)  
- **Main Flow:** `GET /listings` → filtered list  
- **Related API:** API-020  
- **Related Database Entities:** `listings`  
- **Acceptance Criteria:** Unpublished/deleted listings excluded from public search  

### FR-021 — Search Metadata & Price Histogram

- **Description:** `GET /listings/search-meta`, `GET /listings/price-histogram` support filter UI.  
- **Actor:** Guest (optionalAuth)  
- **Related API:** API-021, API-022  

### FR-022 — Destination Suggest

- **Description:** `GET /listings/destinations/suggest`; may use Mapbox if token configured.  
- **Actor:** Anyone  
- **Related API:** API-023  

### FR-023 — Home Discovery Rails

- **Description:** Home page presents discovery rails / destination chips / offering tabs.  
- **Actor:** Guest  
- **Related API:** API-020  

### FR-024 — Search Map (Homes)

- **Description:** Search results map for homes using Leaflet. Experiences/services do not use the same map mode.  
- **Actor:** Guest  

---

## 4.4 Listings

### FR-030 — Listing Detail

- **Description:** `GET /listings/:id` returns listing + reviews (public for published). Host may view unpublished own listing.  
- **Actor:** Guest / Host  
- **Related API:** API-030  
- **Related Database Entities:** `listings`, `reviews`  

### FR-031 — Create / Publish Listing

- **Description:** Host creates listing (`POST /listings`) or completes wizard workflow; publish sets `listing_status=published` and `users.is_host=true`.  
- **Actor:** Authenticated user → Host  
- **Related API:** API-031, API-032, API-070+  
- **Related Database Entities:** `listings`, `users`, `workflow_sessions`  

### FR-032 — Unpublish / Delete Listing

- **Description:** Host unpublishes or deletes (soft `listing_status='deleted'` path in handler).  
- **Actor:** Host (owner)  
- **Related API:** API-033, API-034  

### FR-033 — Update Listing

- **Description:** Host updates listing fields including IB flags, prices, blocked dates, stay rules via PUT/PATCH.  
- **Actor:** Host (owner)  
- **Related API:** API-035  

### FR-034 — Offering Types

- **Description:** `offering_type ∈ {home, experience, service}` drives widgets, inventory, and booking kind.  
- **Actor:** Host / Guest  
- **Related Database Entities:** `listings.offering_type`  

### FR-035 — Experience/Service Sessions

- **Description:** Host creates sessions; guests list public sessions.  
- **Actor:** Host / Guest  
- **Related API:** API-036, API-037  
- **Related Database Entities:** `listing_sessions`  

---

## 4.5 Availability & Calendar

### FR-040 — Availability Calendar

- **Description:** `GET /listings/:id/availability` returns day states (available/blocked/booked/soft-reserved) for date selection.  
- **Actor:** Guest / Host  
- **Related API:** API-040  
- **Related Database Entities:** `bookings`, `booking_locks`, `listing_calendar_days`  
- **See also:** §8  

### FR-041 — Soft Lock Dates

- **Description:** Logged-in guest soft-locks a date range while browsing (TTL 15 minutes).  
- **Actor:** Guest  
- **Preconditions:** Auth; dates free of conflicting locks/inventory  
- **Main Flow:** `POST /bookings/soft-lock` → `booking_locks` row  
- **Alternative Flows:** Upsert extends own lock for same listing  
- **Error Cases:** 409 on conflict with another guest’s lock  
- **Postconditions:** Dates shown reserved to others until expiry/release/booking  
- **Related API:** API-041, API-042  
- **Related Database Entities:** `booking_locks`  

### FR-042 — Host Calendar Management

- **Description:** Host blocks nights, sets price overrides, configures IB selective dates and stay rules; iCal import/export/sync.  
- **Actor:** Host  
- **Related API:** API-035, API-043–API-046  
- **Related Database Entities:** `listings`  

---

## 4.6 Booking / Reservation

### FR-050 — Create Stay Booking

- **Description:** Guest creates a home booking via `POST /bookings` or checkout path. Validates capacity, stay rules, availability, optional verified-guest requirement.  
- **Actor:** Guest  
- **Preconditions:** Listing published+active; guest ≠ host; nights ≥ 1; guests ≤ max  
- **Main Flow:** Validate → price quote → insert booking with initial status per IB/RTB → release soft lock  
- **Initial status rules:**  
  - Checkout + instant → `confirmed` + `paid_at` (SQL path; see payment caveats §7)  
  - Instant (non-checkout) → `waiting_for_payment` + payment deadline  
  - Request → `waiting_for_host_approval` + approval deadline  
- **Related API:** API-050, API-051  
- **Related Database Entities:** `bookings`, `listings`, `booking_locks`, `preapprovals`  
- **Acceptance Criteria:** Self-book rejected; conflicts → 409; service fee ~12% applied on server quote  

### FR-051 — Book Experience

- **Description:** Guest books a session; booking inserted as `confirmed` with spots reserved (no stay checkout page).  
- **Actor:** Guest  
- **Coverage:** **Partial** relative to stay payment FSM  
- **Related API:** API-050  
- **Related Database Entities:** `bookings`, `listing_sessions`  

### FR-052 — Book Service

- **Description:** Guest books service package + address + time; often awaits host (`pending` / approval-oriented). Area check required.  
- **Actor:** Guest  
- **Related API:** API-050  
- **Related Database Entities:** `bookings`  

### FR-053 — Stay Checkout Confirm

- **Description:** `POST /bookings/checkout` revalidates availability and confirms stay booking for homes UI.  
- **Actor:** Guest  
- **Related API:** API-051  
- **Note:** Instant checkout may set paid without PaymentIntent even if Stripe configured (**Known gap**).  

### FR-054 — Guest Trips List & Detail

- **Description:** `GET /bookings/mine?as=guest` and `GET /bookings/:id` power trips UI (upcoming/past/cancelled).  
- **Actor:** Guest  
- **Related API:** API-052, API-053  

### FR-055 — Trip Change Request

- **Description:** Before confirmation (pending / waiting_payment), guest may preview and request date change; creates amending pending booking.  
- **Actor:** Guest  
- **Related API:** API-054, API-055  
- **Related Database Entities:** `bookings.amends_booking_id`  

### FR-056 — Booking Process View

- **Description:** `GET /bookings/:id/process` returns process/timeline info for guest or host.  
- **Actor:** Guest / Host  
- **Related API:** API-056  

---

## 4.7 Host Approval

### FR-060 — Host Approve Booking

- **Description:** Host approves pending request → `waiting_for_payment`; may capture authorized Stripe PI; race-check hard holds; supersedes overlapping pending.  
- **Actor:** Host  
- **Preconditions:** Status `waiting_for_host_approval` (or `request_submitted`); actor is listing host  
- **Main Flow:** `POST /bookings/:id/approve` → FSM `HOST_APPROVE`  
- **Related API:** API-060  
- **Related Database Entities:** `bookings`  

### FR-061 — Host Reject / Decline

- **Description:** Host rejects with reason ∈ `{dates_unavailable, not_a_good_fit, other}` → `declined_by_host`; unlocks dates; cancels open PI if any.  
- **Actor:** Host  
- **Related API:** API-061  
- **Related Database Entities:** `bookings`  

### FR-062 — Approval Expiry

- **Description:** System expires unanswered requests after approval deadline (default 24h) → `expired_approval`.  
- **Actor:** System  
- **Related Database Entities:** `bookings.approval_deadline`  

### FR-063 — Host Reservations Inbox

- **Description:** Host UI lists pending/current/upcoming/history with deadline countdown.  
- **Actor:** Host  
- **Related API:** API-052 (`as=host`)  

---

## 4.8 Instant Book

### FR-070 — Instant Book Eligibility

- **Description:** Stay is instant-bookable iff platform `instant_book_global` enabled **and** listing `instant_book` true **and** (non-selective **or** every night in `[check_in, check_out)` is in `instant_book_dates`). Any non-instant night → whole stay RTB.  
- **Actor:** Guest / Host / Platform  
- **Related Business Rules:** BR-001, BR-002  
- **Related Database Entities:** `listings`, `platform_settings`  
- **Frontend caveat:** Checkout currently hardcodes `globalEnabled=true` when calling client eligibility helper (**FE/BE difference**).  

### FR-071 — Platform Instant Book Toggle

- **Description:** Soft-admin updates `instant_book_global` via `PUT /extras/platform`.  
- **Actor:** Soft admin  
- **Related API:** API-090  

---

## 4.9 Payment

### FR-080 — Guest Pay Booking

- **Description:** Guest pays via `POST /bookings/:id/pay`. If Stripe configured: create/reuse PaymentIntent (Connect). If not: demo fallback confirms immediately.  
- **Actor:** Guest  
- **Preconditions:** Booking in payable state; for demo, not awaiting host approval without authorize path  
- **Related API:** API-080  
- **See:** §7  

### FR-081 — Stripe Webhook Confirmation

- **Description:** `payment_intent.succeeded` confirms booking; `charge.refunded` may move to `refunded`.  
- **Actor:** Stripe / System  
- **Related API:** API-081  
- **Coverage:** Only when Stripe configured  

### FR-082 — Demo Payment UI

- **Description:** Checkout and trips use fake card UI; no Stripe.js Elements on frontend.  
- **Actor:** Guest  
- **Coverage:** **Partial** / demo-first  

---

## 4.10 Cancellation

### FR-090 — Cancel Preview

- **Description:** `POST /bookings/:id/cancel/preview` returns refund amount based on policy and actor.  
- **Actor:** Guest / Host  
- **Related API:** API-090C  
- **Related Business Rules:** BR-010–BR-012  

### FR-091 — Cancel Booking

- **Description:** Guest/host cancel per FSM; unlocks inventory; may refund via Stripe when amount > 0 and configured.  
- **Actor:** Guest / Host  
- **Related API:** API-091  
- **Related Database Entities:** `bookings`  

---

## 4.11 Reviews

### FR-100 — Guest Reviews Listing

- **Description:** After stay `completed`, guest submits multi-category review (unique per booking).  
- **Actor:** Guest  
- **Preconditions:** Status completed (eligibility endpoint may lazily complete past checkout — **Unclear/gap** vs FSM); not a service booking  
- **Related API:** API-100, API-101  
- **Related Database Entities:** `reviews`  

### FR-101 — Host Reviews Guest

- **Description:** Host submits guest review for completed stay (unique per booking).  
- **Actor:** Host  
- **Related API:** API-102  
- **Related Database Entities:** `guest_reviews`  

### FR-102 — Double-Blind Reveal

- **Description:** Reviews reveal when both sides submitted **or** 14 days after checkout; edit window default 48h.  
- **Actor:** System / Users  
- **Related Business Rules:** BR-020  

### FR-103 — Host Reply & Moderation

- **Description:** Host may reply to listing reviews; host/admin/guest moderation endpoints exist.  
- **Actor:** Host / Admin / Guest  
- **Related API:** API-103, API-104  

---

## 4.12 Wishlist

### FR-110 — Wishlist Collections

- **Description:** User creates named collections, adds/moves/removes listings, flat wishlist also supported.  
- **Actor:** Guest  
- **Related API:** API-110–API-116  
- **Related Database Entities:** `wishlist_collections`, `wishlist_collection_items`  

### FR-111 — Share Wishlist

- **Description:** Owner creates `share_token`; public `GET /wishlist/shared/:token`.  
- **Actor:** Owner / Anyone with token  
- **Related API:** API-117, API-118  

---

## 4.13 Messaging

### FR-120 — Listing-Scoped Messaging

- **Description:** Conversations are per listing between guest and host; inbox + thread + mark read.  
- **Actor:** Guest / Host  
- **Related API:** API-120–API-123  
- **Related Database Entities:** `messages`  

### FR-121 — Typing Indicator

- **Description:** Poll-based typing via `message_typing` table.  
- **Actor:** Guest / Host  
- **Related API:** API-124, API-125  

### FR-122 — Attachments & Rate Limit

- **Description:** Image attachments supported (client size-limited); server rate limit **20 messages / 60s / user**.  
- **Actor:** Authenticated user  
- **Related API:** API-126  

### FR-123 — Preapproval from Messages

- **Description:** Host offers preapproved dates/price to inquiring guest; may create timed lock.  
- **Actor:** Host / Guest  
- **Related API:** API-130, API-131  
- **Related Database Entities:** `preapprovals`, `booking_locks`  

---

## 4.14 Notifications

### FR-140 — In-App Notifications

- **Description:** User receives in-app notifications (bookings, messages, payments, calendar, reviews). Mark one/all read; deep links in UI.  
- **Actor:** Authenticated user  
- **Related API:** API-140–API-142  
- **Related Database Entities:** `notifications`  
- **Note:** Email/SMS delivery not implemented as provider stack despite preference flags.  

---

## 4.15 Host Dashboard & Wizard

### FR-150 — Host Listing Wizard

- **Description:** Multi-step wizard for home/experience/service backed by `workflow_sessions` APIs; demo mode constant enabled in UI.  
- **Actor:** Authenticated user  
- **Related API:** API-070–API-079  
- **Related Database Entities:** `workflow_sessions`, `listings`  

### FR-151 — Host Dashboard

- **Description:** Listings, drafts, pending snapshot, IB toggles, reviews, analytics panel, CSV export.  
- **Actor:** Host  
- **Related API:** API-024, API-085, API-086  

### FR-152 — Host Analytics & Earnings

- **Description:** Analytics + payouts summary; Stripe Connect onboard when configured.  
- **Actor:** Host  
- **Coverage:** Payouts **Partial**  
- **Related API:** API-085–API-088  

### FR-153 — Public Host Profile

- **Description:** `GET /hosts/:id` + `/host/:id` page.  
- **Actor:** Anyone  
- **Related API:** API-089  

---

## 4.16 Co-host, Gift, Referral

### FR-160 — Cohost Invites

- **Description:** Host lists/creates cohost invites (`cohost_invites`). No full co-host ACL evidenced.  
- **Coverage:** **Partial** / demo-style  
- **Related API:** API-091X, API-092X  

### FR-161 — Gift Cards

- **Description:** Demo gift card create/list (`gift_cards.demo` default true).  
- **Coverage:** **Partial**  
- **Related API:** API-093X, API-094X  

### FR-162 — Refer-a-Host

- **Description:** Referral code retrieval + public hit endpoint increments success counter style metrics.  
- **Coverage:** **Partial**  
- **Related API:** API-095X, API-096X  

---

## 4.17 Dev Tools

### FR-170 — Non-Production Dev Endpoints

- **Description:** When `NODE_ENV !== 'production'`, force-complete / backdate stay for testing.  
- **Actor:** Booking party (auth)  
- **Related API:** API-200, API-201  

---

## Modules Examined but Excluded / Downgraded

| Module | Disposition |
|--------|-------------|
| Full Admin console | Not present — soft-admin only |
| Account Payments settings | Placeholder only |
| Realtime WebSocket messaging | Not present |
| Live currency FX | Fixed demo rates only |
| Manual check-in/out UI | API only; UI not shipped |

---

# 5. Business Rules

### BR-001 — Instant Book Master Switches

- **Rule:** Instant book requires platform global flag AND listing `instant_book`.  
- **Trigger:** Quote / create booking / UI eligibility  
- **Condition:** `instant_book_global` + listing flag  
- **System Behavior:** If either false → RTB  
- **Affected Entities:** `listings`, `platform_settings`, `bookings.booking_mode`  
- **Related Requirements:** FR-070, FR-071  

### BR-002 — Selective Instant Book Nights

- **Rule:** If `instant_book_selective`, every night in stay range must be in `instant_book_dates`; else whole booking is RTB.  
- **Trigger:** Eligibility check  
- **Affected Entities:** `listings.instant_book_dates`  
- **Related Requirements:** FR-070  

### BR-003 — Inventory Hold States

- **Rule:** `waiting_for_payment`, `confirmed`, `checked_in`, `checked_out` always hold inventory. Pending approval holds inventory only if `lock_pending_bookings` is true (default **false**).  
- **Affected Entities:** `bookings`, `platform_settings`  
- **Related Requirements:** FR-040, FR-050  

### BR-004 — Soft Lock TTL

- **Rule:** Soft locks expire after **15 minutes**; one active lock per guest+listing (upsert extends).  
- **Affected Entities:** `booking_locks`  
- **Related Requirements:** FR-041  

### BR-005 — Occupied Nights Half-Open Interval

- **Rule:** Occupied nights are `[check_in, check_out)` — checkout day is free.  
- **Affected Entities:** availability calculation  
- **Related Requirements:** FR-040  

### BR-006 — Approval Timeout

- **Rule:** Default host approval window **24 hours** (`approval_deadline`). System → `expired_approval`.  
- **Affected Entities:** `bookings`  
- **Related Requirements:** FR-062  

### BR-007 — Payment Timeout

- **Rule:** Default payment window **30 minutes** (`payment_deadline`). System → `expired_payment`.  
- **Affected Entities:** `bookings`  
- **Related Requirements:** FR-080  

### BR-008 — No Self-Booking

- **Rule:** Guest cannot book own listing.  
- **Affected Entities:** `bookings`  
- **Related Requirements:** FR-050  

### BR-009 — Verified Guest Gate

- **Rule:** If listing `require_verified_guest`, guest must have email + phone verified.  
- **Affected Entities:** `users`, `listings`  
- **Related Requirements:** FR-050, FR-004  

### BR-010 — Guest Cancellation Refund (Flexible)

- **Rule:** Lead days = 1 before check-in. 100% on/before deadline; else 0%. On/after check-in day: 0%.  
- **Affected Entities:** `bookings`, `listings.cancellation_policy`  
- **Related Requirements:** FR-090, FR-091  

### BR-011 — Guest Cancellation Refund (Moderate)

- **Rule:** Lead days = 5. 100% on/before deadline; 50% after until check-in; 0% on/after check-in.  
- **Affected Entities:** `bookings`  
- **Related Requirements:** FR-090, FR-091  

### BR-012 — Guest Cancellation Refund (Strict)

- **Rule:** Lead days = 7. 50% on/before deadline; else 0%.  
- **Affected Entities:** `bookings`  
- **Related Requirements:** FR-090, FR-091  

### BR-013 — Host Cancel Refund

- **Rule:** Host cancel on paid/confirmed path applies full refund of `total_price` when refund policy applies; unpaid pending preview → 0.  
- **Affected Entities:** `bookings`  
- **Related Requirements:** FR-091  

### BR-014 — Decline Reason Required

- **Rule:** Host decline requires reason in `{dates_unavailable, not_a_good_fit, other}`.  
- **Affected Entities:** `bookings.decline_reason`  
- **Related Requirements:** FR-061  

### BR-015 — Service Fee

- **Rule:** Server pricing applies ~**12%** service fee on stay quotes (also used in analytics host fee rate). Host wizard UI may display ~3% earn preview — **contradiction / not ledger truth**.  
- **Affected Entities:** `bookings.service_fee`, `bookings.total_price`  
- **Related Requirements:** FR-050, FR-151  

### BR-016 — Review Eligibility

- **Rule:** Reviews only for `completed` stays; service bookings excluded; one listing review and one guest review per booking.  
- **Affected Entities:** `reviews`, `guest_reviews`  
- **Related Requirements:** FR-100, FR-101  

### BR-017 — Review Reveal

- **Rule:** Reveal when both submitted OR 14 days after checkout; edit window default 48h from `review_policy`.  
- **Affected Entities:** `reviews.revealed_at`, `guest_reviews.revealed_at`, `platform_settings`  
- **Related Requirements:** FR-102  

### BR-018 — Host Capability Grant

- **Rule:** Hosting capability is granted by publishing/creating a listing, not by `/auth/enable-host`.  
- **Affected Entities:** `users.is_host`  
- **Related Requirements:** FR-031  

### BR-019 — Message Rate Limit

- **Rule:** Max 20 messages per 60 seconds per user (in-memory).  
- **Affected Entities:** messaging  
- **Related Requirements:** FR-122  

### BR-020 — Trip Change Window

- **Rule:** Trip change only before confirmation (pending / waiting_for_payment).  
- **Affected Entities:** `bookings`  
- **Related Requirements:** FR-055  

### BR-021 — Preapproval Timed Lock

- **Rule:** Preapproval may create timed lock (default ~24h, clamp 1–72h).  
- **Affected Entities:** `preapprovals`, `booking_locks`  
- **Related Requirements:** FR-123  

### BR-022 — Experience Immediate Confirm

- **Rule:** Experience booking path inserts `confirmed` and reserves session spots without the stay pay FSM.  
- **Affected Entities:** `bookings`, `listing_sessions`  
- **Related Requirements:** FR-051  

---

# 6. Booking & Reservation State Machine

**Canonical sources:** `bookingEngine/states.ts`, `transitions.ts`, DB CHECK `bookings_status_fsm_chk`.

## 6.1 States

| Status | Meaning | Terminal? | Locks inventory? |
|--------|---------|-----------|------------------|
| `draft` | Pre-submit draft (largely unused in create paths) | No | No |
| `request_submitted` | Alternate pending label (largely unused; accepted by approve/decline) | No | If `lock_pending_bookings` |
| `waiting_for_host_approval` | Awaiting host decision | No | If `lock_pending_bookings` |
| `waiting_for_payment` | Host approved / IB unpaid hold | No | Always |
| `confirmed` | Paid/reserved stay | No | Always |
| `checked_in` | Guest checked in | No | Always |
| `checked_out` | Guest checked out | No | Always |
| `completed` | Stay finished; reviewable | Yes | No |
| `cancelled_by_guest` | Guest cancelled | Yes | No |
| `cancelled_by_host` | Host cancelled post-approval path | Yes | No |
| `declined_by_host` | Host declined / host-cancel alias pre-approval | Yes | No |
| `expired_approval` | Approval timeout | Yes | No |
| `expired_payment` | Payment timeout | Yes | No |
| `refunded` | Refund finalized | Yes | No |

**Legacy aliases (normalize on read):** `pending`/`pending_approval` → `waiting_for_host_approval`; `paid` → `confirmed`; `in_stay` → `checked_in`; `cancelled` → `cancelled_by_guest`; `rejected` → `declined_by_host`.

## 6.2 State Transition Table

| From | Event | Actor | To | Unlock | Refund policy flag |
|------|-------|-------|----|--------|--------------------|
| `draft` | `SUBMIT_REQUEST` | (mode RTB) | `waiting_for_host_approval` | no | no |
| `draft` (IB) | `INSTANT_PAY` / `GUEST_PAY` | guest | `confirmed` | no | no |
| `waiting_for_payment` | `INSTANT_PAY` / `GUEST_PAY` | guest | `confirmed` | no | no |
| `waiting_for_host_approval` / `request_submitted` | `HOST_APPROVE` | host/admin | `waiting_for_payment` | no | no |
| same | `HOST_DECLINE` | host/admin/system | `declined_by_host` | yes | no |
| same | `EXPIRE_APPROVAL` | system | `expired_approval` | yes | no |
| `waiting_for_payment` | `EXPIRE_PAYMENT` | system | `expired_payment` | yes | no |
| `confirmed` | `CHECK_IN` | host (API) / system (sweep) | `checked_in` | no | no |
| `checked_in` | `CHECK_OUT` | host | `checked_out` | no | no |
| `checked_out` or `checked_in` | `COMPLETE` | guest/host/system | `completed` | no | no |
| draft/pending/waiting_payment | `CANCEL_BY_GUEST` | guest/admin | `cancelled_by_guest` | yes | no* |
| `confirmed` / `checked_in` | `CANCEL_BY_GUEST` | guest/admin | `cancelled_by_guest` | yes | if `hasPaid` |
| pending | `CANCEL_BY_HOST` | host/admin | `declined_by_host` | yes | no |
| waiting_payment / confirmed / checked_in | `CANCEL_BY_HOST` | host/admin | `cancelled_by_host` | yes | if paid or confirmed/checked_in |
| cancelled_* / confirmed | `REFUND` | webhook path | `refunded` | yes | — |

\*Unpaid cancels unlock without Stripe refund.

**Final states:** `completed`, `cancelled_by_guest`, `cancelled_by_host`, `declined_by_host`, `expired_approval`, `expired_payment`, `refunded` (non-admin actors cannot transition further).

## 6.3 Modes

| Mode | Value | Meaning |
|------|-------|---------|
| Instant Book | `instant_book` | Pay/confirm without host approval when eligible |
| Request to Book | `request_to_book` | Host approval required first |

## 6.4 Implementation Notes

- Create stay usually inserts directly into `waiting_for_host_approval` or `waiting_for_payment` — `draft`/`request_submitted` are mostly unused.  
- Lifecycle to `checked_in`/`completed` is primarily via **60s server sweeps**; manual check-in/out APIs exist but UI is not mounted.  
- `eligible-for-review` may force `completed` via raw SQL if past checkout — bypasses FSM (**Known gap**).

---

# 7. Payment Requirements

## 7.1 Payment Flow Overview

| Path | When | Behavior |
|------|------|----------|
| **Demo pay** | `STRIPE_SECRET_KEY` unset | `guestPayDemoFallback` → `confirmed` + `paid_at` immediately; response flags `demo_payment` / `demo_mode` |
| **Stripe PI** | Key set | Create/reuse PaymentIntent; Connect destination + application fee from `service_fee` or 12% |
| **Webhook confirm** | Stripe | `payment_intent.succeeded` → confirm booking |
| **Checkout instant SQL** | Homes checkout IB | May set `confirmed`+`paid_at` in SQL **without** PaymentIntent even if Stripe configured |

**Verdict:** Payment is **demo-first**. Real card charges are **partial** and env-dependent. Frontend never mounts Stripe Elements.

## 7.2 Payment States (booking-centric)

There is no separate `payments` table status FSM. Payment state is derived from booking fields:

| Signal | Meaning |
|--------|---------|
| `paid_at` null | Unpaid |
| `paid_at` set | Paid/confirmed path |
| `payment_intent_id` | Stripe PI reference |
| `stripe_refund_*` | Refund tracking |
| Status `refunded` | Refund completed (webhook) |
| Status `expired_payment` | Payment window missed |

## 7.3 Preconditions for Guest Pay

- Authenticated guest owns booking  
- Status allows pay (`waiting_for_payment`, or IB `draft` in engine)  
- Demo: cannot authorize while awaiting host (no manual-capture demo path)  
- Stripe: host must have Connect account onboarded/`active` or errors `HOST_STRIPE_*`

## 7.4 Successful Payment

- **Demo:** Immediate `confirmed` + `paid_at`  
- **Stripe:** PI success webhook sets confirmed; `POST /pay` alone does not always set `paid_at`

## 7.5 Failed Payment

- Stripe/host Connect errors returned to client  
- Demo invalid card UI is client-side only (16-digit check in modal)

## 7.6 Refund / Cancellation Behavior

- Guest cancel uses policy percent of `total_price`  
- Host cancel full refund when policy applies  
- Stripe: `createBookingRefund`; FSM → `refunded` on `charge.refunded`  
- Without Stripe: amount stored; no Stripe refund object  

## 7.7 Relation Payment ↔ Booking Status

```
waiting_for_payment + successful pay → confirmed (+ paid_at)
confirmed/cancelled + refund webhook → refunded
waiting_for_payment + timeout → expired_payment
```

---

# 8. Availability & Calendar Requirements

## 8.1 Availability Calculation

Occupied / unavailable union includes:

- Bookings in inventory-hold statuses (and stay **EXCLUDE** overlap constraint for holding statuses)  
- Host/manual blocks and iCal busy days in **`listing_calendar_days`**  
- Other guests’ active soft locks  
- Prep buffer nights after confirmed stays (marked reserved)

## 8.2 Blocked Dates / Calendar SoT

Host calendar writes availability / blocks / price overrides / selective IB flags into **`listing_calendar_days`** (JSON `listings.blocked_dates` / related arrays are legacy and migrated/dropped by reforms).

## 8.3 Booking Locks & Temporary Locks

- Soft lock TTL **15 minutes**  
- Preapproval timed locks **1–72h** (often 24h)  
- Released on booking create / cancel / decline / expire  

## 8.4 Check-in / Check-out Rules

- Nights counted as half-open `[check_in, check_out)`  
- Listing check-in/out times and `access_instructions` for self check-in UI after check-in time  
- Stay rules: min/max nights, advance notice, same-day, booking window (enforced server-side with codes like `MIN_STAY`, `SAME_DAY_FORBIDDEN`)

## 8.5 Date Selection Rules (UI)

- Guest calendar disables blocked/occupied days  
- Soft lock while selecting when logged in  

## 8.6 Conflict Prevention

- Soft lock conflict → HTTP 409  
- Create/checkout revalidation + host `race-check` before approve  
- Overlapping own pending request blocked  

## 8.7 Calendar State Changes

Host calendar can change price overrides, IB night marks, blocks; iCal sync hourly (+ soon after boot).

---

# 9. Messaging & Notification Requirements

## 9.1 Messaging

| Aspect | Behavior |
|--------|----------|
| Scope | Per `listing_id` between sender and recipient |
| Inbox | `GET /messages/inbox` |
| Thread | `GET /messages/listing/:listingId` |
| Send | Guest `POST /messages/`; host `POST /messages/:listingId/reply` |
| Read | `POST /messages/listing/:listingId/read` sets `read_at` |
| Typing | Upsert/read `message_typing` (poll) |
| Attachments | `attachment_url`; client size limit (~480KB) |
| Moderation | `POST /messages/moderate` text check |
| Lifecycle | Rows persist; no hard-delete API evidenced |
| Realtime | **Not implemented** — polling |

## 9.2 Notifications

| Aspect | Behavior |
|--------|----------|
| Recipient | `notifications.user_id` |
| Fields | `type`, `title`, `body`, `payload` JSONB, `read` |
| List | `GET /notifications/mine` |
| Mark read | One or bulk |
| Delivery | In-app only |
| UI tabs | all / bookings / messages / payments / calendar |

---

# 10. Data Requirements

**Boot sources:** `services/assessment/04-stays/database/schema.sql` then `database/reforms_v1.sql`  
**Documented target model:** `services/assessment/04-stays/database/documented/schema.sql`  
**Companion ERD:** `ERD.md`, `docs/erd/*`  
**Money convention:** integer **Toman**; ledger currency CHAR(3) defaults to `IRR` (Stripe charge currency may differ via `STRIPE_CURRENCY`)

## 10.1 Tables (effective after reforms)

| Table | PK | Important FKs / notes |
|-------|----|------------------------|
| `users` | `id` | Unique email; `is_host`, `is_admin`, verification, Stripe Connect, `deactivated_at`, `updated_at` |
| `listings` | `id` | `host_id→users`; offering/status/policy CHECKs; IB fields; denorm `avg_rating` / `review_count` |
| `listing_calendar_days` | `(listing_id, day)` | SoT for availability / price override / IB day eligibility |
| `listing_sessions` | `id` | Experience/service timed inventory; capacity/spots |
| `listing_members` | `id` | Listing-scoped host/cohost membership (`role`) |
| `listing_views` | `id` | Analytics; optional `viewer_id` |
| `bookings` | `id` | `listing_id`, `guest_id` **ON DELETE RESTRICT**; optional `session_id`, `amends_booking_id`; FSM status; quote money columns |
| `booking_locks` | `id` | Soft date holds; TTL |
| `preapprovals` | `id` | listing/host/guest; optional `lock_id` |
| `payments` | `id` bigint | Capture history; `booking_id` RESTRICT; provider + `provider_payment_id` |
| `refunds` | `id` bigint | `payment_id` + `booking_id` RESTRICT |
| `payouts` | `id` | `host_id`; optional `booking_id` / `payment_id`; Stripe transfer fields |
| `reviews` | `id` | unique `booking_id` RESTRICT; guest→listing |
| `guest_reviews` | `id` | unique `booking_id` RESTRICT; host→guest |
| `wishlist_collections` | `id` | unique `(user_id, name)`; `share_token` |
| `wishlist_collection_items` | `(collection_id, listing_id)` | Collection membership |
| `messages` | `id` | listing + sender + recipient |
| `message_typing` | `(listing_id, user_id, peer_id)` | Short-lived typing presence |
| `notifications` | `id` | `user_id` |
| `workflow_sessions` | `workflow_id` UUID | Host wizard; `status` ∈ `draft` \| `completed` |
| `flow_process_registry` | `flow_instance_id` | Studio bridge; **no FK** to orchestrator |
| `cohost_invites` | `id` | Listing-scoped invites → may create `listing_members` |
| `gift_cards` | `id` | unique `code`; `demo` default true |
| `platform_settings` | `key` | JSON `value` |

**Removed by reforms (do not document as live):** flat `wishlists` table.

### 10.1.1 Representative field types (sample)

| Table | Sample fields | Types |
|-------|---------------|-------|
| `users` | `email`, `password_hash`, `is_host`, `created_at`, `updated_at` | `VARCHAR`, `VARCHAR`, `BOOLEAN`, `TIMESTAMPTZ`, `TIMESTAMPTZ` |
| `listings` | `title`, `price_per_night`, `amenities`, `listing_status`, `avg_rating` | `VARCHAR`, `INTEGER`, `JSONB`, `VARCHAR`+CHECK, `NUMERIC` |
| `listing_calendar_days` | `day`, `availability`, `price_override`, `instant_book_eligible` | `DATE`, `VARCHAR`, `INTEGER`, `BOOLEAN` |
| `bookings` | `check_in`/`check_out`, `total_price`, `status`, `booking_mode` | `DATE`, `INTEGER`, `VARCHAR`+FSM CHECK, `VARCHAR` |
| `payments` | `amount`, `currency`, `status`, `provider_payment_id` | `INTEGER`, `CHAR(3)`, `VARCHAR`+CHECK, `VARCHAR` |

Full column lists: `documented/schema.sql` / `ERD.md`.

## 10.2 Important Enums / Status Values

See Implementation Coverage tables and §6. Notable CHECKs:

- `listings.offering_type`: home | experience | service  
- `listings.listing_status`: draft | published | unpublished | deleted  
- `listings.cancellation_policy`: flexible | moderate | strict  
- `bookings.status`: canonical FSM only (see §6; legacy aliases cleaned from app paths)  
- `bookings.booking_mode`: instant_book | request_to_book  
- `bookings.booking_kind`: stay | experience | service  
- `payments.status`: requires_payment | authorized | succeeded | cancelled | failed  
- `refunds.status`: pending | succeeded | failed | cancelled  
- Review `moderation_status`: pending | published | hidden | flagged  
- Preapproval `status`: active | accepted | expired | cancelled  
- `workflow_sessions.status`: draft | completed  

## 10.3 Data Ownership

- Listing → host user (+ optional `listing_members`)  
- Booking → guest user + listing host  
- Payment/refund/payout → booking/host ledger (hard-delete of parent users/listings with history is **RESTRICT**ed)  
- Wishlist collections / notifications / workflows → owning user  
- Messages → participants on listing  

## 10.4 Soft Delete Patterns

- Listings: `listing_status='deleted'` (API does not hard-delete)  
- Users: `deactivated_at` (API does not hard-delete)  
- No general `deleted_at` column pattern  

## 10.5 Indexes (as-built highlights)

| Area | Examples |
|------|----------|
| Listing search | city, geo, price, property/room/offering type, GIN(`amenities`), partial status/IB |
| Calendar | PK `(listing_id, day)`; availability lookups by listing+range |
| Booking ops | listing+dates, guest+status; stay overlap **EXCLUDE** (`bookings_stay_no_overlap`) for inventory-holding statuses |
| Payments | booking_id; unique partial `provider_payment_id` |
| Messages / notifications | thread ordering; unread by recipient; payload expression indexes |

**Proposed extra indexes:** none claimed as requirements — any future index belongs under **Proposed** in §20.2.

---

# 11. API Requirements

Base path: **`/api/v1/stays`**. Also: `GET /health`, `GET /`, `GET /api/v1/stays`.  
Auth: Bearer JWT unless noted.

### API-001 — Register
- **Method/Endpoint:** `POST /auth/register`  
- **Auth:** No  
- **Purpose:** Create user  
- **Related:** FR-001, `users`

### API-002 — Login
- **Method/Endpoint:** `POST /auth/login`  
- **Auth:** No  
- **Purpose:** Issue JWT  
- **Related:** FR-002

### API-003 — Me
- **Method/Endpoint:** `GET /auth/me`  
- **Auth:** Yes  
- **Related:** FR-003

### API-004 — Update Profile
- **Method/Endpoint:** `PUT /auth/profile`  
- **Auth:** Yes  
- **Related:** FR-010

### API-005 — Change Password
- **Method/Endpoint:** `PUT /auth/password`  
- **Auth:** Yes  
- **Related:** FR-011

### API-006 — Deactivate
- **Method/Endpoint:** `POST /auth/deactivate`  
- **Auth:** Yes  
- **Related:** FR-005

### API-007 — Verify (demo)
- **Method/Endpoint:** `POST /auth/verify`  
- **Auth:** Yes  
- **Related:** FR-004

### API-008 — Enable Host (deprecated no-op)
- **Method/Endpoint:** `POST /auth/enable-host`  
- **Auth:** Yes  
- **Related:** BR-018

### API-009 — Activity
- **Method/Endpoint:** `GET /auth/me/activity`  
- **Auth:** Yes  

### API-020 — Search Listings
- **Method/Endpoint:** `GET /listings/`  
- **Auth:** optional  
- **Related:** FR-020

### API-021 — Search Meta
- **Method/Endpoint:** `GET /listings/search-meta`  
- **Auth:** optional  

### API-022 — Price Histogram
- **Method/Endpoint:** `GET /listings/price-histogram`  
- **Auth:** optional  

### API-023 — Destinations Suggest
- **Method/Endpoint:** `GET /listings/destinations/suggest`  
- **Auth:** No  

### API-024 — My Listings / Drafts / Sessions
- **Methods:** `GET /listings/mine`, `/mine/drafts`, `/mine/sessions`  
- **Auth:** Yes  

### API-025 — Create Draft Listing
- **Method/Endpoint:** `POST /listings/draft`  
- **Auth:** Yes  

### API-030 — Get Listing
- **Method/Endpoint:** `GET /listings/:id`  
- **Auth:** optional  

### API-031 — Create Listing
- **Method/Endpoint:** `POST /listings/`  
- **Auth:** Yes (sets host)

### API-032 — Publish
- **Method/Endpoint:** `POST /listings/:id/publish`  
- **Auth:** Yes + owner  

### API-033 — Unpublish
- **Method/Endpoint:** `POST /listings/:id/unpublish`  
- **Auth:** Yes + owner  

### API-034 — Delete Listing
- **Method/Endpoint:** `DELETE /listings/:id`  
- **Auth:** Yes + owner  

### API-035 — Update Listing
- **Method/Endpoint:** `PUT|PATCH /listings/:id`  
- **Auth:** Yes + owner  

### API-036 — List Sessions
- **Method/Endpoint:** `GET /listings/:id/sessions`  
- **Auth:** optional  

### API-037 — Create Session
- **Method/Endpoint:** `POST /listings/:id/sessions`  
- **Auth:** Yes + host  

### API-040 — Availability
- **Method/Endpoint:** `GET /listings/:id/availability`  
- **Auth:** optional  

### API-040Q — Quote
- **Method/Endpoint:** `GET /listings/:id/quote`  
- **Auth:** optional  

### API-043 — iCal Export Feed
- **Method/Endpoint:** `GET /listings/:id/ical/export.ics?token=`  
- **Auth:** Token query  

### API-044 — iCal Export Link
- **Method/Endpoint:** `POST /listings/:id/ical/export-link`  
- **Auth:** Yes + host  

### API-045 — iCal Import
- **Method/Endpoint:** `POST /listings/:id/ical/import`  
- **Auth:** Yes + host  

### API-046 — iCal Sync
- **Method/Endpoint:** `POST /listings/:id/ical/sync`  
- **Auth:** Yes + host  

### API-041 — Soft Lock Create
- **Method/Endpoint:** `POST /bookings/soft-lock`  
- **Auth:** Yes  

### API-042 — Soft Lock Release
- **Method/Endpoint:** `DELETE /bookings/soft-lock/:id`  
- **Auth:** Yes (own)

### API-050 — Create Booking
- **Method/Endpoint:** `POST /bookings/`  
- **Auth:** Yes  

### API-051 — Checkout Stay
- **Method/Endpoint:** `POST /bookings/checkout`  
- **Auth:** Yes  

### API-052 — My Bookings
- **Method/Endpoint:** `GET /bookings/mine?as=guest|host`  
- **Auth:** Yes  

### API-053 — Booking Detail
- **Method/Endpoint:** `GET /bookings/:id`  
- **Auth:** Yes (guest or host)

### API-054 — Change Preview
- **Method/Endpoint:** `POST /bookings/:id/change-preview`  
- **Auth:** Yes (guest)

### API-055 — Change Request
- **Method/Endpoint:** `POST /bookings/:id/change-request`  
- **Auth:** Yes (guest)

### API-056 — Booking Process
- **Method/Endpoint:** `GET /bookings/:id/process`  
- **Auth:** Yes  

### API-057 — Race Check
- **Method/Endpoint:** `POST /bookings/:id/race-check`  
- **Auth:** Yes (host)

### API-058 — Respond (legacy-style)
- **Method/Endpoint:** `POST /bookings/:id/respond`  
- **Auth:** Yes (host)

### API-060 — Approve
- **Method/Endpoint:** `POST /bookings/:id/approve`  
- **Auth:** Yes (host)

### API-061 — Reject
- **Method/Endpoint:** `POST /bookings/:id/reject`  
- **Auth:** Yes (host)

### API-080 — Pay
- **Method/Endpoint:** `POST /bookings/:id/pay`  
- **Auth:** Yes (guest)

### API-081 — Stripe Webhook
- **Method/Endpoint:** `POST /webhooks/stripe`  
- **Auth:** Stripe signature  

### API-082 — Check-in / Check-out / Complete
- **Methods:** `POST /bookings/:id/check-in|check-out|complete`  
- **Auth:** Yes (host for in/out; guest or host for complete)

### API-083 — Eligible for Review
- **Method/Endpoint:** `GET /bookings/:id/eligible-for-review`  
- **Auth:** Yes  

### API-090C — Cancel Preview
- **Method/Endpoint:** `POST /bookings/:id/cancel/preview`  
- **Auth:** Yes  

### API-091 — Cancel
- **Method/Endpoint:** `POST /bookings/:id/cancel`  
- **Auth:** Yes  

### API-100 — Create Listing Review
- **Method/Endpoint:** `POST /reviews/`  
- **Auth:** Yes (guest)

### API-101 — Patch Listing Review
- **Method/Endpoint:** `PATCH /reviews/:id`  
- **Auth:** Yes (author)

### API-102 — Host Review Guest
- **Method/Endpoint:** `POST /reviews/guest`  
- **Auth:** Yes (host)

### API-103 — Host Reply
- **Method/Endpoint:** `POST /reviews/:id/host-reply`  
- **Auth:** Yes (host)

### API-104 — Moderate Reviews
- **Methods:** `POST /reviews/:id/moderate`, `POST /reviews/guest/:id/moderate`  
- **Auth:** Yes  

### API-105 — My Reviews
- **Methods:** `GET /reviews/mine/host`, `GET /reviews/mine/guest`  
- **Auth:** Yes  

### API-110 — Wishlist Flat List
- **Method/Endpoint:** `GET /wishlist/`  
- **Auth:** Yes  

### API-111 — Wishlist Add/Remove
- **Methods:** `POST|DELETE /wishlist/:listingId`  
- **Auth:** Yes  

### API-112 — Collections List/Create
- **Methods:** `GET|POST /wishlist/collections`  
- **Auth:** Yes  

### API-113 — Collection Items
- **Methods:** `GET /wishlist/collections/:id/items`, `POST …/items/:listingId`, `DELETE …`, `POST …/move`  
- **Auth:** Yes  

### API-114 — Membership
- **Method/Endpoint:** `GET /wishlist/membership/:listingId`  
- **Auth:** Yes  

### API-117 — Share Collection
- **Method/Endpoint:** `POST /wishlist/collections/:collectionId/share`  
- **Auth:** Yes  

### API-118 — Shared Collection Public
- **Method/Endpoint:** `GET /wishlist/shared/:token`  
- **Auth:** No  

### API-120 — Messages Inbox
- **Method/Endpoint:** `GET /messages/inbox`  
- **Auth:** Yes  

### API-121 — Thread
- **Method/Endpoint:** `GET /messages/listing/:listingId`  
- **Auth:** Yes  

### API-122 — Thread Context
- **Method/Endpoint:** `GET /messages/listing/:listingId/context`  
- **Auth:** Yes  

### API-123 — Mark Read
- **Method/Endpoint:** `POST /messages/listing/:listingId/read`  
- **Auth:** Yes  

### API-124 — Typing Set
- **Method/Endpoint:** `POST /messages/typing`  
- **Auth:** Yes  

### API-125 — Typing Get
- **Method/Endpoint:** `GET /messages/typing`  
- **Auth:** Yes  

### API-126 — Send Message
- **Method/Endpoint:** `POST /messages/`  
- **Auth:** Yes  

### API-127 — Host Reply Message
- **Method/Endpoint:** `POST /messages/:listingId/reply`  
- **Auth:** Yes  

### API-128 — Moderate Message
- **Method/Endpoint:** `POST /messages/moderate`  
- **Auth:** Yes  

### API-130 — Preapproval Thread
- **Method/Endpoint:** `GET /preapprovals/thread`  
- **Auth:** Yes  

### API-131 — Create Preapproval
- **Method/Endpoint:** `POST /preapprovals/`  
- **Auth:** Yes  

### API-140 — Notifications Mine
- **Method/Endpoint:** `GET /notifications/mine`  
- **Auth:** Yes  

### API-141 — Mark All Read
- **Method/Endpoint:** `POST /notifications/mark-read`  
- **Auth:** Yes  

### API-142 — Mark One Read
- **Method/Endpoint:** `POST /notifications/:id/read`  
- **Auth:** Yes  

### API-070 — Workflow Start
- **Method/Endpoint:** `POST /workflows/start`  
- **Auth:** Yes  

### API-071 — Workflow Resume
- **Method/Endpoint:** `POST /workflows/resume`  
- **Auth:** Yes  

### API-072 — Workflows Mine
- **Method/Endpoint:** `GET /workflows/mine`  
- **Auth:** Yes  

### API-073 — Workflow Get / Progress
- **Methods:** `GET /workflows/:id`, `GET /workflows/:id/progress`  
- **Auth:** Yes  

### API-074 — Workflow Step/Next/Back/Sync/Complete
- **Methods:** `POST …/step|next|back|sync|complete`  
- **Auth:** Yes (owner)

### API-085 — Host Analytics
- **Method/Endpoint:** `GET /analytics/host`  
- **Auth:** Yes  

### API-086 — Transactions CSV
- **Method/Endpoint:** `GET /analytics/host/transactions.csv`  
- **Auth:** Yes  

### API-087 — Host Payouts
- **Method/Endpoint:** `GET /host/payouts`  
- **Auth:** Yes + `is_host`  

### API-088 — Stripe Onboard
- **Method/Endpoint:** `POST /host/stripe/onboard`  
- **Auth:** Yes + `is_host`  

### API-089 — Public Host Profile
- **Method/Endpoint:** `GET /hosts/:id`  
- **Auth:** No  

### API-090 — Platform Settings
- **Methods:** `GET /extras/platform` (optionalAuth), `PUT /extras/platform` (soft-admin)  

### API-091X — Cohost List
- **Method/Endpoint:** `GET /extras/cohost-invites`  
- **Auth:** Yes  

### API-092X — Cohost Create
- **Method/Endpoint:** `POST /extras/cohost-invites`  
- **Auth:** Yes  

### API-093X — Gift Cards Create
- **Method/Endpoint:** `POST /extras/gift-cards`  
- **Auth:** Yes  

### API-094X — Gift Cards Mine
- **Method/Endpoint:** `GET /extras/gift-cards/mine`  
- **Auth:** Yes  

### API-095X — Refer Get
- **Method/Endpoint:** `GET /extras/refer`  
- **Auth:** Yes  

### API-096X — Refer Hit
- **Method/Endpoint:** `POST /extras/refer/hit`  
- **Auth:** No  

### API-150 — Media Sign / Upload / Get
- **Methods:** `POST /media/sign`, `PUT|POST /media/upload`, `GET /media/files/:key`  
- **Auth:** sign/upload Yes; get public  

### API-160 — Demo Guide
- **Method/Endpoint:** `GET /demo/guide`  
- **Auth:** No  

### API-200 — Dev Force Complete
- **Method/Endpoint:** `POST /dev/bookings/:id/force-complete`  
- **Auth:** Yes; non-production only  

### API-201 — Dev Backdate Stay
- **Method/Endpoint:** `POST /dev/bookings/:id/backdate-stay`  
- **Auth:** Yes; non-production only  

**Typical error shape:** `{ ok: false, error, code? }` with HTTP 400/403/404/409/502/500 as mapped by booking error helpers.

---

# 12. Authentication & Authorization

## 12.1 Login / Signup

- Register and login as in FR-001/FR-002  
- Passwords hashed with bcrypt (cost **10**)  
- JWT signed with `STAYS_JWT_SECRET` (fallback `stays-dev-secret`), expiry **7 days**  
- Payload includes `{ id, email, full_name, is_host }`  

## 12.2 Session / Token Behavior

- Client stores JWT in `localStorage` (`stays_auth_token`)  
- Sent as `Authorization: Bearer <token>`  
- Middleware: `requireAuth` / `optionalAuth`  
- No refresh-token flow evidenced  

## 12.3 Role Permissions Summary

| Action | Guest | Host (owner) | Soft admin | System |
|--------|-------|--------------|------------|--------|
| Search / view published | ✓ | ✓ | ✓ | — |
| Book | ✓ | ✓ (not own) | ✓ | — |
| Approve/reject | — | ✓ | — | expire |
| Manage listing | — | ✓ | — | — |
| Platform settings PUT | — | — | ✓ | — |
| Pay | ✓ (own) | — | — | webhook |

Authorization is **per-route** (guest_id / host_id / is_host / is_admin), not a global RBAC middleware.

## 12.4 Protected Routes (Frontend)

- Soft gate (login link): trips, wishlist, messages, notifications, profile, settings, wizard  
- Hard navigate to login: profile edit  
- `RequireHost`: dashboard, calendar, reservations, host booking detail, earnings  

---

# 13. Validation & Error Handling

## 13.1 Input Validation

- Auth: email uniqueness, password change requires current password  
- Booking: dates, guests, nights, stay rules codes  
- Decline reason enum  
- Message body moderation helper  

## 13.2 Business Validation

- Availability conflicts, soft-lock conflicts, IB eligibility, verified guest, self-book, session capacity, service area  

## 13.3 API Errors

- `BookingEngineError` / `BookingValidationError` mapped to HTTP  
- Codes include `NOT_FOUND`, `FORBIDDEN`, `DATE_CONFLICT`, `GUEST_NOT_VERIFIED`, `PAYMENT_NOT_ALLOWED`, `TERMINAL_STATE`, `STRIPE_REFUND_FAILED`, `HOST_STRIPE_*`  
- Global handler: 500 `{ ok: false, error: 'Server error' }`  

## 13.4 UI Errors

- Toast / inline errors from API `error` messages  
- Demo payment modal validates card shape client-side  

## 13.5 Database Errors

- Unique violations (email, share tokens, payment_intent unique partial indexes) surface as failed requests — specific mapping **TBD** per endpoint  

---

# 14. Non-Functional Requirements

Only evidenced values; others **TBD**.

| Category | Requirement | Evidence | Value / Note |
|----------|-------------|----------|--------------|
| Performance | API response time SLO | — | **TBD** |
| Performance | Soft-lock TTL | `bookingLocks.ts` | 15 minutes |
| Performance | Timeout sweep interval | `index.ts` | 60s |
| Performance | iCal fetch timeout | `ical.ts` | 15s |
| Performance | iCal sync interval | `index.ts` | 1h |
| Performance | JSON body limit | `index.ts` | 4mb |
| Security | JWT expiry | `auth.ts` | 7d |
| Security | Password hash | `auth.ts` | bcrypt cost 10 |
| Security | CORS | `index.ts` | `origin: true`, credentials true |
| Security | Message rate limit | `messageService.ts` | 20/min/user |
| Reliability | Booking timeout defaults | platform settings | approval 24h; payment 30m |
| Scalability | Horizontal scaling design | — | **TBD** (in-memory rate limit not shared) |
| Availability | Uptime SLO | — | **TBD** |
| Maintainability | Schema applied on boot | `ensureDatabaseReady` | Yes |
| Usability | i18n | LocaleContext | fa/en |
| Accessibility | WCAG target | — | **TBD** |
| Compatibility | Supported browsers | — | **TBD** |
| Compatibility | Ports | vite/env | UI 3024, API 4013 |

---

# 15. Security Requirements

| ID | Requirement | Evidence |
|----|-------------|----------|
| SEC-001 | Authenticate mutating booking/wishlist/message routes with JWT | `requireAuth` |
| SEC-002 | Authorize listing mutations to owning host | listings routes |
| SEC-003 | Authorize booking actions to guest or listing host | bookings routes |
| SEC-004 | Hash passwords with bcrypt | auth routes |
| SEC-005 | Soft-deactivate accounts | `deactivated_at` |
| SEC-006 | Stripe webhook signature verification | stripe webhook route |
| SEC-007 | iCal export protected by token query | export.ics |
| SEC-008 | Demo verification must not be treated as real KYC | `/auth/verify` |
| SEC-009 | Media upload requires auth for sign/upload | media routes |
| SEC-010 | Open CORS with credentials — assessment posture; production hardening **TBD** | `cors({ origin: true })` |

Sensitive data: password hashes, JWT secret, Stripe keys in env — never commit secrets (`.env.example` placeholders only).

---

# 16. Testing Requirements

## 16.1 Existing Tests

| Type | Status | Path / Script |
|------|--------|---------------|
| Unit Tests | **None** | — |
| Frontend Tests | **None** | No test script in `04-mf-stays` |
| E2E Tests | **None** | — |
| Integration Tests | **Two Node scripts** | `scripts/integrationTest.js`, `scripts/workflowSyncTest.js` |
| DB fixture reset | Helper | `npm run db:reset-test` |

### Integration: `test:integration`

Health → (optional workflow) → `demo_guest` books non-instant home → expects pending approval → host approve → expects confirmed; optional flow_orchestrator assertions.

### Integration: `test:workflow-sync`

`demo_host` starts home workflow → asserts orchestrator `stays.host.become.v1` ACTIVE.

## 16.2 Requirement → Test Mapping (evidenced)

| Requirement | Test |
|-------------|------|
| FR-050 / FR-060 (RTB approve path) | `integrationTest.js` (partial; legacy status names may appear in assertions) |
| FR-150 workflow sync | `workflowSyncTest.js` (requires orchestrator URL) |
| Most FRs | **No automated test** |

---

# 17. Traceability Matrix

See companion file: [`requirements-traceability-matrix.md`](./requirements-traceability-matrix.md).

Summary excerpt:

| Requirement ID | Feature | API | Database Entity | Test |
| -------------- | ------- | --- | --------------- | ---- |
| FR-001 | Registration | API-001 | users | — |
| FR-002 | Login | API-002 | users | — |
| FR-050 | Create stay booking | API-050, API-051 | bookings, listings, booking_locks | integrationTest (partial) |
| FR-060 | Host approve | API-060 | bookings | integrationTest (partial) |
| FR-070 | Instant Book | API-035, API-090 | listings, platform_settings | — |
| FR-080 | Payment | API-080, API-081 | payments, refunds, bookings | — |
| FR-091 | Cancel | API-090C, API-091 | bookings, refunds? | — |
| FR-100 | Reviews | API-100–API-105 | reviews, guest_reviews, listings (denorm) | — |
| FR-110 | Wishlist | API-110–API-118 | wishlist_collections, wishlist_collection_items | — |
| FR-120 | Messaging | API-120–API-128 | messages, message_typing | — |
| FR-140 | Notifications | API-140–API-142 | notifications | — |
| FR-150 | Host wizard | API-070–API-074 | workflow_sessions, listings | workflowSyncTest (partial) |

---

# 18. Known Gaps / TBD

1. **`draft` / `request_submitted` largely unused** in create paths; FSM still accepts them.  
2. **Checkout + Stripe:** instant checkout can mark paid without PaymentIntent; request checkout “authorized” may be label-only.  
3. **Experience bookings** confirm without stay payment FSM.  
4. **FE Instant Book:** checkout hardcodes `globalEnabled=true` vs platform setting.  
5. **Route mismatch (mitigated):** UI detail route is `/listing/:id`; `/listings/:id` now redirects (App.tsx). Prefer singular links.  
6. **Host fee display ~3%** in wizard vs **~12%** server fee — contradiction.  
7. **Manual check-in/out UI** not shipped; APIs + sweeps only.  
8. **Review eligibility** may bypass FSM with raw SQL complete.  
9. **Account Payments** settings placeholder.  
10. **Cohost / gift / refer** demo-style; no full ACL/ledger.  
11. **Verification** is demo flags only.  
12. **Notifications** prefs for email/sms without delivery providers.  
13. **No unit/E2E suite**; integration scripts limited and may use legacy status naming.  
14. **Admin** requires explicit `is_admin`; no full moderation console.  
15. **NFR SLOs** (latency, browsers, uptime, a11y) **TBD**.  
16. **In-memory message rate limit** not multi-instance safe.  
17. **Map docs** may still say Mapbox GL; product uses Leaflet.  
18. **Payment settings / production Stripe Elements** not on frontend.  
19. **No Cache / Queue / WebSocket / GraphQL** layers in Stays runtime (§20.1).  
20. **Logging** is console-only; no ELK/CloudWatch/Sentry (§20.5).  
21. **Infrastructure sizing, bandwidth, load SLOs, k6/JMeter** are **TBD** (§20.6–§20.7).  
22. **Login brute-force protection / helmet/CSP** not evidenced (§20.4.4).  
23. **JWT refresh tokens / OTP / OAuth** not implemented (§20.4.1).  
24. **Root `schema.sql` dump may lag** documented/boot reforms — prefer `documented/schema.sql` + `reforms_v1.sql` when they disagree.

---

# 19. SRS Quality Check

| Check | Result |
|-------|--------|
| Every FR has description + IDs | Pass (FR-001+) |
| No invented API endpoints | Pass — inventory from `src/routes/*` + `index.ts` |
| No invented DB tables | Pass — effective tables from schema + reforms (§10) |
| Features marked Partial/TBD when incomplete | Pass — Coverage + §18 |
| FE/BE differences called out | Pass — IB global, fee %, routes, checkout/Stripe |
| Booking statuses match FSM + DB CHECK | Pass |
| Payment demo vs Stripe explicit | Pass |
| Tests only listed if present | Pass |
| NFR numeric claims only when evidenced | Pass; others TBD |
| No new feature proposals presented as requirements | Pass |
| §20 architecture items without evidence marked Not Implemented / TBD | Pass |
| Schema reforms (payments, calendar days, members) reflected | Pass — §10 / §20.2 (v1.2) |

---

# 20. Technical Architecture Supplement

> **PRD vs SRS:** `PRODUCT_DOCS.md` = *what*. This section = *how the current Stays assessment stack is structured*.  
> **As-built** = verified in code/schema. **Proposed / TBD** = not shipped; do not treat as requirements.

Cross-references: §2 (overview), §10–§11 (data/API), §12–§15 (auth/security/NFR), [`ERD.md`](./ERD.md), [`TECHNICAL_DOCS.md`](./TECHNICAL_DOCS.md).

### As-built vs proposed (quick map)

| Concern | As-built | Proposed / TBD (not shipped) |
|---------|----------|------------------------------|
| Frontend / Backend / DB | React SPA + Express + PostgreSQL | — |
| Cache (Redis) | **Not Implemented** | Optional for sessions/search |
| Object storage / CDN | Local `/media` + map tiles | S3/CDN for listing photos |
| WebSocket / Queue | HTTP poll + in-process timers | WS/SSE chat; job queue for sweeps |
| Monitoring | `console` + `GET /health` | Prometheus / Grafana / Sentry |
| Load SLO | **TBD** | e.g. p95 &lt; 3s if product defines it |

---

## 20.1 High-Level Architecture

### 20.1.1 Architecture diagram (as-built)

```text
┌──────────────────────────┐
│  Browser (Guest / Host)  │
│  React SPA  :3024        │
│  base path /stays/       │
└────────────┬─────────────┘
             │ HTTP/JSON
             │ (Vite proxy /api → :4013)
             ▼
┌──────────────────────────┐     optional
│  Stays API  :4013        │◄──────────── Gateway :4000
│  Express REST            │              /api/v1/stays
│  JWT auth (local)        │
│  Booking FSM + sweeps    │
└────────────┬─────────────┘
             │ SQL (pg)
             ▼
┌──────────────────────────┐
│  PostgreSQL              │
│  DB: stays_assessment    │
│  Schema: stays           │
└──────────────────────────┘

Optional / external (env-gated):
  • Stripe API + webhooks (payments / Connect)
  • Mapbox Geocoding (destinations / scripts)
  • Flow Orchestrator DB (Studio visualization only)
  • Leaflet/CARTO tiles (map display; CDN tiles, not app-owned CDN)

NOT present in Stays runtime:
  • Dedicated Cache layer (Redis)     — Not Implemented
  • Production object storage / CDN   — Demo local media only
  • WebSocket / message queue         — Not Implemented (HTTP poll + timers)
  • Platform SSO/IAM as Stays auth    — Not used by this service
```

### 20.1.2 Components (simple explanation)

| Layer | Present? | Technology | Role in plain language |
|-------|----------|------------|------------------------|
| **Frontend** | Yes | React 18 + Vite + TS (`04-mf-stays`) | Screens for guest/host; calls REST API |
| **Backend** | Yes | Node.js Express TS (`04-stays`) | Auth, search, booking FSM, payments, reviews, messages |
| **Database** | Yes | PostgreSQL schema `stays` | Users, listings, calendar days, bookings, payments, … |
| **Cache** | **No** | — | No Redis/Memcached in Stays API |
| **Storage** | Partial | Signed local `/media` | Not production object store |
| **CDN** | Partial | CARTO/Leaflet tiles | Map tiles only |
| **Queue** | **No** | — | Sweeps run in-process (60s / 1h timers) |
| **WebSocket** | **No** | — | Messaging = HTTP polling |

### 20.1.3 Inter-service communication

| From → To | Protocol | Purpose |
|-----------|----------|---------|
| Browser → Stays API | **HTTP/JSON** REST | All product operations |
| Browser → Vite | HTTP | SPA + `/api` proxy in dev |
| Gateway → Stays API | HTTP proxy | Optional monorepo entry |
| Stays API → PostgreSQL | TCP/SQL (`pg`) | Persistence |
| Stays API → Stripe | HTTPS | Optional PaymentIntents / Connect / refunds |
| Stripe → Stays API | HTTPS webhook | `POST /webhooks/stripe` |
| Stays API → Mapbox | HTTPS | Optional geocoding |
| Stays API → Flow DB | SQL (optional) | Studio subject sync |
| Realtime chat | — | **Not Implemented** (no WS/SSE/queue) |

### 20.1.4 Messaging “realtime” note

Chat/typing is **HTTP poll-based**. Clients call `GET/POST /messages/*` on an interval. See FR-120–FR-122, §9.

---

## 20.2 Database Schema (as-built)

**Sources:** boot `schema.sql` + `reforms_v1.sql` · documented model · root dump `schema.sql`  
**Detail:** §10 and `ERD.md` (prefer documented model when dump lags)

### 20.2.1 Main tables (entity summary)

| Table | Purpose | PK | Important FKs |
|-------|---------|----|---------------|
| `users` | Accounts | `id` | — |
| `listings` | Offers (home/experience/service) | `id` | `host_id`→`users` |
| `listing_calendar_days` | Day inventory / price / IB flags | `(listing_id, day)` | `listing_id` |
| `listing_sessions` | Timed inventory | `id` | `listing_id` |
| `listing_members` | Host/cohost on a listing | `id` | `listing_id`, `user_id` |
| `bookings` | Reservations | `id` | listing/guest **RESTRICT** |
| `booking_locks` | Soft date holds | `id` | listing, guest |
| `payments` | Capture ledger | `id` | `booking_id` RESTRICT |
| `refunds` | Refund ledger | `id` | payment + booking RESTRICT |
| `payouts` | Host payout ledger | `id` | host; optional booking/payment |
| `preapprovals` | Host offers | `id` | listing/host/guest |
| `reviews` / `guest_reviews` | Two-way reviews | `id` | `booking_id` UNIQUE RESTRICT |
| `wishlist_collections` (+ items) | Saved lists | `id` / composite | user, listing |
| `messages` / `message_typing` | Threads | `id` / composite | listing + users |
| `notifications` | In-app inbox | `id` | `user_id` |
| `workflow_sessions` | Host wizard | `workflow_id` | `user_id`, `listing_id?` |
| `flow_process_registry` | Studio bridge | UUID | **no FK** |
| `platform_settings` | KV config | `key` | — |
| `cohost_invites` | Invites | `id` | host + listing-scoped |
| `gift_cards` | Demo gifts | `id` | `user_id?` |
| `listing_views` | View analytics | `id` | listing, viewer? |

**Removed:** flat `wishlists`.

Field-type families: `INTEGER`/`BIGINT` (ids, Toman amounts), `VARCHAR`, `TEXT`, `BOOLEAN`, `TIMESTAMPTZ`/`DATE`, `JSONB`, `UUID`, `NUMERIC`, `CHAR(3)` currency.

### 20.2.2 Indexes that exist (search / ops)

| Area | Indexes (examples) |
|------|-------------------|
| Listing search | city, geo, price, types, GIN(`amenities`), partial status/IB |
| Calendar | PK `(listing_id, day)` |
| Bookings | listing+dates, guest+status; **EXCLUDE** stay overlap for holding statuses |
| Payments / refunds | booking_id; unique partial provider ids |
| Messages / notifications | thread order; unread; payload expressions |
| Users | unique email; unique partial username / refer_code / stripe_account_id |

**Proposed indexes beyond schema:** none required by this SRS.

---

## 20.3 API Protocols & Endpoints

### 20.3.1 Protocol choice

| Protocol | Status |
|----------|--------|
| **REST over HTTP** (`/api/v1/stays/...`) | **Implemented** |
| GraphQL | **Not Implemented** |
| WebSocket / SSE | **Not Implemented** |
| Message-queue APIs | **Not Implemented** |

Base URL (local): `http://127.0.0.1:4013/api/v1/stays`  
UI base: `http://localhost:3024/stays/` (detail route **`/listing/:id`**, singular).

### 20.3.2 Request / response envelope

**Success (typical):**
```json
{ "ok": true, "data": { } }
```

**Error (typical):**
```json
{ "ok": false, "error": "human-readable message", "code": "OPTIONAL_MACHINE_CODE" }
```

**Auth header:**
```http
Authorization: Bearer <jwt>
```

### 20.3.3 Sample contracts (as-built)

**Login — `POST /auth/login`**
```json
// Request
{ "login": "guest@stays.demo", "password": "••••••" }
// Response 200
{ "ok": true, "data": { "token": "<jwt>", "user": { "id": 1, "email": "...", "full_name": "...", "is_host": false } } }
```

**Get listing — `GET /listings/:id`**
```json
// Response 200
{ "ok": true, "data": { "id": 4, "title": "...", "price_per_night": 220, "listing_status": "published", "offering_type": "home" } }
```

**Create stay booking — `POST /bookings`** (auth)
```json
// Request (shape varies by offering; stay uses check_in/check_out/guests/listing_id)
{ "listing_id": 4, "check_in": "2026-08-20", "check_out": "2026-08-22", "guests": 2 }
// Success → { "ok": true, "data": { "id": ..., "status": "..." } }
// Conflict → 409 { "ok": false, "error": "...", "code": "DATE_CONFLICT" }
```

Full inventory: **§11** (API-001 …). Groups: `/auth`, `/listings`, `/bookings`, `/reviews`, `/wishlist`, `/messages`, `/notifications`, `/workflows`, `/hosts`, `/preapprovals`, `/analytics`, `/host`, `/extras`, `/media`, `/demo`, `/dev`, `/webhooks/stripe`.

### 20.3.4 HTTP status codes (as used)

| Code | Meaning | Typical cause |
|------|---------|---------------|
| **200** | OK | Successful action |
| **201** | Created | Listing/session/draft create |
| **400** | Bad request / business validation | Missing fields, stay rules |
| **401** | Unauthorized | Missing/invalid JWT |
| **403** | Forbidden | Not owner/host; deactivated |
| **404** | Not found | Unknown listing/booking |
| **409** | Conflict | Date/soft-lock conflict |
| **502** | Upstream failure | Stripe failure mapping |
| **500** | Server error | Unhandled → `{ ok:false, error:"Server error" }` |

### 20.3.5 Realtime / chat protocol

| Concern | As-built |
|---------|----------|
| Transport | HTTP only |
| Inbox/thread | `GET /messages/inbox`, `GET /messages/listing/:id` |
| Send / typing / read | REST endpoints; typing stored in `message_typing` |
| Connection lifecycle | No socket; UI polling |

---

## 20.4 Authentication, Authorization & Security

### 20.4.1 Identity methods

| Method | Status | Evidence |
|--------|--------|----------|
| **JWT** (Bearer) | Implemented | `middleware/auth.ts`, expiry **7d** |
| Email/username + password | Implemented | `/auth/register`, `/auth/login` |
| Password hashing **bcrypt** | Implemented | cost **10** |
| Refresh tokens | **Not Implemented** | Re-login after expiry |
| OTP (SMS/email) | **Not Implemented** | `/auth/verify` flips flags only |
| OAuth / social login | **Not Implemented** | — |
| Platform SSO/IAM | **Not used** by Stays | Other monorepo apps only |

### 20.4.2 Token validity & refresh

- Access JWT **`expiresIn: '7d'`**  
- Browser `localStorage` key `stays_auth_token`  
- **No refresh-token endpoint**  
- Secret: `STAYS_JWT_SECRET` (dev fallback `stays-dev-secret`)

### 20.4.3 Access control (RBAC-like)

Not a formal RBAC engine. Effective roles:

| Role | How determined | Controls |
|------|----------------|----------|
| Guest | Authenticated JWT | Own trips, wishlist, messages, pay |
| Host | `users.is_host` (+ listing membership) | Own listings, calendar, approve/reject |
| Soft admin | `users.is_admin` | `PUT /extras/platform` |
| System | Background sweeps | Expiry, lifecycle, iCal |

Checks are **per-route** (`guest_id` / host / `canManageListing`). UI: `RequireHost` + view-mode chrome.

### 20.4.4 Common attack protections

| Threat | Current posture | Verdict |
|--------|-----------------|---------|
| **SQL Injection** | Parameterized `pg` queries | Mitigated on normal paths |
| **XSS** | React escaping; message moderation helper | Partial — no CSP/helmet evidenced |
| **CSRF** | Bearer header (not cookie session) | Partial — permissive CORS `origin: true` |
| **Brute-force (login)** | No login rate limit evidenced | **Gap / TBD** |
| **Message spam** | 20 msgs / 60s / user (in-memory) | Partial (single instance) |
| **Stripe webhook** | Signature verify when configured | Implemented when Stripe on |

---

## 20.5 Error Handling & Logging

### 20.5.1 API error behavior

Validation/business failures → codes in §20.3.4 + `{ ok, error, code? }`. Uncaught → **500** + generic client message; details on server console.

### 20.5.2 Where errors/logs are stored

| Sink | Status |
|------|--------|
| stdout/stderr (`console.*`) | **Implemented** |
| Log files / ELK / CloudWatch / Sentry | **Not Implemented** |

### 20.5.3 Using errors for improvement

| Practice | Status |
|----------|--------|
| Aggregated alerting / correlation IDs / dashboards | **Not Implemented** / **TBD** |
| Manual console review in assessment runs | Practical default for this sandbox |

---

## 20.6 Infrastructure Requirements

Values are **as-built local sandbox** unless marked TBD. Production sizing is **out of scope** unless product owners define it.

| Requirement | As-built |
|-------------|---------|
| Runtime | Node.js (API + Vite UI); PostgreSQL **16** (sandbox dump) |
| OS | Dev: Windows/macOS/Linux; containers Linux in monorepo sandbox |
| Ports | UI **3024**, API **4013**, optional Gateway **4000**, Postgres (sandbox often **5433**) |
| Min CPU / RAM / disk / bandwidth | **TBD** for production; local demo runs on a single developer machine |
| Health | `GET /health` |
| Monitoring (Prometheus/Grafana/Sentry) | **Not Implemented** for Stays |

---

## 20.7 Performance Under Load

| Item | Status | Notes |
|------|--------|-------|
| Response-time SLO (e.g. &lt; 3s) | **TBD** | Not a hard coded requirement |
| Concurrent user / RPS target | **TBD** | — |
| Load tools in repo (k6, JMeter) | **Not present** for Stays | **Proposed** if SLOs are defined |
| Automated perf suite | **Not Implemented** | Functional scripts only: `test:integration`, `test:workflow-sync` |
| Ops timings (not load SLOs) | Implemented | Soft-lock 15m; sweeps 60s; iCal 1h; JSON body 4mb |

This SRS does **not** invent numeric SLOs. If owners set a goal (e.g. search/detail p95 &lt; 3s), add it here as **Proposed** and cover with k6/JMeter.

---

## Document Control

| Item | Value |
|------|-------|
| Maintained in | Git repo root `SRS.md` |
| Companion | `requirements-traceability-matrix.md`, `ERD.md` |
| PDF export | `SRS.pdf` (regenerate after SRS edits) |
| Related | `PRODUCT_DOCS.md` (PRD-like), `TECHNICAL_DOCS.md` (engineer deep-dive) |

**End of SRS**
