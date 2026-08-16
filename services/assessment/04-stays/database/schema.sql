-- Assessment stays (Airbnb-like) — standalone DB
-- Source of truth for stays_assessment. Applied on service boot and by sandbox:init-db.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE SCHEMA IF NOT EXISTS stays;

CREATE TABLE IF NOT EXISTS stays.users (
  id SERIAL PRIMARY KEY,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(255) NOT NULL,
  avatar_url TEXT,
  is_host BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS stays.listings (
  id SERIAL PRIMARY KEY,
  host_id INTEGER NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  title VARCHAR(500) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  property_type VARCHAR(80) NOT NULL DEFAULT 'apartment',
  room_type VARCHAR(80) NOT NULL DEFAULT 'entire_place',
  city VARCHAR(120) NOT NULL,
  country VARCHAR(120) NOT NULL DEFAULT 'Iran',
  address TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  price_per_night INTEGER NOT NULL,
  cleaning_fee INTEGER NOT NULL DEFAULT 0,
  max_guests INTEGER NOT NULL DEFAULT 2,
  bedrooms INTEGER NOT NULL DEFAULT 1,
  beds INTEGER NOT NULL DEFAULT 1,
  baths INTEGER NOT NULL DEFAULT 1,
  amenities JSONB NOT NULL DEFAULT '[]'::jsonb,
  photos JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS stays.bookings (
  id SERIAL PRIMARY KEY,
  listing_id INTEGER NOT NULL REFERENCES stays.listings(id) ON DELETE CASCADE,
  guest_id INTEGER NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  check_in DATE NOT NULL,
  check_out DATE NOT NULL,
  guests INTEGER NOT NULL DEFAULT 1,
  nights INTEGER NOT NULL,
  nightly_price INTEGER NOT NULL,
  cleaning_fee INTEGER NOT NULL DEFAULT 0,
  service_fee INTEGER NOT NULL DEFAULT 0,
  total_price INTEGER NOT NULL,
  status VARCHAR(40) NOT NULL DEFAULT 'confirmed',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT bookings_dates_chk CHECK (check_out > check_in)
);

CREATE TABLE IF NOT EXISTS stays.reviews (
  id SERIAL PRIMARY KEY,
  listing_id INTEGER NOT NULL REFERENCES stays.listings(id) ON DELETE CASCADE,
  booking_id INTEGER NOT NULL UNIQUE REFERENCES stays.bookings(id) ON DELETE CASCADE,
  reviewer_id INTEGER NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Legacy stays.wishlists removed — use wishlist_collections + items (see reforms_v1.sql)

CREATE TABLE IF NOT EXISTS stays.wishlist_collections (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  name VARCHAR(120) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, name)
);

CREATE TABLE IF NOT EXISTS stays.wishlist_collection_items (
  collection_id INTEGER NOT NULL REFERENCES stays.wishlist_collections(id) ON DELETE CASCADE,
  listing_id INTEGER NOT NULL REFERENCES stays.listings(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (collection_id, listing_id)
);

CREATE INDEX IF NOT EXISTS idx_wishlist_collections_user ON stays.wishlist_collections(user_id);
CREATE INDEX IF NOT EXISTS idx_wishlist_items_listing ON stays.wishlist_collection_items(listing_id);

CREATE INDEX IF NOT EXISTS idx_listings_city ON stays.listings(city);
CREATE INDEX IF NOT EXISTS idx_listings_host ON stays.listings(host_id);
CREATE INDEX IF NOT EXISTS idx_listings_price ON stays.listings(price_per_night);
CREATE INDEX IF NOT EXISTS idx_listings_room_type ON stays.listings(room_type);
CREATE INDEX IF NOT EXISTS idx_listings_property_type ON stays.listings(property_type);
CREATE INDEX IF NOT EXISTS idx_listings_amenities_gin ON stays.listings USING GIN (amenities);
CREATE INDEX IF NOT EXISTS idx_bookings_guest ON stays.bookings(guest_id);
CREATE INDEX IF NOT EXISTS idx_bookings_listing ON stays.bookings(listing_id);
CREATE INDEX IF NOT EXISTS idx_bookings_dates ON stays.bookings(listing_id, check_in, check_out);

-- ── Flow-aligned fields (idempotent) ─────────────────────────
ALTER TABLE stays.users ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE stays.users ADD COLUMN IF NOT EXISTS phone_verified BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE stays.users ADD COLUMN IF NOT EXISTS identity_verified BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE stays.users ADD COLUMN IF NOT EXISTS phone VARCHAR(40);
ALTER TABLE stays.users ADD COLUMN IF NOT EXISTS username VARCHAR(80);
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username ON stays.users (LOWER(username)) WHERE username IS NOT NULL;

ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS listing_status VARCHAR(20) NOT NULL DEFAULT 'published';
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS instant_book BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS instant_book_selective BOOLEAN NOT NULL DEFAULT false;
-- instant_book_dates / blocked_dates moved to listing_calendar_days (reforms_v1.sql)
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS cancellation_policy VARCHAR(20) NOT NULL DEFAULT 'moderate';
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS available_from DATE;
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS offering_type VARCHAR(40) NOT NULL DEFAULT 'home';
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS pricing_model VARCHAR(20) NOT NULL DEFAULT 'per_night';
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS service_area JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS service_types JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS duration_minutes INTEGER;
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS offering_profile JSONB NOT NULL DEFAULT '{}'::jsonb;

CREATE TABLE IF NOT EXISTS stays.listing_sessions (
  id SERIAL PRIMARY KEY,
  listing_id INTEGER NOT NULL REFERENCES stays.listings(id) ON DELETE CASCADE,
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  capacity INTEGER NOT NULL,
  spots_booked INTEGER NOT NULL DEFAULT 0,
  label VARCHAR(200) NOT NULL DEFAULT '',
  status VARCHAR(20) NOT NULL DEFAULT 'open',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT listing_sessions_time_chk CHECK (ends_at > starts_at)
);

CREATE INDEX IF NOT EXISTS idx_listing_sessions_listing ON stays.listing_sessions(listing_id, starts_at);

ALTER TABLE stays.bookings ADD COLUMN IF NOT EXISTS session_id INTEGER REFERENCES stays.listing_sessions(id) ON DELETE SET NULL;
ALTER TABLE stays.bookings ADD COLUMN IF NOT EXISTS booking_kind VARCHAR(20) NOT NULL DEFAULT 'stay';
ALTER TABLE stays.bookings ADD COLUMN IF NOT EXISTS service_address TEXT;
ALTER TABLE stays.bookings ADD COLUMN IF NOT EXISTS service_type TEXT;
ALTER TABLE stays.bookings ADD COLUMN IF NOT EXISTS qr_token VARCHAR(64);

ALTER TABLE stays.bookings ADD COLUMN IF NOT EXISTS message_to_host TEXT NOT NULL DEFAULT '';
-- refund_amount / host_response_status removed — see payments/refunds + FSM status (reforms_v1.sql)

ALTER TABLE stays.reviews ADD COLUMN IF NOT EXISTS rating_host SMALLINT CHECK (rating_host IS NULL OR rating_host BETWEEN 1 AND 5);
ALTER TABLE stays.reviews ADD COLUMN IF NOT EXISTS host_reply TEXT NOT NULL DEFAULT '';
ALTER TABLE stays.reviews ADD COLUMN IF NOT EXISTS categories JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE stays.reviews ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE stays.reviews ADD COLUMN IF NOT EXISTS moderation_status VARCHAR(20) NOT NULL DEFAULT 'published';
ALTER TABLE stays.reviews ADD COLUMN IF NOT EXISTS moderation_reason TEXT;

DO $$ BEGIN
  ALTER TABLE stays.reviews ADD CONSTRAINT reviews_moderation_chk
    CHECK (moderation_status IN ('pending', 'published', 'hidden', 'flagged'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Host reviews of guest (one per booking)
CREATE TABLE IF NOT EXISTS stays.guest_reviews (
  id SERIAL PRIMARY KEY,
  booking_id INTEGER NOT NULL UNIQUE REFERENCES stays.bookings(id) ON DELETE CASCADE,
  listing_id INTEGER NOT NULL REFERENCES stays.listings(id) ON DELETE CASCADE,
  host_id INTEGER NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  guest_id INTEGER NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  categories JSONB NOT NULL DEFAULT '{}'::jsonb,
  comment TEXT NOT NULL DEFAULT '',
  moderation_status VARCHAR(20) NOT NULL DEFAULT 'published',
  moderation_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT guest_reviews_moderation_chk
    CHECK (moderation_status IN ('pending', 'published', 'hidden', 'flagged'))
);

CREATE INDEX IF NOT EXISTS idx_guest_reviews_guest ON stays.guest_reviews(guest_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reviews_moderation ON stays.reviews(listing_id, moderation_status);

CREATE TABLE IF NOT EXISTS stays.messages (
  id SERIAL PRIMARY KEY,
  listing_id INTEGER NOT NULL REFERENCES stays.listings(id) ON DELETE CASCADE,
  sender_id INTEGER NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  recipient_id INTEGER NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  moderated BOOLEAN NOT NULL DEFAULT true,
  blocked_reason TEXT,
  booking_confirmed BOOLEAN NOT NULL DEFAULT false,
  message_kind VARCHAR(20) NOT NULL DEFAULT 'user',
  system_code VARCHAR(64),
  attachment_url TEXT,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_messages_listing ON stays.messages(listing_id, created_at);
CREATE INDEX IF NOT EXISTS idx_messages_participants ON stays.messages(listing_id, sender_id, recipient_id);

ALTER TABLE stays.messages ADD COLUMN IF NOT EXISTS message_kind VARCHAR(20) NOT NULL DEFAULT 'user';
ALTER TABLE stays.messages ADD COLUMN IF NOT EXISTS system_code VARCHAR(64);
ALTER TABLE stays.messages ADD COLUMN IF NOT EXISTS attachment_url TEXT;
ALTER TABLE stays.messages ADD COLUMN IF NOT EXISTS read_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS stays.message_typing (
  listing_id INTEGER NOT NULL REFERENCES stays.listings(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  peer_id INTEGER NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (listing_id, user_id, peer_id)
);

ALTER TABLE stays.bookings ADD COLUMN IF NOT EXISTS checkout_reminder_sent_at TIMESTAMPTZ;
ALTER TABLE stays.bookings ADD COLUMN IF NOT EXISTS review_reminder_sent_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS stays.booking_locks (
  id SERIAL PRIMARY KEY,
  listing_id INTEGER NOT NULL REFERENCES stays.listings(id) ON DELETE CASCADE,
  guest_id INTEGER NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  check_in DATE NOT NULL,
  check_out DATE NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT booking_locks_dates_chk CHECK (check_out > check_in)
);

CREATE INDEX IF NOT EXISTS idx_booking_locks_listing ON stays.booking_locks(listing_id, expires_at);
CREATE INDEX IF NOT EXISTS idx_booking_locks_active ON stays.booking_locks(listing_id, check_in, check_out);

-- ── Host wizard workflow sessions (Become a Host state machine) ──
CREATE TABLE IF NOT EXISTS stays.workflow_sessions (
  workflow_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id INTEGER NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  type VARCHAR(20) NOT NULL CHECK (type IN ('home', 'experience', 'service')),
  current_step VARCHAR(40) NOT NULL DEFAULT 'offering',
  status VARCHAR(20) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'completed')),
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  listing_id INTEGER REFERENCES stays.listings(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_workflow_sessions_user ON stays.workflow_sessions(user_id, status);
CREATE INDEX IF NOT EXISTS idx_workflow_sessions_listing ON stays.workflow_sessions(listing_id);

-- Maps Stays domain subjects → flow_orchestrator.flow_instances.id
CREATE TABLE IF NOT EXISTS stays.flow_process_registry (
  flow_instance_id UUID PRIMARY KEY,
  flow_key VARCHAR(120) NOT NULL,
  flow_version INTEGER NOT NULL DEFAULT 1,
  subject_type VARCHAR(60) NOT NULL,
  subject_id VARCHAR(120) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (flow_key, subject_type, subject_id)
);

CREATE INDEX IF NOT EXISTS idx_flow_process_registry_subject
  ON stays.flow_process_registry(subject_type, subject_id);

-- ── In-app notifications (host requests queue, guest confirmations) ──
CREATE TABLE IF NOT EXISTS stays.notifications (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  type VARCHAR(40) NOT NULL,
  title VARCHAR(200) NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user ON stays.notifications(user_id, read, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_booking ON stays.notifications((payload->>'booking_id'));

-- Airbnb-parity extensions (assessment)
-- price_overrides moved to listing_calendar_days.price_override (reforms_v1.sql)

-- Per-listing stay / booking-window rules (NULL = inherit platform booking_rules)
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS minimum_stay INTEGER;
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS maximum_stay INTEGER;
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS advance_notice_days INTEGER;
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS allow_same_day_booking BOOLEAN;
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS booking_window_days INTEGER;

-- Wizard pricing extras
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS weekend_price INTEGER;
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS smart_pricing BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS smart_pricing_min INTEGER;
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS smart_pricing_max INTEGER;

-- Buffer nights after a stay before the next booking can start (NULL = inherit / 0)
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS preparation_time_days INTEGER;

-- External calendar sync (iCal)
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS ical_import_url TEXT;
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS ical_export_token VARCHAR(64);
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS ical_last_synced_at TIMESTAMPTZ;
-- ical_blocked_dates moved to listing_calendar_days.availability = blocked_ical

CREATE UNIQUE INDEX IF NOT EXISTS idx_listings_ical_export_token
  ON stays.listings (ical_export_token) WHERE ical_export_token IS NOT NULL;

-- Per-listing pricing discounts (NULL = inherit platform booking_rules)
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS pricing_discounts JSONB;

-- Host may require guests to have verified email + phone before booking
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS require_verified_guest BOOLEAN NOT NULL DEFAULT false;

-- Listing-specific check-in / check-out clock times + guest access instructions
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS check_in_time TIME NOT NULL DEFAULT '15:00';
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS check_out_time TIME NOT NULL DEFAULT '11:00';
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS access_instructions TEXT NOT NULL DEFAULT '';

ALTER TABLE stays.users ADD COLUMN IF NOT EXISTS notification_prefs JSONB NOT NULL DEFAULT '{"email":true,"sms":false,"in_app":true}'::jsonb;
ALTER TABLE stays.users ADD COLUMN IF NOT EXISTS refer_code VARCHAR(40);
ALTER TABLE stays.users ADD COLUMN IF NOT EXISTS refer_success_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE stays.users ADD COLUMN IF NOT EXISTS is_admin BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE stays.users ADD COLUMN IF NOT EXISTS preferred_first_name VARCHAR(255);
ALTER TABLE stays.users ADD COLUMN IF NOT EXISTS residential_address TEXT;
ALTER TABLE stays.users ADD COLUMN IF NOT EXISTS mailing_address TEXT;
ALTER TABLE stays.users ADD COLUMN IF NOT EXISTS emergency_contact_name VARCHAR(255);
ALTER TABLE stays.users ADD COLUMN IF NOT EXISTS emergency_contact_phone VARCHAR(40);
ALTER TABLE stays.users ADD COLUMN IF NOT EXISTS show_read_receipts BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE stays.users ADD COLUMN IF NOT EXISTS deactivated_at TIMESTAMPTZ;
ALTER TABLE stays.users ADD COLUMN IF NOT EXISTS profile_prompts JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE stays.users ADD COLUMN IF NOT EXISTS profile_intro TEXT;
ALTER TABLE stays.users ADD COLUMN IF NOT EXISTS travel_stamps JSONB NOT NULL DEFAULT '{"show_public":true,"places":[null,null,null,null,null]}'::jsonb;

ALTER TABLE stays.wishlist_collections ADD COLUMN IF NOT EXISTS share_token VARCHAR(64);
CREATE UNIQUE INDEX IF NOT EXISTS idx_wishlist_share_token
  ON stays.wishlist_collections (share_token) WHERE share_token IS NOT NULL;

CREATE TABLE IF NOT EXISTS stays.platform_settings (
  key VARCHAR(80) PRIMARY KEY,
  value JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO stays.platform_settings (key, value)
VALUES (
  'review_policy',
  '{"edit_window_hours":48,"require_completed":true,"auto_moderate":true}'::jsonb
)
ON CONFLICT (key) DO NOTHING;

INSERT INTO stays.platform_settings (key, value)
VALUES ('instant_book_global', '{"enabled": true}'::jsonb)
ON CONFLICT (key) DO NOTHING;

INSERT INTO stays.platform_settings (key, value)
VALUES (
  'booking_engine',
  '{
    "host_approval_required": true,
    "approval_timeout_hours": 24,
    "payment_timeout_minutes": 30,
    "cancellation_policy": "moderate"
  }'::jsonb
)
ON CONFLICT (key) DO NOTHING;

INSERT INTO stays.platform_settings (key, value)
VALUES ('lock_pending_bookings', '{"enabled": false}'::jsonb)
ON CONFLICT (key) DO NOTHING;

INSERT INTO stays.platform_settings (key, value)
VALUES (
  'booking_rules',
  '{
    "minimum_stay": 1,
    "maximum_stay": null,
    "advance_notice_days": 0,
    "allow_same_day_booking": true,
    "booking_window_days": null,
    "weekly_discount_pct": 0,
    "monthly_discount_pct": 0,
    "early_bird_days": 0,
    "early_bird_pct": 0,
    "last_minute_days": 0,
    "last_minute_pct": 0,
    "lock_pending_bookings": false,
    "approval_timeout_hours": 24,
    "payment_timeout_minutes": 30
  }'::jsonb
)
ON CONFLICT (key) DO NOTHING;

-- ── Booking FSM columns ──────────────────────────────────────
ALTER TABLE stays.bookings ADD COLUMN IF NOT EXISTS booking_mode VARCHAR(32);
ALTER TABLE stays.bookings ADD COLUMN IF NOT EXISTS approval_deadline TIMESTAMPTZ;
ALTER TABLE stays.bookings ADD COLUMN IF NOT EXISTS payment_deadline TIMESTAMPTZ;
-- paid_at moved to stays.payments.captured_at (reforms_v1.sql)
ALTER TABLE stays.bookings ADD COLUMN IF NOT EXISTS cancelled_by VARCHAR(16);

-- Trip change (amend dates) — child request rows point at the original booking
ALTER TABLE stays.bookings ADD COLUMN IF NOT EXISTS amends_booking_id INTEGER REFERENCES stays.bookings(id) ON DELETE SET NULL;
ALTER TABLE stays.bookings ADD COLUMN IF NOT EXISTS change_kind VARCHAR(32);
CREATE INDEX IF NOT EXISTS idx_bookings_amends
  ON stays.bookings (amends_booking_id) WHERE amends_booking_id IS NOT NULL;

-- Migrate legacy statuses → FSM (idempotent); money/host_response handled in reforms_v1.sql
UPDATE stays.bookings SET status = 'waiting_for_host_approval'
WHERE status IN ('pending', 'pending_approval');
UPDATE stays.bookings SET status = 'confirmed' WHERE status = 'paid';
UPDATE stays.bookings SET status = 'checked_in' WHERE status = 'in_stay';
UPDATE stays.bookings SET status = 'declined_by_host' WHERE status = 'rejected';
UPDATE stays.bookings SET status = 'cancelled_by_guest', cancelled_by = COALESCE(cancelled_by, 'guest')
WHERE status = 'cancelled';

CREATE INDEX IF NOT EXISTS idx_bookings_approval_deadline
  ON stays.bookings (approval_deadline) WHERE approval_deadline IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_bookings_payment_deadline
  ON stays.bookings (payment_deadline) WHERE payment_deadline IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_bookings_status ON stays.bookings (status);

ALTER TABLE stays.bookings ADD COLUMN IF NOT EXISTS decline_reason VARCHAR(64);
ALTER TABLE stays.bookings ADD COLUMN IF NOT EXISTS decline_note TEXT;

-- Host pre-approve for inquiry guests (discounted hold without a guest request)
CREATE TABLE IF NOT EXISTS stays.preapprovals (
  id SERIAL PRIMARY KEY,
  listing_id INTEGER NOT NULL REFERENCES stays.listings(id) ON DELETE CASCADE,
  host_id INTEGER NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  guest_id INTEGER NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  check_in DATE NOT NULL,
  check_out DATE NOT NULL,
  guests INTEGER NOT NULL DEFAULT 1,
  offer_price INTEGER NOT NULL,
  message TEXT NOT NULL DEFAULT '',
  status VARCHAR(20) NOT NULL DEFAULT 'active',
  expires_at TIMESTAMPTZ NOT NULL,
  lock_id INTEGER REFERENCES stays.booking_locks(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT preapprovals_dates_chk CHECK (check_out > check_in),
  CONSTRAINT preapprovals_status_chk CHECK (status IN ('active', 'accepted', 'expired', 'cancelled'))
);

CREATE INDEX IF NOT EXISTS idx_preapprovals_guest ON stays.preapprovals(guest_id, status, expires_at);
CREATE INDEX IF NOT EXISTS idx_preapprovals_listing ON stays.preapprovals(listing_id, status);

CREATE TABLE IF NOT EXISTS stays.cohost_invites (
  id SERIAL PRIMARY KEY,
  host_id INTEGER NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  email VARCHAR(255) NOT NULL,
  role VARCHAR(40) NOT NULL,
  status VARCHAR(40) NOT NULL DEFAULT 'sent',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cohost_invites_host ON stays.cohost_invites(host_id, created_at DESC);

CREATE TABLE IF NOT EXISTS stays.gift_cards (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES stays.users(id) ON DELETE SET NULL,
  code VARCHAR(40) NOT NULL UNIQUE,
  amount INTEGER NOT NULL,
  demo BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── Spec parity extensions (idempotent) ───────────────────────
ALTER TABLE stays.reviews ADD COLUMN IF NOT EXISTS revealed_at TIMESTAMPTZ;
ALTER TABLE stays.reviews ADD COLUMN IF NOT EXISTS private_feedback TEXT NOT NULL DEFAULT '';
ALTER TABLE stays.guest_reviews ADD COLUMN IF NOT EXISTS revealed_at TIMESTAMPTZ;

ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS avg_rating NUMERIC(3,2) NOT NULL DEFAULT 0;
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS review_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS category_averages JSONB NOT NULL DEFAULT '{}'::jsonb;

CREATE INDEX IF NOT EXISTS idx_reviews_revealed ON stays.reviews(listing_id, revealed_at)
  WHERE revealed_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_reviews_unrevealed ON stays.reviews(booking_id)
  WHERE revealed_at IS NULL;

-- Existing published reviews are already public — backfill reveal timestamps
UPDATE stays.reviews
SET revealed_at = COALESCE(revealed_at, created_at)
WHERE revealed_at IS NULL AND moderation_status = 'published';

UPDATE stays.guest_reviews
SET revealed_at = COALESCE(revealed_at, created_at)
WHERE revealed_at IS NULL AND moderation_status = 'published';

-- Seed denormalized listing ratings from revealed published reviews
UPDATE stays.listings l SET
  avg_rating = COALESCE(sub.avg_rating, 0),
  review_count = COALESCE(sub.review_count, 0)
FROM (
  SELECT listing_id,
         ROUND(AVG(rating)::numeric, 2) AS avg_rating,
         COUNT(*)::int AS review_count
  FROM stays.reviews
  WHERE moderation_status = 'published' AND revealed_at IS NOT NULL
  GROUP BY listing_id
) sub
WHERE l.id = sub.listing_id;

CREATE INDEX IF NOT EXISTS idx_bookings_listing_status ON stays.bookings(listing_id, status);
CREATE INDEX IF NOT EXISTS idx_listings_city_country ON stays.listings(city, country);
CREATE INDEX IF NOT EXISTS idx_listings_geo ON stays.listings(latitude, longitude);

-- ── Host analytics (views, attribution, response timing) ──
ALTER TABLE stays.bookings ADD COLUMN IF NOT EXISTS booking_source VARCHAR(32) NOT NULL DEFAULT 'direct';
ALTER TABLE stays.bookings ADD COLUMN IF NOT EXISTS host_responded_at TIMESTAMPTZ;
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS view_count INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS stays.listing_views (
  id BIGSERIAL PRIMARY KEY,
  listing_id INTEGER NOT NULL REFERENCES stays.listings(id) ON DELETE CASCADE,
  viewer_id INTEGER REFERENCES stays.users(id) ON DELETE SET NULL,
  source VARCHAR(32) NOT NULL DEFAULT 'direct',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_listing_views_listing_created
  ON stays.listing_views(listing_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_listing_views_created ON stays.listing_views(created_at);
CREATE INDEX IF NOT EXISTS idx_bookings_source ON stays.bookings(booking_source);

-- ── Stripe Connect (host payouts) ──
ALTER TABLE stays.users ADD COLUMN IF NOT EXISTS stripe_account_id VARCHAR(255);
ALTER TABLE stays.users ADD COLUMN IF NOT EXISTS stripe_onboarding_status VARCHAR(40);
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_stripe_account_id
  ON stays.users (stripe_account_id)
  WHERE stripe_account_id IS NOT NULL;

-- PaymentIntent / refund columns live on stays.payments + stays.refunds (reforms_v1.sql)

-- ── Stripe Connect payout ledger (destination-charge transfers) ──
CREATE TABLE IF NOT EXISTS stays.payouts (
  id SERIAL PRIMARY KEY,
  host_id INTEGER NOT NULL REFERENCES stays.users(id) ON DELETE RESTRICT,
  amount INTEGER NOT NULL,
  stripe_transfer_id VARCHAR(255),
  status VARCHAR(40) NOT NULL DEFAULT 'pending',
  scheduled_for TIMESTAMPTZ,
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_payouts_stripe_transfer_id
  ON stays.payouts (stripe_transfer_id)
  WHERE stripe_transfer_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_payouts_host_paid
  ON stays.payouts (host_id, paid_at DESC NULLS LAST);

-- ── Integrity constraints (idempotent) — prevent invalid domain values later ──
DO $$ BEGIN
  ALTER TABLE stays.listings ADD CONSTRAINT listings_offering_type_chk
    CHECK (offering_type IN ('home', 'experience', 'service'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE stays.listings ADD CONSTRAINT listings_listing_status_chk
    CHECK (listing_status IN ('draft', 'published', 'unpublished', 'deleted'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE stays.listings ADD CONSTRAINT listings_cancellation_policy_chk
    CHECK (cancellation_policy IN ('flexible', 'moderate', 'strict'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE stays.listings ADD CONSTRAINT listings_pricing_model_chk
    CHECK (pricing_model IN ('per_night', 'per_person', 'flat_session', 'per_session', 'fixed'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE stays.listings ADD CONSTRAINT listings_stay_bounds_chk
    CHECK (
      minimum_stay IS NULL
      OR maximum_stay IS NULL
      OR maximum_stay >= minimum_stay
    );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE stays.listings ADD CONSTRAINT listings_price_nonneg_chk
    CHECK (price_per_night >= 0 AND cleaning_fee >= 0);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE stays.bookings ADD CONSTRAINT bookings_kind_chk
    CHECK (booking_kind IN ('stay', 'experience', 'service'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE stays.bookings ADD CONSTRAINT bookings_mode_chk
    CHECK (
      booking_mode IS NULL
      OR booking_mode IN ('instant_book', 'request_to_book')
    );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Canonical FSM only (legacy aliases migrated above / in reforms_v1.sql)
DO $$ BEGIN
  ALTER TABLE stays.bookings ADD CONSTRAINT bookings_status_fsm_chk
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
    ));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE stays.bookings ADD CONSTRAINT bookings_cancelled_by_chk
    CHECK (cancelled_by IS NULL OR cancelled_by IN ('guest', 'host', 'system'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE stays.bookings ADD CONSTRAINT bookings_money_nonneg_chk
    CHECK (
      nights >= 0
      AND nightly_price >= 0
      AND cleaning_fee >= 0
      AND service_fee >= 0
      AND total_price >= 0
    );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS idx_listings_offering_type ON stays.listings (offering_type);
CREATE INDEX IF NOT EXISTS idx_listings_listing_status ON stays.listings (listing_status)
  WHERE listing_status <> 'deleted';
CREATE INDEX IF NOT EXISTS idx_listings_instant_book ON stays.listings (instant_book)
  WHERE instant_book = true;
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_refer_code
  ON stays.users (refer_code) WHERE refer_code IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_messages_recipient_unread
  ON stays.messages (recipient_id, created_at DESC) WHERE read_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_bookings_guest_status
  ON stays.bookings (guest_id, status);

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
