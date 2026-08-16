# Requirements Traceability Matrix

**Product:** Sabat / Stays (Assessment)  
**Companion to:** `SRS.md` v1.0  
**Rule:** Only rows with evidence in code/schema/tests are included. Empty Test cells mean no automated test exists.

| Requirement ID | Feature | API | Database Entity | Test |
| -------------- | ------- | --- | --------------- | ---- |
| FR-001 | User registration | API-001 `POST /auth/register` | `users` | — |
| FR-002 | User login | API-002 `POST /auth/login` | `users` | `integrationTest.js` (uses demo login) |
| FR-003 | Current session / me | API-003 `GET /auth/me` | `users` | — |
| FR-004 | Demo verification flags | API-007 `POST /auth/verify` | `users.email_verified`, `phone_verified`, `identity_verified` | — |
| FR-005 | Account deactivate | API-006 `POST /auth/deactivate` | `users.deactivated_at` | — |
| FR-010 | Update profile | API-004 `PUT /auth/profile` | `users` | — |
| FR-011 | Change password | API-005 `PUT /auth/password` | `users.password_hash` | — |
| FR-012 | Notification prefs / privacy | API-004 | `users.notification_prefs`, `show_read_receipts` | — |
| FR-013 | Account payments settings | — (UI placeholder) | — | — |
| FR-014 | Language / currency display | — (client `localStorage`) | — | — |
| FR-020 | Search listings | API-020 `GET /listings/` | `listings` | — |
| FR-021 | Search meta & histogram | API-021, API-022 | `listings` | — |
| FR-022 | Destination suggest | API-023 | `listings` (+ optional Mapbox) | — |
| FR-023 | Home discovery | API-020 | `listings` | — |
| FR-024 | Search map (homes) | API-020 | `listings` (geo) | — |
| FR-030 | Listing detail | API-030 `GET /listings/:id` | `listings`, `reviews` | — |
| FR-031 | Create / publish listing | API-031, API-032 | `listings`, `users.is_host` | — |
| FR-032 | Unpublish / delete listing | API-033, API-034 | `listings.listing_status` | — |
| FR-033 | Update listing | API-035 | `listings` | — |
| FR-034 | Offering types | API-030–API-035 | `listings.offering_type` | — |
| FR-035 | Sessions | API-036, API-037 | `listing_sessions` | — |
| FR-040 | Availability calendar | API-040 | `bookings`, `booking_locks`, `listings.blocked_dates` | — |
| FR-041 | Soft lock | API-041, API-042 | `booking_locks` | — |
| FR-042 | Host calendar / iCal | API-035, API-043–API-046 | `listings` | — |
| FR-050 | Create stay booking | API-050, API-051 | `bookings`, `listings`, `booking_locks` | `integrationTest.js` (partial) |
| FR-051 | Book experience | API-050 | `bookings`, `listing_sessions` | — |
| FR-052 | Book service | API-050 | `bookings` | — |
| FR-053 | Stay checkout | API-051 | `bookings` | — |
| FR-054 | Trips list & detail | API-052, API-053 | `bookings` | — |
| FR-055 | Trip change request | API-054, API-055 | `bookings.amends_booking_id` | — |
| FR-056 | Booking process view | API-056 | `bookings`, `flow_process_registry` | — |
| FR-060 | Host approve | API-060 | `bookings` | `integrationTest.js` (partial) |
| FR-061 | Host reject | API-061 | `bookings` | — |
| FR-062 | Approval expiry | System sweep | `bookings.approval_deadline` | — |
| FR-063 | Host reservations inbox | API-052 `as=host` | `bookings` | — |
| FR-070 | Instant Book eligibility | API-035, API-040Q, API-050 | `listings`, `platform_settings` | — |
| FR-071 | Platform IB toggle | API-090 | `platform_settings` | — |
| FR-080 | Guest pay | API-080 | `bookings.paid_at`, `payment_intent_id` | — |
| FR-081 | Stripe webhook confirm/refund | API-081 | `bookings` | — |
| FR-082 | Demo payment UI | API-080 / API-051 | `bookings` | — |
| FR-090 | Cancel preview | API-090C | `bookings`, `listings.cancellation_policy` | — |
| FR-091 | Cancel booking | API-091 | `bookings` | — |
| FR-100 | Guest listing review | API-100, API-101, API-083 | `reviews` | — |
| FR-101 | Host guest review | API-102 | `guest_reviews` | — |
| FR-102 | Review reveal policy | Sweeps + review policy | `reviews`, `guest_reviews`, `platform_settings` | — |
| FR-103 | Host reply & moderation | API-103, API-104 | `reviews` | — |
| FR-110 | Wishlist collections | API-110–API-114 | `wishlists`, `wishlist_collections`, `wishlist_collection_items` | — |
| FR-111 | Share wishlist | API-117, API-118 | `wishlist_collections.share_token` | — |
| FR-120 | Messaging | API-120–API-123, API-126, API-127 | `messages` | — |
| FR-121 | Typing indicator | API-124, API-125 | `message_typing` | — |
| FR-122 | Attachments / rate limit | API-126 | `messages` | — |
| FR-123 | Preapproval | API-130, API-131 | `preapprovals`, `booking_locks` | — |
| FR-140 | Notifications | API-140–API-142 | `notifications` | — |
| FR-150 | Host wizard | API-070–API-074 | `workflow_sessions`, `listings` | `workflowSyncTest.js` (partial) |
| FR-151 | Host dashboard | API-024, API-085 | `listings`, `bookings`, `reviews` | — |
| FR-152 | Analytics & earnings | API-085–API-088 | `payouts`, `bookings`, `listing_views` | — |
| FR-153 | Public host profile | API-089 | `users`, `listings` | — |
| FR-160 | Cohost invites | API-091X, API-092X | `cohost_invites` | — |
| FR-161 | Gift cards | API-093X, API-094X | `gift_cards` | — |
| FR-162 | Refer-a-host | API-095X, API-096X | `users.refer_code` | — |
| FR-170 | Dev force-complete / backdate | API-200, API-201 | `bookings` | — |
| BR-001 | IB master switches | API-090, booking create | `platform_settings`, `listings` | — |
| BR-002 | Selective IB nights | listing update / eligibility | `listings.instant_book_dates` | — |
| BR-003 | Inventory hold states | availability / create | `bookings.status` | — |
| BR-004 | Soft lock TTL 15m | API-041 | `booking_locks.expires_at` | — |
| BR-005 | Half-open nights | availability | — | — |
| BR-006 | Approval timeout 24h | sweep | `bookings.approval_deadline` | — |
| BR-007 | Payment timeout 30m | sweep | `bookings.payment_deadline` | — |
| BR-008 | No self-booking | API-050 | `bookings` | — |
| BR-009 | Verified guest gate | API-050, API-007 | `users`, `listings` | — |
| BR-010–BR-012 | Cancellation refund policies | API-090C, API-091 | `listings.cancellation_policy`, `bookings` | — |
| BR-013 | Host cancel refund | API-091 | `bookings` | — |
| BR-014 | Decline reason enum | API-061 | `bookings.decline_reason` | — |
| BR-015 | ~12% service fee | quote / create | `bookings.service_fee` | — |
| BR-016 | Review eligibility | API-083, API-100 | `reviews`, `guest_reviews` | — |
| BR-017 | Review reveal | sweeps | `reviews.revealed_at` | — |
| BR-018 | Host via publish | API-032 | `users.is_host` | — |
| BR-019 | Message rate limit | API-126 | — (in-memory) | — |
| BR-020 | Trip change window | API-055 | `bookings` | — |
| BR-021 | Preapproval timed lock | API-131 | `preapprovals`, `booking_locks` | — |
| BR-022 | Experience immediate confirm | API-050 | `bookings`, `listing_sessions` | — |
| SEC-001–SEC-010 | Security controls | auth/middleware/routes | `users`, tokens, Stripe | — |

## Coverage notes

| Area | Traceability status |
|------|---------------------|
| Core guest/host booking | Strong API+DB mapping; weak automated tests |
| Payments | Mapped; behavior env-dependent (demo vs Stripe) |
| Wishlist / messages / notifications | Mapped; no automated tests |
| Cohost / gift / refer | Mapped as Partial features |
| Account payments settings | FR only — no API/DB |
| Unit / E2E | Not available in repo |

## Test inventory reference

| Test artifact | Covers (partially) |
|---------------|-------------------|
| `services/assessment/04-stays/scripts/integrationTest.js` | FR-002, FR-050, FR-060 |
| `services/assessment/04-stays/scripts/workflowSyncTest.js` | FR-150 (orchestrator sync) |
| Frontend automated tests | None |
| Unit tests | None |

**End of matrix**
