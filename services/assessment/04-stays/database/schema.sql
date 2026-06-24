-- Assessment stays (Airbnb-like) — standalone DB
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

CREATE TABLE IF NOT EXISTS stays.wishlists (
  user_id INTEGER NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  listing_id INTEGER NOT NULL REFERENCES stays.listings(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, listing_id)
);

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
CREATE INDEX IF NOT EXISTS idx_bookings_guest ON stays.bookings(guest_id);
CREATE INDEX IF NOT EXISTS idx_bookings_listing ON stays.bookings(listing_id);
CREATE INDEX IF NOT EXISTS idx_bookings_dates ON stays.bookings(listing_id, check_in, check_out);

-- ── Flow-aligned fields (idempotent) ─────────────────────────
ALTER TABLE stays.users ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE stays.users ADD COLUMN IF NOT EXISTS phone_verified BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE stays.users ADD COLUMN IF NOT EXISTS phone VARCHAR(40);
ALTER TABLE stays.users ADD COLUMN IF NOT EXISTS username VARCHAR(80);
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username ON stays.users (LOWER(username)) WHERE username IS NOT NULL;

ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS listing_status VARCHAR(20) NOT NULL DEFAULT 'published';
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS instant_book BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS cancellation_policy VARCHAR(20) NOT NULL DEFAULT 'moderate';
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS blocked_dates JSONB NOT NULL DEFAULT '[]'::jsonb;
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
ALTER TABLE stays.bookings ADD COLUMN IF NOT EXISTS refund_amount INTEGER NOT NULL DEFAULT 0;
ALTER TABLE stays.bookings ADD COLUMN IF NOT EXISTS host_response_status VARCHAR(20) NOT NULL DEFAULT 'pending';

DO $$ BEGIN
  ALTER TABLE stays.bookings ADD CONSTRAINT bookings_host_response_chk
    CHECK (host_response_status IN ('pending', 'accepted', 'rejected'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE stays.reviews ADD COLUMN IF NOT EXISTS rating_host SMALLINT CHECK (rating_host IS NULL OR rating_host BETWEEN 1 AND 5);
ALTER TABLE stays.reviews ADD COLUMN IF NOT EXISTS host_reply TEXT NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS stays.messages (
  id SERIAL PRIMARY KEY,
  listing_id INTEGER NOT NULL REFERENCES stays.listings(id) ON DELETE CASCADE,
  sender_id INTEGER NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  recipient_id INTEGER NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  moderated BOOLEAN NOT NULL DEFAULT true,
  blocked_reason TEXT,
  booking_confirmed BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_messages_listing ON stays.messages(listing_id, created_at);
CREATE INDEX IF NOT EXISTS idx_messages_participants ON stays.messages(listing_id, sender_id, recipient_id);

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
  status VARCHAR(20) NOT NULL DEFAULT 'Draft' CHECK (status IN ('Draft', 'Completed')),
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
