# Stays (Sabat) — Product Documentation

> Based on the current UI + API behavior in the repo (not the original product spec alone). Claims that could not be confirmed are marked **UNCERTAIN**.
>
> Product name in UI: **ساباط / Sabat**. App URL: `/stays/`.

---

## 1. Product summary

Sabat is an Airbnb-like assessment sandbox for three offering types:

1. **Homes** — overnight stays with calendars and check-in/out  
2. **Experiences** — timed sessions with capacity  
3. **Services** — on-site service packages with guest address / service area  

Guests discover and book; hosts publish listings, manage calendars/reservations, and earn (demo or Stripe Connect when configured). Auth, messaging, wishlists, reviews, and notifications are built into the stays app.

**Audience for this build:** demo.

---

## 2. Features by user type

Status key: **Done** = usable end-to-end in current UI+API · **Partial** = present but incomplete, demo-only, or inconsistently wired · **Planned** = placeholder / not shipped.

### 2.1 Guest

| Feature | State | How it works (user view) |
|---------|--------|---------------------------|
| Register / login | Done | Email or username + password; JWT kept in browser (`stays_auth_token`) |
| Guest / Host view switcher | Done (demo UX) | Header toggles chrome without logging out; host routes still need `is_host` |
| Discover homes / experiences / services | Done | Home page tabs + destination chips + discovery rails |
| Search + filters | Done | `/search` — filters, quick filters, price histogram; map for homes |
| Destination suggest | Done | City catalog; Mapbox geocoding if `VITE_MAPBOX_TOKEN` set |
| Listing detail + photo tour | Done | Gallery, amenities, rules, host card, reviews, map (privacy circle) |
| Wishlist heart + collections | Done | Save listings; named collections; share link via token |
| Soft-lock dates (homes) | Done | While picking dates on detail, dates are temporarily held |
| Book a home | Done | Detail → `/checkout` → confirm; Instant Book may confirm immediately, else pay later |
| Book an experience | Done | Session picker + guests → book on detail → `/trips` (no checkout page) |
| Book a service | Done | Package + address + time slot → book → `/trips` (often awaiting host) |
| Trips list + booking detail | Done | Upcoming / past / cancelled; pay, cancel, change request, review |
| Demo payment | Done | Card UI / modal; without Stripe keys, server marks paid immediately |
| Real card charges | Partial | Requires Stripe env; otherwise always demo |
| Cancel + refund preview | Done | Policy-aware preview then cancel |
| Trip date change request | Done | Preview + request on booking detail |
| Self check-in instructions | Done | Shown for homes after check-in time (access instructions) |
| Messages (inquiry + booking) | Done | Inbox + thread; typing; read; image attach (size-limited) |
| Notifications | Done | Tabs (all / bookings / messages / payments / calendar); mark read; deep links |
| Reviews (guest → stay) | Done | Multi-category form when eligible; private feedback; reveal timing |
| Profile + account settings | Done | Personal info, login/security, privacy, notification prefs, languages |
| Payments settings | Planned | Explicit “coming soon” placeholder |
| Email / phone / identity verify | Partial | Demo `verify` API flips flags — no real OTP/KYC |
| Help / gift cards | Partial | Pages exist; gift cards are demo extras |
| Account deactivate | Done | Soft deactivate via API / settings path |

### 2.2 Host

| Feature | State | How it works (user view) |
|---------|--------|---------------------------|
| Become a host / new listing wizard | Done | `/host/new-listing` — home vs experience vs service step flows |
| Drafts + publish | Done | Local draft + workflow API; publish sets host flag |
| Demo fill / demo mode banner | Done | `HOST_WIZARD_DEMO_MODE = true` — demo content helpers |
| Host dashboard | Done | Listings, drafts, pending snapshot, earnings estimate, reviews |
| Instant Book toggle (listing + platform) | Done | Per listing; platform IB for demo-admin emails |
| Host calendar | Done | Price override, block nights, selective IB dates, stay rules |
| iCal import / sync / export | Done | External calendar pull + export feed/token |
| Reservations inbox | Done | Approve / reject / respond with deadline countdown |
| Host booking detail | Done | Guest review, message link, cancel, status |
| Experience sessions management | Done | Create/list sessions (API + host pages/reservations) |
| Preapproval from messages | Done | Host offers dates/price to an inquiring guest |
| Analytics panel + CSV | Done | Host analytics UI + transactions export |
| Earnings + Stripe Connect onboard | Partial | Payouts page + onboard CTA; needs Stripe keys for real Connect |
| Public host profile | Done | `/host/:id` |
| Trust / verification checklist UI | Partial | UI present; verification is demo flags |
| Cohost invites | Partial | Page + API; demo-style |
| Refer-a-host | Partial | Referral code + hit endpoint; demo-style |
| Host → guest reviews | Done | Form when eligible after stay |
| Host reply to listing reviews | Done | Reply from dashboard / review surfaces |
| Manual check-in/out buttons | Planned / unused | API exists; UI component `BookingLifecycleActions` is not mounted on any page — lifecycle is mostly automatic sweeps |

### 2.3 Admin / platform (limited)

| Feature | State | Notes |
|---------|--------|-------|
| Platform settings (IB, booking rules) | Partial | `PUT /extras/platform` for soft-admin users |
| Review moderation | Partial | API + admin-ish checks; not a full moderation console |
| Dev force-complete / backdate | Done (non-prod) | `/dev/...` only when `NODE_ENV !== 'production'` |

---

## 3. Offering types

Field: `listing.offering_type` ∈ `home` | `experience` | `service`.

| Aspect | Home | Experience | Service |
|--------|------|------------|---------|
| What guest buys | Nights | Spots on a timed session | A service package at a time/address |
| Search map | Yes (when type is home / unset) | No | No |
| Booking widget | `BookingWidget` | `ExperienceBookingWidget` | `ServiceBookingWidget` |
| Checkout page | Yes (`/checkout`) | No — book on detail | No — book on detail |
| Inventory | Night calendar, soft locks, blocked dates, IB nights | `listing_sessions` capacity | Sessions + `service_types` + guest address |
| Pricing model (typical) | Per night + cleaning + fees/discounts | Per person × guests | Flat / package from `service_types` |
| Guest fee in UI/API | Quote + ~12% service fee on server | Client shows 12% fee | Client shows 12% fee |
| Wizard steps | intro → place → capacity → content → pricing → review | intro → offering → category → activity → location → notes → photos → pricing → review | Same shape as experience |
| Min photos (home wizard) | 3 (`PHOTOS_MIN_COUNT`) | Photos step in flow | Photos step in flow |
| Stay lifecycle | Check-in / check-out / complete (auto sweep + APIs) | Session attendance / booking statuses | Similar to experience + address |

---

## 4. Booking lifecycle

### 4.1 Modes guests see

- **Instant Book** — if the listing (and platform) allow it, payment/confirm can finish without host approval.
- **Request to book** — guest submits → host approves → guest pays within the payment deadline → confirmed.

Statuses shown in the UI (plus legacy aliases):  
`draft`, `request_submitted`, `waiting_for_host_approval`, `waiting_for_payment`, `confirmed`, `checked_in`, `checked_out`, `completed`, cancel/decline/expire/refund variants.

Default timeouts (platform settings seed): host approval **24 hours**, payment **30 minutes**. Expired requests free inventory.

### 4.2 Guest journey

**Home**

1. Search or open a listing → pick dates/guests (soft lock may hold dates).  
2. Continue to checkout → refresh quote, agree to policies, optional demo verification.  
3. Confirm → Instant Book may land as `confirmed`; otherwise `waiting_for_host_approval` or `waiting_for_payment`.  
4. Pay from trips/detail via demo payment modal if still unpaid.  
5. After stay start: self check-in card (homes).  
6. After completion eligibility: leave a review.  
7. Can cancel (with refund preview) or request a date change.

**Experience / service**

1. On listing detail, choose session (and for service: package + address).  
2. Book → redirected to trips (service often waits for host).  
3. Pay / wait / cancel / review as status allows.

### 4.3 Host journey

1. See pending requests on **Reservations** with countdown.  
2. Approve → guest must pay; decline → declined (dates unlock).  
3. Confirmed stays appear in current/upcoming; calendar blocks inventory.  
4. Check-in/out/complete advance via **automatic** server sweeps based on stay schedule (manual buttons not exposed in UI).  
5. After stay, host can review the guest; reply to public reviews.  
6. Optional: preapprove an inquiring guest from Messages; manage IB and blocked dates on Calendar.

### 4.4 Payments (product framing)

| Path | Guest experience | Production-ready? |
|------|------------------|-------------------|
| Demo pay (default local) | Fake card / “pay” → booking confirmed | No — demo only |
| Stripe PaymentIntent | Real PI + webhook when keys set | Partial — wired, env-dependent |
| Account “Payments” settings | Placeholder | No |
| Host Connect onboard | CTA on earnings | Partial — needs Stripe + Connect setup |
| Gift cards | Demo purchase/list | No |

---

## 5. i18n and currency

### 5.1 Languages

- **`fa` (default, RTL)** and **`en` (LTR)**  
- Stored in `localStorage` key `sabat_locale`  
- Sets `document` lang/dir  
- Jalali date display helpers when locale is Persian  

Account settings → Languages section; header locale control also available.

### 5.2 Currency

- Display codes: **IRR (Toman)**, **USD**, **EUR**  
- API amounts treated as **Toman**  
- FX for display is **fixed demo rates** (`usd: 90_000`, `eur: 98_000` toman per unit) — not live FX  
- Stored in `localStorage` key `sabat_currency`  

Stripe (when enabled) charges in `STRIPE_CURRENCY` (default `usd`), separate from Toman display.

---

## 6. Demo-only vs production-ready

| Area | Verdict | Detail |
|------|---------|--------|
| Auth | Assessment-ready | Local JWT; not platform SSO/IAM |
| Search / listing / book flows | Assessment-ready | Full guest happy paths for three offering types |
| Host wizard + calendar + reservations | Assessment-ready | Demo mode flag on by default |
| Messaging | Assessment-ready (poll) | Not realtime WebSocket |
| Reviews (double-blind style reveal) | Assessment-ready | Reveal/complete sweeps on timer |
| Wishlists + share | Assessment-ready | |
| Notifications | Assessment-ready | In-app only (prefs include email/sms flags; delivery not a full provider stack) |
| Payments | **Demo-first** | Demo pay without Stripe; Stripe path optional |
| Identity / phone / email verify | **Demo** | Flag flips via `/auth/verify` |
| Gift cards / cohost / refer | **Demo extras** | |
| Media upload | **Demo-style** | Signed local upload flow (not production CDN) |
| Flow Orchestrator / Studio | Optional viz | Booking still executes in stays-service |
| Map tiles | Ready for demo | Leaflet/CARTO; Mapbox only for geocoding token |

---

## 7. Main user-facing routes

Base: **`/stays`**.

| Path | Audience | Purpose |
|------|----------|---------|
| `/` | Guest | Discovery home |
| `/search` | Guest | Search results |
| `/listing/:id` | Guest | Detail + book widgets |
| `/listing/:id/photos` | Guest | Photo tour |
| `/checkout` | Guest | Home stay checkout |
| `/login`, `/signup` | All | Auth |
| `/trips`, `/trips/:id` | Guest | Trips |
| `/wishlist…` | Guest | Wishlists + shared |
| `/messages` | All | Messaging |
| `/notifications` | All | Notifications |
| `/profile…`, `/account-settings…` | All | Profile & settings |
| `/help`, `/gift-cards` | Guest | Help / demo cards |
| `/host/new-listing` | Hosting | Wizard |
| `/host/listings` | Host | Dashboard |
| `/host/listings/:id/calendar` | Host | Calendar |
| `/host/reservations` | Host | Reservations |
| `/host/bookings/:id` | Host | Booking detail |
| `/host/earnings` | Host | Earnings / Connect |
| `/host/:id` | Public | Host profile |
| `/host/refer`, `/host/cohost` | Host extras | Refer / cohost |

Unknown paths → feature placeholder page.

---

## 8. Demo accounts (product)

Password: **`stays-demo`**

| Account | Role |
|---------|------|
| `demo_guest` / `guest@stays.demo` | Guest |
| `demo_host` / `host@stays.demo` | Host with curated catalog |

---

## 9. Known product gaps / inconsistencies

- Host wizard shows **~3%** host service fee; booking/analytics server paths use **~12%** guest/platform fee — do not treat wizard earn preview as ledger truth.  
- Frontend README still says search map is Mapbox GL; product actually uses Leaflet.  
- Preapproval deep links that point at `/listings/:id` may not match the app route `/listing/:id` (**UNCERTAIN** breakage until clicked).  
- Manual stay lifecycle controls are not available in the shipped UI.  
- Account Payments section is intentionally unfinished.  
- This build is an **assessment sandbox** — production identity, payouts compliance, and realtime messaging are out of scope.

---

## 10. Related technical reference

For APIs, schema, FSM transitions, env vars, and local setup, see **`TECHNICAL_DOCS.md`**.
