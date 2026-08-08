-- =============================================================================
-- Stays Assessment — CURRENT consolidated schema (effective after boot)
-- =============================================================================
-- Derived from:
--   services/assessment/04-stays/database/schema.sql
--   + services/assessment/04-stays/database/reforms_v1.sql
-- Column lists / constraints cross-checked against a live pg_dump (schema.sql).
--
-- This file is documentation of the *effective* schema after boot + reforms.
-- It is NOT the idempotent migration applied on service start (use
-- ../schema.sql and ../reforms_v1.sql for that).
--
-- Convention: amounts are integer Toman (unless currency CHAR(3) says otherwise).
-- Timestamps are TIMESTAMPTZ.
--
-- Requires: pgcrypto (gen_random_uuid / gen_random_bytes) and btree_gist
-- (EXCLUDE USING gist on bookings needs equality + range operators).
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS btree_gist;  -- required for bookings_stay_no_overlap

CREATE SCHEMA IF NOT EXISTS stays;

-- =============================================================================
-- Users
-- =============================================================================

CREATE TABLE stays.users (
  id                          SERIAL PRIMARY KEY,
  email                       VARCHAR(255)  NOT NULL UNIQUE,
  password_hash               VARCHAR(255)  NOT NULL,
  full_name                   VARCHAR(255)  NOT NULL,
  avatar_url                  TEXT,
  is_host                     BOOLEAN       NOT NULL DEFAULT false,
  is_admin                    BOOLEAN       NOT NULL DEFAULT false,
  username                    VARCHAR(80),
  phone                       VARCHAR(40),
  email_verified              BOOLEAN       NOT NULL DEFAULT false,
  phone_verified              BOOLEAN       NOT NULL DEFAULT false,
  identity_verified           BOOLEAN       NOT NULL DEFAULT false,
  preferred_first_name        VARCHAR(255),
  residential_address         TEXT,
  mailing_address             TEXT,
  emergency_contact_name      VARCHAR(255),
  emergency_contact_phone     VARCHAR(40),
  profile_intro               TEXT,
  profile_prompts             JSONB         NOT NULL DEFAULT '{}'::jsonb,
  travel_stamps               JSONB         NOT NULL DEFAULT '{"show_public":true,"places":[null,null,null,null,null]}'::jsonb,
  notification_prefs          JSONB         NOT NULL DEFAULT '{"email":true,"sms":false,"in_app":true}'::jsonb,
  show_read_receipts          BOOLEAN       NOT NULL DEFAULT true,
  refer_code                  VARCHAR(40),
  refer_success_count         INTEGER       NOT NULL DEFAULT 0,
  stripe_account_id           VARCHAR(255),
  stripe_onboarding_status    VARCHAR(40),
  deactivated_at              TIMESTAMPTZ,
  created_at                  TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

-- Case-insensitive unique username when set
CREATE UNIQUE INDEX idx_users_username
  ON stays.users (LOWER(username)) WHERE username IS NOT NULL;

CREATE UNIQUE INDEX idx_users_refer_code
  ON stays.users (refer_code) WHERE refer_code IS NOT NULL;

CREATE UNIQUE INDEX idx_users_stripe_account_id
  ON stays.users (stripe_account_id) WHERE stripe_account_id IS NOT NULL;

-- =============================================================================
-- Listings (+ sessions, calendar days, members)
-- =============================================================================
-- Calendar inventory lives in listing_calendar_days (not JSON arrays on listings).
-- listings no longer has blocked_dates / ical_blocked_dates / price_overrides /
-- instant_book_dates (migrated then dropped by reforms_v1).

CREATE TABLE stays.listings (
  id                          SERIAL PRIMARY KEY,
  host_id                     INTEGER       NOT NULL REFERENCES stays.users(id) ON DELETE RESTRICT,

  -- Core content
  title                       VARCHAR(500)  NOT NULL,
  description                 TEXT          NOT NULL DEFAULT '',
  property_type               VARCHAR(80)   NOT NULL DEFAULT 'apartment',
  room_type                   VARCHAR(80)   NOT NULL DEFAULT 'entire_place',
  city                        VARCHAR(120)  NOT NULL,
  country                     VARCHAR(120)  NOT NULL DEFAULT 'Iran',
  address                     TEXT,
  latitude                    DOUBLE PRECISION,
  longitude                   DOUBLE PRECISION,

  -- Pricing (per-day overrides → listing_calendar_days.price_override)
  price_per_night             INTEGER       NOT NULL,
  cleaning_fee                INTEGER       NOT NULL DEFAULT 0,
  weekend_price               INTEGER,
  pricing_discounts           JSONB,
  smart_pricing               BOOLEAN       NOT NULL DEFAULT false,
  smart_pricing_min           INTEGER,
  smart_pricing_max           INTEGER,
  pricing_model               VARCHAR(20)   NOT NULL DEFAULT 'per_night',

  -- Capacity / structure
  max_guests                  INTEGER       NOT NULL DEFAULT 2,
  bedrooms                    INTEGER       NOT NULL DEFAULT 1,
  beds                        INTEGER       NOT NULL DEFAULT 1,
  baths                       INTEGER       NOT NULL DEFAULT 1,
  amenities                   JSONB         NOT NULL DEFAULT '[]'::jsonb,
  photos                      JSONB         NOT NULL DEFAULT '[]'::jsonb,

  -- Offering type & experience/service profile
  offering_type               VARCHAR(40)   NOT NULL DEFAULT 'home',
  service_area                JSONB         NOT NULL DEFAULT '{}'::jsonb,
  service_types               JSONB         NOT NULL DEFAULT '[]'::jsonb,
  duration_minutes            INTEGER,
  offering_profile            JSONB         NOT NULL DEFAULT '{}'::jsonb,

  -- Publish / booking controls
  is_active                   BOOLEAN       NOT NULL DEFAULT true,
  listing_status              VARCHAR(20)   NOT NULL DEFAULT 'published',
  instant_book                BOOLEAN       NOT NULL DEFAULT false,
  instant_book_selective      BOOLEAN       NOT NULL DEFAULT false,
  cancellation_policy         VARCHAR(20)   NOT NULL DEFAULT 'moderate',
  require_verified_guest      BOOLEAN       NOT NULL DEFAULT false,

  -- Stay window / advance booking rules
  available_from              DATE,
  minimum_stay                INTEGER,
  maximum_stay                INTEGER,
  advance_notice_days         INTEGER,
  allow_same_day_booking      BOOLEAN,
  booking_window_days         INTEGER,
  preparation_time_days       INTEGER,

  -- Check-in / access
  check_in_time               TIME          NOT NULL DEFAULT '15:00',
  check_out_time              TIME          NOT NULL DEFAULT '11:00',
  access_instructions         TEXT          NOT NULL DEFAULT '',

  -- iCal sync (blocked days materialize into listing_calendar_days)
  ical_import_url             TEXT,
  ical_export_token           VARCHAR(64),
  ical_last_synced_at         TIMESTAMPTZ,

  -- Denormalized review stats + analytics
  avg_rating                  NUMERIC(3,2)  NOT NULL DEFAULT 0,
  review_count                INTEGER       NOT NULL DEFAULT 0,
  category_averages           JSONB         NOT NULL DEFAULT '{}'::jsonb,
  view_count                  INTEGER       NOT NULL DEFAULT 0,

  created_at                  TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at                  TIMESTAMPTZ   NOT NULL DEFAULT NOW(),

  CONSTRAINT listings_offering_type_chk
    CHECK (offering_type IN ('home', 'experience', 'service')),
  CONSTRAINT listings_listing_status_chk
    CHECK (listing_status IN ('draft', 'published', 'unpublished', 'deleted')),
  CONSTRAINT listings_cancellation_policy_chk
    CHECK (cancellation_policy IN ('flexible', 'moderate', 'strict')),
  CONSTRAINT listings_pricing_model_chk
    CHECK (pricing_model IN ('per_night', 'per_person', 'flat_session', 'per_session', 'fixed')),
  CONSTRAINT listings_stay_bounds_chk
    CHECK (
      minimum_stay IS NULL
      OR maximum_stay IS NULL
      OR maximum_stay >= minimum_stay
    ),
  CONSTRAINT listings_price_nonneg_chk
    CHECK (price_per_night >= 0 AND cleaning_fee >= 0)
);

CREATE INDEX idx_listings_city ON stays.listings(city);
CREATE INDEX idx_listings_city_country ON stays.listings(city, country);
CREATE INDEX idx_listings_geo ON stays.listings(latitude, longitude);
CREATE INDEX idx_listings_host ON stays.listings(host_id);
CREATE INDEX idx_listings_price ON stays.listings(price_per_night);
CREATE INDEX idx_listings_room_type ON stays.listings(room_type);
CREATE INDEX idx_listings_property_type ON stays.listings(property_type);
CREATE INDEX idx_listings_amenities_gin ON stays.listings USING GIN (amenities);
CREATE INDEX idx_listings_offering_type ON stays.listings (offering_type);
CREATE INDEX idx_listings_listing_status ON stays.listings (listing_status)
  WHERE listing_status <> 'deleted';
CREATE INDEX idx_listings_instant_book ON stays.listings (instant_book)
  WHERE instant_book = true;
CREATE UNIQUE INDEX idx_listings_ical_export_token
  ON stays.listings (ical_export_token) WHERE ical_export_token IS NOT NULL;

-- Per-day availability / price / selective instant-book
CREATE TABLE stays.listing_calendar_days (
  id                          BIGSERIAL PRIMARY KEY,
  listing_id                  INTEGER       NOT NULL REFERENCES stays.listings(id) ON DELETE CASCADE,
  day                         DATE          NOT NULL,
  availability                VARCHAR(20)   NOT NULL DEFAULT 'available',
  price_override              INTEGER,
  instant_book_eligible       BOOLEAN       NOT NULL DEFAULT false,
  notes                       TEXT,
  created_at                  TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at                  TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  CONSTRAINT listing_calendar_days_listing_day_key UNIQUE (listing_id, day),
  CONSTRAINT listing_calendar_days_availability_chk
    CHECK (availability IN ('available', 'blocked_manual', 'blocked_ical')),
  CONSTRAINT listing_calendar_days_price_chk
    CHECK (price_override IS NULL OR price_override >= 0)
);

CREATE INDEX idx_listing_calendar_days_lookup
  ON stays.listing_calendar_days (listing_id, availability, day);

-- Timed capacity for experiences / services
CREATE TABLE stays.listing_sessions (
  id                          SERIAL PRIMARY KEY,
  listing_id                  INTEGER       NOT NULL REFERENCES stays.listings(id) ON DELETE CASCADE,
  starts_at                   TIMESTAMPTZ   NOT NULL,
  ends_at                     TIMESTAMPTZ   NOT NULL,
  capacity                    INTEGER       NOT NULL,
  spots_booked                INTEGER       NOT NULL DEFAULT 0,
  label                       VARCHAR(200)  NOT NULL DEFAULT '',
  status                      VARCHAR(20)   NOT NULL DEFAULT 'open',
  created_at                  TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  CONSTRAINT listing_sessions_time_chk CHECK (ends_at > starts_at),
  CONSTRAINT listing_sessions_capacity_chk
    CHECK (capacity > 0 AND spots_booked >= 0 AND spots_booked <= capacity)
);

CREATE INDEX idx_listing_sessions_listing ON stays.listing_sessions(listing_id, starts_at);
CREATE UNIQUE INDEX idx_listing_sessions_listing_starts
  ON stays.listing_sessions (listing_id, starts_at);

-- Host / cohost membership (owner row seeded from listings.host_id)
CREATE TABLE stays.listing_members (
  id                          SERIAL PRIMARY KEY,
  listing_id                  INTEGER       NOT NULL REFERENCES stays.listings(id) ON DELETE CASCADE,
  user_id                     INTEGER       NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  role                        VARCHAR(40)   NOT NULL,
  permissions                 JSONB         NOT NULL DEFAULT '{}'::jsonb,
  accepted_at                 TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  created_at                  TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  created_from_invite_id      INTEGER,      -- FK to cohost_invites added below
  CONSTRAINT listing_members_listing_user_key UNIQUE (listing_id, user_id),
  CONSTRAINT listing_members_role_chk
    CHECK (role IN ('owner', 'calendar', 'messages'))
);

CREATE INDEX idx_listing_members_user ON stays.listing_members (user_id);
CREATE INDEX idx_listing_members_listing ON stays.listing_members (listing_id);

-- Listing view events (host analytics attribution)
CREATE TABLE stays.listing_views (
  id                          BIGSERIAL PRIMARY KEY,
  listing_id                  INTEGER       NOT NULL REFERENCES stays.listings(id) ON DELETE CASCADE,
  viewer_id                   INTEGER       REFERENCES stays.users(id) ON DELETE SET NULL,
  source                      VARCHAR(32)   NOT NULL DEFAULT 'direct',
  created_at                  TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_listing_views_listing_created
  ON stays.listing_views(listing_id, created_at DESC);
CREATE INDEX idx_listing_views_created ON stays.listing_views(created_at);

-- =============================================================================
-- Bookings (+ soft locks, preapprovals)
-- =============================================================================
-- Money capture/refund columns live on payments / refunds (not on bookings).
-- No payment_intent_id, paid_at, refund_amount, stripe_refund_*, host_response_status.
-- Status CHECK is canonical FSM only (no pending/paid/in_stay/cancelled/rejected aliases).

CREATE TABLE stays.booking_locks (
  id                          SERIAL PRIMARY KEY,
  listing_id                  INTEGER       NOT NULL REFERENCES stays.listings(id) ON DELETE CASCADE,
  guest_id                    INTEGER       NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  check_in                    DATE          NOT NULL,
  check_out                   DATE          NOT NULL,
  expires_at                  TIMESTAMPTZ   NOT NULL,
  created_at                  TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  CONSTRAINT booking_locks_dates_chk CHECK (check_out > check_in)
);

CREATE INDEX idx_booking_locks_listing ON stays.booking_locks(listing_id, expires_at);
CREATE INDEX idx_booking_locks_active ON stays.booking_locks(listing_id, check_in, check_out);
CREATE INDEX idx_booking_locks_expires ON stays.booking_locks (expires_at);

CREATE TABLE stays.bookings (
  id                          SERIAL PRIMARY KEY,
  listing_id                  INTEGER       NOT NULL REFERENCES stays.listings(id) ON DELETE RESTRICT,
  guest_id                    INTEGER       NOT NULL REFERENCES stays.users(id) ON DELETE RESTRICT,
  session_id                  INTEGER       REFERENCES stays.listing_sessions(id) ON DELETE SET NULL,
  amends_booking_id           INTEGER       REFERENCES stays.bookings(id) ON DELETE SET NULL,

  -- Stay / service dates
  check_in                    DATE          NOT NULL,
  check_out                   DATE          NOT NULL,
  guests                      INTEGER       NOT NULL DEFAULT 1,
  nights                      INTEGER       NOT NULL,
  booking_kind                VARCHAR(20)   NOT NULL DEFAULT 'stay',
  service_address             TEXT,
  service_type                TEXT,
  qr_token                    VARCHAR(64),

  -- Quoted money on the booking (actual capture/refund → payments / refunds)
  nightly_price               INTEGER       NOT NULL,
  cleaning_fee                INTEGER       NOT NULL DEFAULT 0,
  service_fee                 INTEGER       NOT NULL DEFAULT 0,
  total_price                 INTEGER       NOT NULL,

  -- FSM
  status                      VARCHAR(40)   NOT NULL DEFAULT 'confirmed',
  booking_mode                VARCHAR(32),
  message_to_host             TEXT          NOT NULL DEFAULT '',
  approval_deadline           TIMESTAMPTZ,
  payment_deadline            TIMESTAMPTZ,
  cancelled_by                VARCHAR(16),
  decline_reason              VARCHAR(64),
  decline_note                TEXT,
  change_kind                 VARCHAR(32),

  -- Reminders / analytics
  checkout_reminder_sent_at   TIMESTAMPTZ,
  review_reminder_sent_at     TIMESTAMPTZ,
  booking_source              VARCHAR(32)   NOT NULL DEFAULT 'direct',
  host_responded_at           TIMESTAMPTZ,

  created_at                  TIMESTAMPTZ   NOT NULL DEFAULT NOW(),

  CONSTRAINT bookings_dates_chk CHECK (check_out > check_in),
  CONSTRAINT bookings_guests_pos_chk CHECK (guests > 0),
  CONSTRAINT bookings_kind_chk
    CHECK (booking_kind IN ('stay', 'experience', 'service')),
  CONSTRAINT bookings_mode_chk
    CHECK (
      booking_mode IS NULL
      OR booking_mode IN ('instant_book', 'request_to_book')
    ),
  CONSTRAINT bookings_status_fsm_chk
    CHECK (status IN (
      'draft',
      'request_submitted',
      'waiting_for_host_approval',
      'waiting_for_payment',
      'confirmed',
      'checked_in',
      'checked_out',
      'completed',
      'cancelled_by_guest',
      'cancelled_by_host',
      'declined_by_host',
      'expired_approval',
      'expired_payment',
      'refunded'
    )),
  CONSTRAINT bookings_cancelled_by_chk
    CHECK (cancelled_by IS NULL OR cancelled_by IN ('guest', 'host', 'system')),
  CONSTRAINT bookings_money_nonneg_chk
    CHECK (
      nights >= 0
      AND nightly_price >= 0
      AND cleaning_fee >= 0
      AND service_fee >= 0
      AND total_price >= 0
    ),
  -- Prevent overlapping stay holds for inventory-holding statuses (needs btree_gist)
  CONSTRAINT bookings_stay_no_overlap
    EXCLUDE USING gist (
      listing_id WITH =,
      daterange(check_in, check_out, '[)') WITH &&
    )
    WHERE (
      booking_kind = 'stay'
      AND status IN (
        'waiting_for_payment',
        'confirmed',
        'checked_in',
        'checked_out'
      )
    )
);

CREATE INDEX idx_bookings_guest ON stays.bookings(guest_id);
CREATE INDEX idx_bookings_guest_status ON stays.bookings (guest_id, status);
CREATE INDEX idx_bookings_listing ON stays.bookings(listing_id);
CREATE INDEX idx_bookings_listing_status ON stays.bookings(listing_id, status);
CREATE INDEX idx_bookings_dates ON stays.bookings(listing_id, check_in, check_out);
CREATE INDEX idx_bookings_status ON stays.bookings (status);
CREATE INDEX idx_bookings_source ON stays.bookings(booking_source);
CREATE INDEX idx_bookings_amends
  ON stays.bookings (amends_booking_id) WHERE amends_booking_id IS NOT NULL;
CREATE INDEX idx_bookings_approval_deadline
  ON stays.bookings (approval_deadline) WHERE approval_deadline IS NOT NULL;
CREATE INDEX idx_bookings_payment_deadline
  ON stays.bookings (payment_deadline) WHERE payment_deadline IS NOT NULL;
CREATE UNIQUE INDEX idx_bookings_qr_token
  ON stays.bookings (qr_token) WHERE qr_token IS NOT NULL;

-- Host pre-approve for inquiry guests (discounted hold without a guest request)
CREATE TABLE stays.preapprovals (
  id                          SERIAL PRIMARY KEY,
  listing_id                  INTEGER       NOT NULL REFERENCES stays.listings(id) ON DELETE CASCADE,
  host_id                     INTEGER       NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  guest_id                    INTEGER       NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  check_in                    DATE          NOT NULL,
  check_out                   DATE          NOT NULL,
  guests                      INTEGER       NOT NULL DEFAULT 1,
  offer_price                 INTEGER       NOT NULL,
  message                     TEXT          NOT NULL DEFAULT '',
  status                      VARCHAR(20)   NOT NULL DEFAULT 'active',
  expires_at                  TIMESTAMPTZ   NOT NULL,
  lock_id                     INTEGER       REFERENCES stays.booking_locks(id) ON DELETE SET NULL,
  created_at                  TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  CONSTRAINT preapprovals_dates_chk CHECK (check_out > check_in),
  CONSTRAINT preapprovals_status_chk
    CHECK (status IN ('active', 'accepted', 'expired', 'cancelled'))
);

CREATE INDEX idx_preapprovals_guest ON stays.preapprovals(guest_id, status, expires_at);
CREATE INDEX idx_preapprovals_listing ON stays.preapprovals(listing_id, status);

-- =============================================================================
-- Payments / refunds / payouts
-- =============================================================================

CREATE TABLE stays.payments (
  id                          BIGSERIAL PRIMARY KEY,
  booking_id                  INTEGER       NOT NULL REFERENCES stays.bookings(id) ON DELETE RESTRICT,
  provider                    VARCHAR(32)   NOT NULL DEFAULT 'stripe',
  provider_payment_id         VARCHAR(255),
  amount                      INTEGER       NOT NULL CHECK (amount > 0),
  currency                    CHAR(3)       NOT NULL DEFAULT 'IRR',
  status                      VARCHAR(32)   NOT NULL,
  captured_at                 TIMESTAMPTZ,
  failed_at                   TIMESTAMPTZ,
  created_at                  TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at                  TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  raw_status                  VARCHAR(64),
  metadata                    JSONB         NOT NULL DEFAULT '{}'::jsonb,
  CONSTRAINT payments_status_chk
    CHECK (status IN ('requires_payment', 'authorized', 'succeeded', 'cancelled', 'failed'))
);

CREATE UNIQUE INDEX idx_payments_provider_payment_id
  ON stays.payments (provider_payment_id) WHERE provider_payment_id IS NOT NULL;
CREATE INDEX idx_payments_booking ON stays.payments (booking_id);

CREATE TABLE stays.refunds (
  id                          BIGSERIAL PRIMARY KEY,
  payment_id                  BIGINT        NOT NULL REFERENCES stays.payments(id) ON DELETE RESTRICT,
  booking_id                  INTEGER       NOT NULL REFERENCES stays.bookings(id) ON DELETE RESTRICT,
  provider_refund_id          VARCHAR(255),
  amount                      INTEGER       NOT NULL CHECK (amount > 0),
  currency                    CHAR(3)       NOT NULL DEFAULT 'IRR',
  status                      VARCHAR(32)   NOT NULL,
  created_at                  TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at                  TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  metadata                    JSONB         NOT NULL DEFAULT '{}'::jsonb,
  CONSTRAINT refunds_status_chk
    CHECK (status IN ('pending', 'succeeded', 'failed', 'cancelled'))
);

CREATE UNIQUE INDEX idx_refunds_provider_refund_id
  ON stays.refunds (provider_refund_id) WHERE provider_refund_id IS NOT NULL;
CREATE INDEX idx_refunds_booking ON stays.refunds (booking_id);
CREATE INDEX idx_refunds_payment ON stays.refunds (payment_id);

CREATE TABLE stays.payouts (
  id                          SERIAL PRIMARY KEY,
  host_id                     INTEGER       NOT NULL REFERENCES stays.users(id) ON DELETE RESTRICT,
  booking_id                  INTEGER       REFERENCES stays.bookings(id) ON DELETE RESTRICT,
  payment_id                  BIGINT        REFERENCES stays.payments(id) ON DELETE RESTRICT,
  amount                      INTEGER       NOT NULL,
  currency                    CHAR(3)       NOT NULL DEFAULT 'IRR',
  stripe_transfer_id          VARCHAR(255),
  status                      VARCHAR(40)   NOT NULL DEFAULT 'pending',
  scheduled_for               TIMESTAMPTZ,
  paid_at                     TIMESTAMPTZ,
  created_at                  TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  CONSTRAINT payouts_amount_pos_chk CHECK (amount > 0),
  CONSTRAINT payouts_status_chk
    CHECK (status IN ('pending', 'scheduled', 'paid', 'failed', 'cancelled', 'succeeded'))
);

CREATE UNIQUE INDEX idx_payouts_stripe_transfer_id
  ON stays.payouts (stripe_transfer_id) WHERE stripe_transfer_id IS NOT NULL;
CREATE INDEX idx_payouts_host_paid
  ON stays.payouts (host_id, paid_at DESC NULLS LAST);
CREATE INDEX idx_payouts_booking
  ON stays.payouts (booking_id) WHERE booking_id IS NOT NULL;

-- =============================================================================
-- Reviews
-- =============================================================================

-- Guest → listing/host review (one per booking)
CREATE TABLE stays.reviews (
  id                          SERIAL PRIMARY KEY,
  listing_id                  INTEGER       NOT NULL REFERENCES stays.listings(id) ON DELETE CASCADE,
  booking_id                  INTEGER       NOT NULL UNIQUE REFERENCES stays.bookings(id) ON DELETE RESTRICT,
  reviewer_id                 INTEGER       NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  rating                      SMALLINT      NOT NULL CHECK (rating BETWEEN 1 AND 5),
  rating_host                 SMALLINT      CHECK (rating_host IS NULL OR rating_host BETWEEN 1 AND 5),
  comment                     TEXT          NOT NULL DEFAULT '',
  private_feedback            TEXT          NOT NULL DEFAULT '',
  host_reply                  TEXT          NOT NULL DEFAULT '',
  categories                  JSONB         NOT NULL DEFAULT '{}'::jsonb,
  moderation_status           VARCHAR(20)   NOT NULL DEFAULT 'published',
  moderation_reason           TEXT,
  revealed_at                 TIMESTAMPTZ,
  created_at                  TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at                  TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  CONSTRAINT reviews_moderation_chk
    CHECK (moderation_status IN ('pending', 'published', 'hidden', 'flagged'))
);

CREATE INDEX idx_reviews_moderation ON stays.reviews(listing_id, moderation_status);
CREATE INDEX idx_reviews_revealed ON stays.reviews(listing_id, revealed_at)
  WHERE revealed_at IS NOT NULL;
CREATE INDEX idx_reviews_unrevealed ON stays.reviews(booking_id)
  WHERE revealed_at IS NULL;

-- Host → guest review (one per booking)
CREATE TABLE stays.guest_reviews (
  id                          SERIAL PRIMARY KEY,
  booking_id                  INTEGER       NOT NULL UNIQUE REFERENCES stays.bookings(id) ON DELETE RESTRICT,
  listing_id                  INTEGER       NOT NULL REFERENCES stays.listings(id) ON DELETE CASCADE,
  host_id                     INTEGER       NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  guest_id                    INTEGER       NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  rating                      SMALLINT      NOT NULL CHECK (rating BETWEEN 1 AND 5),
  categories                  JSONB         NOT NULL DEFAULT '{}'::jsonb,
  comment                     TEXT          NOT NULL DEFAULT '',
  moderation_status           VARCHAR(20)   NOT NULL DEFAULT 'published',
  moderation_reason           TEXT,
  revealed_at                 TIMESTAMPTZ,
  created_at                  TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at                  TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  CONSTRAINT guest_reviews_moderation_chk
    CHECK (moderation_status IN ('pending', 'published', 'hidden', 'flagged'))
);

CREATE INDEX idx_guest_reviews_guest ON stays.guest_reviews(guest_id, created_at DESC);

-- =============================================================================
-- Wishlists (collections only — flat wishlists table removed by reforms_v1)
-- =============================================================================

CREATE TABLE stays.wishlist_collections (
  id                          SERIAL PRIMARY KEY,
  user_id                     INTEGER       NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  name                        VARCHAR(120)  NOT NULL,
  share_token                 VARCHAR(64),
  created_at                  TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, name)
);

CREATE INDEX idx_wishlist_collections_user ON stays.wishlist_collections(user_id);
CREATE UNIQUE INDEX idx_wishlist_share_token
  ON stays.wishlist_collections (share_token) WHERE share_token IS NOT NULL;

CREATE TABLE stays.wishlist_collection_items (
  collection_id               INTEGER       NOT NULL REFERENCES stays.wishlist_collections(id) ON DELETE CASCADE,
  listing_id                  INTEGER       NOT NULL REFERENCES stays.listings(id) ON DELETE CASCADE,
  created_at                  TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  PRIMARY KEY (collection_id, listing_id)
);

CREATE INDEX idx_wishlist_items_listing ON stays.wishlist_collection_items(listing_id);

-- =============================================================================
-- Messages
-- =============================================================================

CREATE TABLE stays.messages (
  id                          SERIAL PRIMARY KEY,
  listing_id                  INTEGER       NOT NULL REFERENCES stays.listings(id) ON DELETE CASCADE,
  sender_id                   INTEGER       NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  recipient_id                INTEGER       NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  body                        TEXT          NOT NULL,
  moderated                   BOOLEAN       NOT NULL DEFAULT true,
  blocked_reason              TEXT,
  booking_confirmed           BOOLEAN       NOT NULL DEFAULT false,
  message_kind                VARCHAR(20)   NOT NULL DEFAULT 'user',
  system_code                 VARCHAR(64),
  attachment_url              TEXT,
  read_at                     TIMESTAMPTZ,
  created_at                  TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_messages_listing ON stays.messages(listing_id, created_at);
CREATE INDEX idx_messages_participants ON stays.messages(listing_id, sender_id, recipient_id);
CREATE INDEX idx_messages_recipient_unread
  ON stays.messages (recipient_id, created_at DESC) WHERE read_at IS NULL;

CREATE TABLE stays.message_typing (
  listing_id                  INTEGER       NOT NULL REFERENCES stays.listings(id) ON DELETE CASCADE,
  user_id                     INTEGER       NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  peer_id                     INTEGER       NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  updated_at                  TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  PRIMARY KEY (listing_id, user_id, peer_id)
);

-- =============================================================================
-- Notifications
-- =============================================================================

CREATE TABLE stays.notifications (
  id                          SERIAL PRIMARY KEY,
  user_id                     INTEGER       NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  type                        VARCHAR(40)   NOT NULL,
  title                       VARCHAR(200)  NOT NULL,
  body                        TEXT          NOT NULL DEFAULT '',
  payload                     JSONB         NOT NULL DEFAULT '{}'::jsonb,
  read                        BOOLEAN       NOT NULL DEFAULT false,
  created_at                  TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_notifications_user ON stays.notifications(user_id, read, created_at DESC);
CREATE INDEX idx_notifications_booking ON stays.notifications((payload->>'booking_id'));

-- =============================================================================
-- Host tools (wizard workflows, cohosts, gifts, platform settings, flow registry)
-- =============================================================================

-- Become-a-Host wizard state machine (status lowercase after reforms_v1)
CREATE TABLE stays.workflow_sessions (
  workflow_id                 UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id                     INTEGER       NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  type                        VARCHAR(20)   NOT NULL CHECK (type IN ('home', 'experience', 'service')),
  current_step                VARCHAR(40)   NOT NULL DEFAULT 'offering',
  status                      VARCHAR(20)   NOT NULL DEFAULT 'draft'
                              CHECK (status IN ('draft', 'completed')),
  data                        JSONB         NOT NULL DEFAULT '{}'::jsonb,
  listing_id                  INTEGER       REFERENCES stays.listings(id) ON DELETE SET NULL,
  created_at                  TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at                  TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_workflow_sessions_user ON stays.workflow_sessions(user_id, status);
CREATE INDEX idx_workflow_sessions_listing ON stays.workflow_sessions(listing_id);

-- Maps Stays domain subjects → flow_orchestrator.flow_instances.id
CREATE TABLE stays.flow_process_registry (
  flow_instance_id            UUID          PRIMARY KEY,
  flow_key                    VARCHAR(120)  NOT NULL,
  flow_version                INTEGER       NOT NULL DEFAULT 1,
  subject_type                VARCHAR(60)   NOT NULL,
  subject_id                  VARCHAR(120)  NOT NULL,
  created_at                  TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at                  TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  UNIQUE (flow_key, subject_type, subject_id)
);

CREATE INDEX idx_flow_process_registry_subject
  ON stays.flow_process_registry(subject_type, subject_id);

CREATE TABLE stays.cohost_invites (
  id                          SERIAL PRIMARY KEY,
  host_id                     INTEGER       NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  listing_id                  INTEGER       NOT NULL REFERENCES stays.listings(id) ON DELETE CASCADE,
  invitee_user_id             INTEGER       REFERENCES stays.users(id) ON DELETE SET NULL,
  email                       VARCHAR(255)  NOT NULL,
  role                        VARCHAR(40)   NOT NULL,
  token                       VARCHAR(64)   NOT NULL,
  status                      VARCHAR(40)   NOT NULL DEFAULT 'sent',
  expires_at                  TIMESTAMPTZ   NOT NULL,
  created_at                  TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  CONSTRAINT cohost_invites_role_chk
    CHECK (role IN ('calendar', 'messages')),
  CONSTRAINT cohost_invites_status_chk
    CHECK (status IN ('sent', 'pending', 'accepted', 'expired', 'cancelled'))
);

CREATE INDEX idx_cohost_invites_host ON stays.cohost_invites(host_id, created_at DESC);
CREATE UNIQUE INDEX idx_cohost_invites_token ON stays.cohost_invites (token);
CREATE UNIQUE INDEX idx_cohost_invites_pending
  ON stays.cohost_invites (listing_id, lower(email), role)
  WHERE status IN ('sent', 'pending');

-- listing_members → cohost_invites (deferred FK; invites table defined above)
ALTER TABLE stays.listing_members
  ADD CONSTRAINT listing_members_invite_fkey
  FOREIGN KEY (created_from_invite_id) REFERENCES stays.cohost_invites(id) ON DELETE SET NULL;

CREATE TABLE stays.gift_cards (
  id                          SERIAL PRIMARY KEY,
  user_id                     INTEGER       REFERENCES stays.users(id) ON DELETE SET NULL,
  code                        VARCHAR(40)   NOT NULL UNIQUE,
  amount                      INTEGER       NOT NULL,
  demo                        BOOLEAN       NOT NULL DEFAULT true,
  created_at                  TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE TABLE stays.platform_settings (
  key                         VARCHAR(80)   PRIMARY KEY,
  value                       JSONB         NOT NULL DEFAULT '{}'::jsonb,
  updated_at                  TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

-- Seeded keys (same as boot schema): review_policy, instant_book_global,
-- booking_engine, lock_pending_bookings, booking_rules

-- updated_at auto-touch (users / bookings / payments / payouts)

-- ── updated_at on users/bookings/payments/payouts (+ BEFORE UPDATE auto-touch) ──
-- Stays had no updated_at triggers before; app often also sets updated_at = NOW().
ALTER TABLE stays.users ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE stays.bookings ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

DO $$ BEGIN
  ALTER TABLE stays.payments ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE stays.payouts ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

CREATE OR REPLACE FUNCTION stays.tg_set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_users_set_updated_at ON stays.users;
CREATE TRIGGER trg_users_set_updated_at
  BEFORE UPDATE ON stays.users
  FOR EACH ROW EXECUTE FUNCTION stays.tg_set_updated_at();

DROP TRIGGER IF EXISTS trg_bookings_set_updated_at ON stays.bookings;
CREATE TRIGGER trg_bookings_set_updated_at
  BEFORE UPDATE ON stays.bookings
  FOR EACH ROW EXECUTE FUNCTION stays.tg_set_updated_at();

DO $$ BEGIN
  DROP TRIGGER IF EXISTS trg_payments_set_updated_at ON stays.payments;
  CREATE TRIGGER trg_payments_set_updated_at
    BEFORE UPDATE ON stays.payments
    FOR EACH ROW EXECUTE FUNCTION stays.tg_set_updated_at();
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

DO $$ BEGIN
  DROP TRIGGER IF EXISTS trg_payouts_set_updated_at ON stays.payouts;
  CREATE TRIGGER trg_payouts_set_updated_at
    BEFORE UPDATE ON stays.payouts
    FOR EACH ROW EXECUTE FUNCTION stays.tg_set_updated_at();
EXCEPTION WHEN undefined_table THEN NULL;
END $$;
