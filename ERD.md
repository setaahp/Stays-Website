# Entity-Relationship Diagram (ERD) — Schema `stays`

**Source of truth:** [`schema.sql`](../schema.sql) (PostgreSQL 16 pg_dump)  
**Generated from:** root `schema.sql` only — no invented tables, columns, or FKs  
**Date:** 2026-08-08  

---

## 1. Summary report

| Metric | Count |
|--------|------:|
| Schema | `stays` |
| Tables | **21** |
| Foreign key constraints | **38** |
| Tables with **no** FK | **2** (`flow_process_registry`, `platform_settings`) |
| Composite primary keys | **3** (`wishlists`, `wishlist_collection_items`, `message_typing`) |
| Explicit N:M junction tables | **2** (`wishlists`, `wishlist_collection_items`) |
| 1:1 relationships (UNIQUE FK) | **2** (`reviews.booking_id`, `guest_reviews.booking_id`) |
| Self-referencing FK | **1** (`bookings.amends_booking_id` → `bookings.id`) |

### Artifact files

| File | Purpose |
|------|---------|
| [`docs/erd/stays-erd-overview.mmd`](docs/erd/stays-erd-overview.mmd) | Full relationship overview (all 21 tables + all FKs) |
| [`docs/erd/stays-erd-01-users-listings.mmd`](docs/erd/stays-erd-01-users-listings.mmd) | Domain: users, listings, sessions, views, workflows |
| [`docs/erd/stays-erd-02-bookings-reviews.mmd`](docs/erd/stays-erd-02-bookings-reviews.mmd) | Domain: bookings, locks, preapprovals, reviews |
| [`docs/erd/stays-erd-03-wishlist-messaging-extras.mmd`](docs/erd/stays-erd-03-wishlist-messaging-extras.mmd) | Domain: wishlist, messaging, notifications, payouts, extras |
| [`docs/erd/stays-erd-overview.png`](docs/erd/stays-erd-overview.png) | Rendered overview PNG |
| [`docs/erd/stays-erd-01-users-listings.png`](docs/erd/stays-erd-01-users-listings.png) | Domain 01 PNG |
| [`docs/erd/stays-erd-02-bookings-reviews.png`](docs/erd/stays-erd-02-bookings-reviews.png) | Domain 02 PNG |
| [`docs/erd/stays-erd-03-wishlist-messaging-extras.png`](docs/erd/stays-erd-03-wishlist-messaging-extras.png) | Domain 03 PNG |
| [`docs/erd/ERD.pdf`](docs/erd/ERD.pdf) | PDF bundle (docs + diagrams) |

---

## 2. ERD overview (Mermaid)

> Open this file in any Mermaid-capable viewer (GitHub, VS Code Mermaid, mermaid.live).  
> For the densest readable diagram of **all FK relationships**, use the overview `.mmd` file.

```mermaid
erDiagram
    users ||--o{ listings : "host_id"
    users ||--o{ bookings : "guest_id"
    listings ||--o{ bookings : "listing_id"
    listings ||--o{ listing_sessions : "listing_id"
    listing_sessions |o--o{ bookings : "session_id"
    bookings |o--o{ bookings : "amends_booking_id"
    listings ||--o{ booking_locks : "listing_id"
    users ||--o{ booking_locks : "guest_id"
    listings ||--o{ preapprovals : "listing_id"
    users ||--o{ preapprovals : "host_id"
    users ||--o{ preapprovals : "guest_id"
    booking_locks |o--o{ preapprovals : "lock_id"
    bookings ||--o| reviews : "booking_id"
    listings ||--o{ reviews : "listing_id"
    users ||--o{ reviews : "reviewer_id"
    bookings ||--o| guest_reviews : "booking_id"
    listings ||--o{ guest_reviews : "listing_id"
    users ||--o{ guest_reviews : "host_id"
    users ||--o{ guest_reviews : "guest_id"
    users ||--o{ wishlists : "user_id"
    listings ||--o{ wishlists : "listing_id"
    users ||--o{ wishlist_collections : "user_id"
    wishlist_collections ||--o{ wishlist_collection_items : "collection_id"
    listings ||--o{ wishlist_collection_items : "listing_id"
    listings ||--o{ messages : "listing_id"
    users ||--o{ messages : "sender_id"
    users ||--o{ messages : "recipient_id"
    listings ||--o{ message_typing : "listing_id"
    users ||--o{ message_typing : "user_id"
    users ||--o{ message_typing : "peer_id"
    users ||--o{ notifications : "user_id"
    users ||--o{ payouts : "host_id"
    users ||--o{ cohost_invites : "host_id"
    users |o--o{ gift_cards : "user_id"
    users |o--o{ listing_views : "viewer_id"
    listings ||--o{ listing_views : "listing_id"
    users ||--o{ workflow_sessions : "user_id"
    listings |o--o{ workflow_sessions : "listing_id"
    flow_process_registry {
        uuid flow_instance_id PK
    }
    platform_settings {
        varchar key PK
    }
```

**Standalone entities (present in dump, zero FOREIGN KEY):** `flow_process_registry`, `platform_settings`.

---

## 3. Important relationships (with cardinality)

| # | From | To | FK column(s) | Cardinality | ON DELETE |
|---|------|----|--------------|-------------|-----------|
| 1 | `listings` | `users` | `host_id` | **N:1** | CASCADE |
| 2 | `bookings` | `listings` | `listing_id` | **N:1** | CASCADE |
| 3 | `bookings` | `users` | `guest_id` | **N:1** | CASCADE |
| 4 | `bookings` | `listing_sessions` | `session_id` | **N:1** (optional) | SET NULL |
| 5 | `bookings` | `bookings` | `amends_booking_id` | **N:1** self (optional) | SET NULL |
| 6 | `listing_sessions` | `listings` | `listing_id` | **N:1** | CASCADE |
| 7 | `booking_locks` | `listings` | `listing_id` | **N:1** | CASCADE |
| 8 | `booking_locks` | `users` | `guest_id` | **N:1** | CASCADE |
| 9 | `preapprovals` | `listings` | `listing_id` | **N:1** | CASCADE |
| 10 | `preapprovals` | `users` | `host_id` | **N:1** | CASCADE |
| 11 | `preapprovals` | `users` | `guest_id` | **N:1** | CASCADE |
| 12 | `preapprovals` | `booking_locks` | `lock_id` | **N:1** (optional) | SET NULL |
| 13 | `reviews` | `bookings` | `booking_id` **UNIQUE** | **1:1** (optional side on reviews) | CASCADE |
| 14 | `reviews` | `listings` | `listing_id` | **N:1** | CASCADE |
| 15 | `reviews` | `users` | `reviewer_id` | **N:1** | CASCADE |
| 16 | `guest_reviews` | `bookings` | `booking_id` **UNIQUE** | **1:1** | CASCADE |
| 17 | `guest_reviews` | `listings` | `listing_id` | **N:1** | CASCADE |
| 18 | `guest_reviews` | `users` | `host_id` | **N:1** | CASCADE |
| 19 | `guest_reviews` | `users` | `guest_id` | **N:1** | CASCADE |
| 20 | `wishlists` | `users` + `listings` | composite PK | **N:M** junction | CASCADE / CASCADE |
| 21 | `wishlist_collections` | `users` | `user_id` | **N:1** | CASCADE |
| 22 | `wishlist_collection_items` | `collections` + `listings` | composite PK | **N:M** junction | CASCADE / CASCADE |
| 23 | `messages` | `listings` | `listing_id` | **N:1** | CASCADE |
| 24 | `messages` | `users` | `sender_id` | **N:1** | CASCADE |
| 25 | `messages` | `users` | `recipient_id` | **N:1** | CASCADE |
| 26 | `message_typing` | `listings` / `users` / `users` | composite PK | **N:1** ×3 | CASCADE |
| 27 | `notifications` | `users` | `user_id` | **N:1** | CASCADE |
| 28 | `payouts` | `users` | `host_id` | **N:1** | CASCADE |
| 29 | `cohost_invites` | `users` | `host_id` | **N:1** | CASCADE |
| 30 | `gift_cards` | `users` | `user_id` | **N:1** (optional) | SET NULL |
| 31 | `listing_views` | `listings` | `listing_id` | **N:1** | CASCADE |
| 32 | `listing_views` | `users` | `viewer_id` | **N:1** (optional) | SET NULL |
| 33 | `workflow_sessions` | `users` | `user_id` | **N:1** | CASCADE |
| 34 | `workflow_sessions` | `listings` | `listing_id` | **N:1** (optional) | SET NULL |

Logical N:M pairs (via junctions only — no other join tables in dump):

- **users ↔ listings** via `wishlists`
- **wishlist_collections ↔ listings** via `wishlist_collection_items`

---

## 4. Complete FK inventory (38) — sync checklist

Extracted verbatim from `ALTER TABLE … ADD CONSTRAINT … FOREIGN KEY` in `schema.sql`:

1. `booking_locks.guest_id` → `users.id`
2. `booking_locks.listing_id` → `listings.id`
3. `bookings.amends_booking_id` → `bookings.id`
4. `bookings.guest_id` → `users.id`
5. `bookings.listing_id` → `listings.id`
6. `bookings.session_id` → `listing_sessions.id`
7. `cohost_invites.host_id` → `users.id`
8. `gift_cards.user_id` → `users.id`
9. `guest_reviews.booking_id` → `bookings.id`
10. `guest_reviews.guest_id` → `users.id`
11. `guest_reviews.host_id` → `users.id`
12. `guest_reviews.listing_id` → `listings.id`
13. `listing_sessions.listing_id` → `listings.id`
14. `listing_views.listing_id` → `listings.id`
15. `listing_views.viewer_id` → `users.id`
16. `listings.host_id` → `users.id`
17. `message_typing.listing_id` → `listings.id`
18. `message_typing.peer_id` → `users.id`
19. `message_typing.user_id` → `users.id`
20. `messages.listing_id` → `listings.id`
21. `messages.recipient_id` → `users.id`
22. `messages.sender_id` → `users.id`
23. `notifications.user_id` → `users.id`
24. `payouts.host_id` → `users.id`
25. `preapprovals.guest_id` → `users.id`
26. `preapprovals.host_id` → `users.id`
27. `preapprovals.listing_id` → `listings.id`
28. `preapprovals.lock_id` → `booking_locks.id`
29. `reviews.booking_id` → `bookings.id`
30. `reviews.listing_id` → `listings.id`
31. `reviews.reviewer_id` → `users.id`
32. `wishlist_collection_items.collection_id` → `wishlist_collections.id`
33. `wishlist_collection_items.listing_id` → `listings.id`
34. `wishlist_collections.user_id` → `users.id`
35. `wishlists.listing_id` → `listings.id`
36. `wishlists.user_id` → `users.id`
37. `workflow_sessions.listing_id` → `listings.id`
38. `workflow_sessions.user_id` → `users.id`

---

## 5. Table catalog (all 21)

### 5.1 `stays.users`

| Column | Type | Null | Default | Notes |
|--------|------|------|---------|-------|
| id | integer | NO | nextval | **PK** |
| email | varchar(255) | NO | | **UNIQUE** |
| password_hash | varchar(255) | NO | | |
| full_name | varchar(255) | NO | | |
| avatar_url | text | YES | | |
| is_host | boolean | NO | false | |
| created_at | timestamptz | NO | now() | |
| email_verified | boolean | NO | false | |
| phone_verified | boolean | NO | false | |
| identity_verified | boolean | NO | false | |
| phone | varchar(40) | YES | | |
| username | varchar(80) | YES | | UNIQUE partial `lower(username)` |
| notification_prefs | jsonb | NO | `{sms,email,in_app}` | |
| refer_code | varchar(40) | YES | | UNIQUE partial |
| refer_success_count | integer | NO | 0 | |
| is_admin | boolean | NO | false | |
| preferred_first_name | varchar(255) | YES | | |
| residential_address | text | YES | | |
| mailing_address | text | YES | | |
| emergency_contact_name | varchar(255) | YES | | |
| emergency_contact_phone | varchar(40) | YES | | |
| show_read_receipts | boolean | NO | true | |
| deactivated_at | timestamptz | YES | | soft deactivate |
| profile_prompts | jsonb | NO | `{}` | |
| profile_intro | text | YES | | |
| travel_stamps | jsonb | NO | places array | |
| stripe_account_id | varchar(255) | YES | | UNIQUE partial |
| stripe_onboarding_status | varchar(40) | YES | | |

### 5.2 `stays.listings`

**PK:** `id` · **FK:** `host_id` → `users`  
**CHECKs:** `offering_type`, `listing_status`, `cancellation_policy`, `pricing_model`, price ≥ 0, stay bounds  

Key groups: identity/geo, pricing, capacity, amenities/photos JSONB, IB flags, calendar/iCal, stay rules, denormalized ratings/`view_count`.

### 5.3 `stays.listing_sessions`

**PK:** `id` · **FK:** `listing_id` → `listings` · **CHECK:** `ends_at > starts_at`  
`status` default `'open'` — **no CHECK** in dump.

### 5.4 `stays.listing_views`

**PK:** `id` (bigint) · **FK:** `listing_id` → `listings`; `viewer_id` → `users` (nullable)

### 5.5 `stays.bookings`

**PK:** `id`  
**FKs:** `listing_id`, `guest_id`, `session_id` (nullable), `amends_booking_id` (nullable self)  
**CHECKs:** dates, money ≥ 0, `host_response_status`, `booking_kind`, `booking_mode`, `cancelled_by`, `status` FSM (+ legacy values)  
**UNIQUE partial index:** `payment_intent_id`

### 5.6 `stays.booking_locks`

**PK:** `id` · **FKs:** `listing_id`, `guest_id` · **CHECK:** `check_out > check_in`

### 5.7 `stays.preapprovals`

**PK:** `id` · **FKs:** listing/host/guest + optional `lock_id` · **CHECK:** dates, status ∈ active|accepted|expired|cancelled

### 5.8 `stays.reviews` / `stays.guest_reviews`

Both: **UNIQUE(`booking_id`)** → logical **1:1** with booking; rating 1–5; moderation CHECK.

### 5.9 Wishlist family

- `wishlists` PK `(user_id, listing_id)` — N:M  
- `wishlist_collections` PK `id`, UNIQUE `(user_id, name)`, UNIQUE partial `share_token`  
- `wishlist_collection_items` PK `(collection_id, listing_id)` — N:M  

### 5.10 Messaging

- `messages` PK `id`; FKs listing + sender + recipient  
- `message_typing` PK `(listing_id, user_id, peer_id)`  

### 5.11 Other

| Table | PK | FK |
|-------|----|----|
| `notifications` | `id` | `user_id` → users |
| `payouts` | `id` | `host_id` → users |
| `cohost_invites` | `id` | `host_id` → users |
| `gift_cards` | `id` | `user_id` → users (nullable); UNIQUE `code` |
| `workflow_sessions` | `workflow_id` uuid | `user_id`; optional `listing_id` |
| `flow_process_registry` | `flow_instance_id` | **none**; UNIQUE `(flow_key, subject_type, subject_id)` |
| `platform_settings` | `key` | **none** |

---

## 6. Domain ERDs (split for readability)

All FK edges remain covered across the three domain files; nothing is dropped.

### 6.1 Users & Listings

See [`docs/erd/stays-erd-01-users-listings.mmd`](docs/erd/stays-erd-01-users-listings.mmd)

### 6.2 Bookings & Reviews

See [`docs/erd/stays-erd-02-bookings-reviews.mmd`](docs/erd/stays-erd-02-bookings-reviews.mmd)

### 6.3 Wishlist, Messaging & Extras

See [`docs/erd/stays-erd-03-wishlist-messaging-extras.mmd`](docs/erd/stays-erd-03-wishlist-messaging-extras.mmd)

---

## 7. Ambiguities / schema notes (from dump only)

| Issue | Detail |
|-------|--------|
| No PostgreSQL ENUM types | Status domains use `VARCHAR` + `CHECK` (or no CHECK). |
| `listing_sessions.status` | Default `'open'` but **no CHECK** constraint. |
| `cohost_invites.status` / `role` | No CHECK; default status `'sent'`. |
| `payouts.status` | Default `'pending'`; **no CHECK**. |
| `messages.message_kind` | Default `'user'`; **no CHECK**. |
| `notifications.type` | **no CHECK** on allowed values. |
| `bookings.status` | CHECK includes **legacy** values (`pending`, `paid`, `in_stay`, …) alongside FSM names. |
| `flow_process_registry` | Stores external `flow_instance_id`; **no FK** to any table in this dump. |
| `platform_settings` | Key/value config; **no FK**. |
| Soft delete | Listings use `listing_status='deleted'`; users use `deactivated_at` — no `deleted_at` columns. |
| Amounts | Integer columns (documented elsewhere as Toman) — unit not in dump comments. |

---

## 8. Sync verification

| Check | Result |
|-------|--------|
| All 21 `CREATE TABLE stays.*` present in ERD | Yes |
| All 38 `FOREIGN KEY` constraints listed and drawn | Yes |
| No extra tables beyond dump | Yes |
| No invented FKs | Yes |
| N:M junctions shown | `wishlists`, `wishlist_collection_items` |
| 1:1 UNIQUE booking reviews shown | Yes |

**Encoding note:** root `schema.sql` is UTF-16 LE (BOM `FF FE`); verification scripts auto-detect this.

**Regenerate:**

```bash
python scripts/render-erd.py verify
python scripts/render-erd-kroki.py    # PNG via Kroki
python scripts/build-erd-pdf.py       # PDF via Chrome + markdown
```

---

*End of ERD documentation*
