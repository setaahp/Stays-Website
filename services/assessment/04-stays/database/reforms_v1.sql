-- =============================================================================
-- Stays architecture reforms v1 (idempotent) — applied after schema.sql on boot
-- Covers: money tables, EXCLUDE overlap, calendar days, FSM cleanup, members,
-- wishlist consolidation, FK RESTRICT for history.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS btree_gist;

-- ── 1. payments / refunds / payouts links ───────────────────────────────────

CREATE TABLE IF NOT EXISTS stays.payments (
  id BIGSERIAL PRIMARY KEY,
  booking_id INTEGER NOT NULL REFERENCES stays.bookings(id) ON DELETE RESTRICT,
  provider VARCHAR(32) NOT NULL DEFAULT 'stripe',
  provider_payment_id VARCHAR(255),
  amount INTEGER NOT NULL CHECK (amount > 0),
  currency CHAR(3) NOT NULL DEFAULT 'IRR',
  status VARCHAR(32) NOT NULL,
  captured_at TIMESTAMPTZ,
  failed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  raw_status VARCHAR(64),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  CONSTRAINT payments_status_chk CHECK (
    status IN ('requires_payment', 'authorized', 'succeeded', 'cancelled', 'failed')
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_provider_payment_id
  ON stays.payments (provider_payment_id) WHERE provider_payment_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_payments_booking ON stays.payments (booking_id);

CREATE TABLE IF NOT EXISTS stays.refunds (
  id BIGSERIAL PRIMARY KEY,
  payment_id BIGINT NOT NULL REFERENCES stays.payments(id) ON DELETE RESTRICT,
  booking_id INTEGER NOT NULL REFERENCES stays.bookings(id) ON DELETE RESTRICT,
  provider_refund_id VARCHAR(255),
  amount INTEGER NOT NULL CHECK (amount > 0),
  currency CHAR(3) NOT NULL DEFAULT 'IRR',
  status VARCHAR(32) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  CONSTRAINT refunds_status_chk CHECK (
    status IN ('pending', 'succeeded', 'failed', 'cancelled')
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_refunds_provider_refund_id
  ON stays.refunds (provider_refund_id) WHERE provider_refund_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_refunds_booking ON stays.refunds (booking_id);
CREATE INDEX IF NOT EXISTS idx_refunds_payment ON stays.refunds (payment_id);

ALTER TABLE stays.payouts ADD COLUMN IF NOT EXISTS booking_id INTEGER;
ALTER TABLE stays.payouts ADD COLUMN IF NOT EXISTS payment_id BIGINT;
ALTER TABLE stays.payouts ADD COLUMN IF NOT EXISTS currency CHAR(3) NOT NULL DEFAULT 'IRR';

DO $$ BEGIN
  ALTER TABLE stays.payouts
    ADD CONSTRAINT payouts_booking_id_fkey
    FOREIGN KEY (booking_id) REFERENCES stays.bookings(id) ON DELETE RESTRICT;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE stays.payouts
    ADD CONSTRAINT payouts_payment_id_fkey
    FOREIGN KEY (payment_id) REFERENCES stays.payments(id) ON DELETE RESTRICT;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE stays.payouts DROP CONSTRAINT IF EXISTS payouts_amount_pos_chk;
  ALTER TABLE stays.payouts ADD CONSTRAINT payouts_amount_pos_chk CHECK (amount > 0);
EXCEPTION WHEN others THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE stays.payouts DROP CONSTRAINT IF EXISTS payouts_status_chk;
  ALTER TABLE stays.payouts ADD CONSTRAINT payouts_status_chk
    CHECK (status IN ('pending', 'scheduled', 'paid', 'failed', 'cancelled', 'succeeded'));
EXCEPTION WHEN others THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS idx_payouts_booking ON stays.payouts (booking_id) WHERE booking_id IS NOT NULL;

-- Backfill payments from legacy booking columns (if still present)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'stays' AND table_name = 'bookings' AND column_name = 'payment_intent_id'
  ) THEN
    INSERT INTO stays.payments (
      booking_id, provider, provider_payment_id, amount, currency, status, captured_at, created_at, updated_at
    )
    SELECT
      b.id,
      'stripe',
      b.payment_intent_id,
      GREATEST(1, COALESCE(b.total_price, 1)),
      'IRR',
      CASE WHEN b.paid_at IS NOT NULL THEN 'succeeded' ELSE 'requires_payment' END,
      b.paid_at,
      COALESCE(b.paid_at, b.created_at),
      NOW()
    FROM stays.bookings b
    WHERE b.payment_intent_id IS NOT NULL AND b.payment_intent_id <> ''
      AND NOT EXISTS (
        SELECT 1 FROM stays.payments p WHERE p.provider_payment_id = b.payment_intent_id
      );
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'stays' AND table_name = 'bookings' AND column_name = 'paid_at'
  ) THEN
    INSERT INTO stays.payments (
      booking_id, provider, provider_payment_id, amount, currency, status, captured_at, created_at, updated_at
    )
    SELECT
      b.id,
      'demo',
      NULL,
      GREATEST(1, COALESCE(b.total_price, 1)),
      'IRR',
      'succeeded',
      b.paid_at,
      b.paid_at,
      NOW()
    FROM stays.bookings b
    WHERE b.paid_at IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM stays.payments p WHERE p.booking_id = b.id AND p.status = 'succeeded');
  END IF;
END $$;

-- Backfill refunds (guard every legacy money column — may already be dropped)
DO $$
DECLARE
  has_refund_amount boolean;
  has_stripe_refund_id boolean;
  has_stripe_refund_status boolean;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'stays' AND table_name = 'bookings' AND column_name = 'refund_amount'
  ) INTO has_refund_amount;
  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'stays' AND table_name = 'bookings' AND column_name = 'stripe_refund_id'
  ) INTO has_stripe_refund_id;
  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'stays' AND table_name = 'bookings' AND column_name = 'stripe_refund_status'
  ) INTO has_stripe_refund_status;

  IF has_refund_amount AND has_stripe_refund_id AND has_stripe_refund_status THEN
    INSERT INTO stays.refunds (
      payment_id, booking_id, provider_refund_id, amount, currency, status, created_at, updated_at
    )
    SELECT
      p.id,
      b.id,
      NULLIF(b.stripe_refund_id, ''),
      GREATEST(1, COALESCE(NULLIF(b.refund_amount, 0), b.total_price, 1)),
      'IRR',
      CASE
        WHEN LOWER(COALESCE(b.stripe_refund_status, '')) IN ('succeeded', 'paid') THEN 'succeeded'
        WHEN b.stripe_refund_id IS NOT NULL THEN 'pending'
        WHEN COALESCE(b.refund_amount, 0) > 0 THEN 'succeeded'
        ELSE 'pending'
      END,
      b.created_at,
      NOW()
    FROM stays.bookings b
    JOIN LATERAL (
      SELECT p.id FROM stays.payments p
      WHERE p.booking_id = b.id
      ORDER BY CASE WHEN p.status = 'succeeded' THEN 0 ELSE 1 END, p.id DESC
      LIMIT 1
    ) p ON true
    WHERE COALESCE(b.refund_amount, 0) > 0
       OR (b.stripe_refund_id IS NOT NULL AND b.stripe_refund_id <> '')
      AND NOT EXISTS (
        SELECT 1 FROM stays.refunds r WHERE r.booking_id = b.id
      );
  ELSIF has_refund_amount THEN
    INSERT INTO stays.refunds (
      payment_id, booking_id, provider_refund_id, amount, currency, status, created_at, updated_at
    )
    SELECT
      p.id,
      b.id,
      NULL,
      GREATEST(1, COALESCE(NULLIF(b.refund_amount, 0), b.total_price, 1)),
      'IRR',
      CASE WHEN COALESCE(b.refund_amount, 0) > 0 THEN 'succeeded' ELSE 'pending' END,
      b.created_at,
      NOW()
    FROM stays.bookings b
    JOIN LATERAL (
      SELECT p.id FROM stays.payments p
      WHERE p.booking_id = b.id
      ORDER BY CASE WHEN p.status = 'succeeded' THEN 0 ELSE 1 END, p.id DESC
      LIMIT 1
    ) p ON true
    WHERE COALESCE(b.refund_amount, 0) > 0
      AND NOT EXISTS (
        SELECT 1 FROM stays.refunds r WHERE r.booking_id = b.id
      );
  END IF;
END $$;

-- Drop money columns from bookings (after backfill)
DROP INDEX IF EXISTS stays.idx_bookings_payment_intent_id;
DROP INDEX IF EXISTS stays.idx_bookings_stripe_refund_id;
DROP INDEX IF EXISTS stays.idx_bookings_paid_at;

ALTER TABLE stays.bookings DROP CONSTRAINT IF EXISTS bookings_money_nonneg_chk;
ALTER TABLE stays.bookings DROP COLUMN IF EXISTS payment_intent_id;
ALTER TABLE stays.bookings DROP COLUMN IF EXISTS paid_at;
ALTER TABLE stays.bookings DROP COLUMN IF EXISTS refund_amount;
ALTER TABLE stays.bookings DROP COLUMN IF EXISTS stripe_refund_id;
ALTER TABLE stays.bookings DROP COLUMN IF EXISTS stripe_refund_status;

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

DO $$ BEGIN
  ALTER TABLE stays.bookings ADD CONSTRAINT bookings_guests_pos_chk CHECK (guests > 0);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_bookings_qr_token
  ON stays.bookings (qr_token) WHERE qr_token IS NOT NULL;

-- ── 2. Double-booking EXCLUDE ───────────────────────────────────────────────

-- Migrate any remaining legacy statuses before narrowing CHECK / EXCLUDE
UPDATE stays.bookings SET status = 'waiting_for_host_approval'
WHERE status IN ('pending', 'pending_approval');
UPDATE stays.bookings SET status = 'confirmed' WHERE status = 'paid';
UPDATE stays.bookings SET status = 'checked_in' WHERE status = 'in_stay';
UPDATE stays.bookings SET status = 'declined_by_host' WHERE status = 'rejected';
UPDATE stays.bookings SET status = 'cancelled_by_guest', cancelled_by = COALESCE(cancelled_by, 'guest')
WHERE status = 'cancelled';

-- Unpaid "confirmed" with accepted host response → waiting_for_payment (legacy bridge)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'stays' AND table_name = 'bookings' AND column_name = 'host_response_status'
  ) THEN
    UPDATE stays.bookings b
    SET status = 'waiting_for_payment'
    WHERE b.status = 'confirmed'
      AND COALESCE(b.host_response_status, 'accepted') = 'accepted'
      AND NOT EXISTS (
        SELECT 1 FROM stays.payments p
        WHERE p.booking_id = b.id AND p.status = 'succeeded'
      );
  END IF;
END $$;

ALTER TABLE stays.bookings DROP CONSTRAINT IF EXISTS bookings_status_fsm_chk;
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

ALTER TABLE stays.bookings DROP CONSTRAINT IF EXISTS bookings_host_response_chk;
ALTER TABLE stays.bookings DROP COLUMN IF EXISTS host_response_status;

-- Pending inventory: lock_pending_bookings defaults false in app; EXCLUDE covers always-hold only.
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'bookings_stay_no_overlap'
  ) THEN
    ALTER TABLE stays.bookings ADD CONSTRAINT bookings_stay_no_overlap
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
      );
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_booking_locks_expires ON stays.booking_locks (expires_at);

-- ── 3. listing_calendar_days ────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS stays.listing_calendar_days (
  id BIGSERIAL PRIMARY KEY,
  listing_id INTEGER NOT NULL REFERENCES stays.listings(id) ON DELETE CASCADE,
  day DATE NOT NULL,
  availability VARCHAR(20) NOT NULL DEFAULT 'available',
  price_override INTEGER,
  instant_book_eligible BOOLEAN NOT NULL DEFAULT false,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT listing_calendar_days_listing_day_key UNIQUE (listing_id, day),
  CONSTRAINT listing_calendar_days_availability_chk CHECK (
    availability IN ('available', 'blocked_manual', 'blocked_ical')
  ),
  CONSTRAINT listing_calendar_days_price_chk CHECK (
    price_override IS NULL OR price_override >= 0
  )
);

CREATE INDEX IF NOT EXISTS idx_listing_calendar_days_lookup
  ON stays.listing_calendar_days (listing_id, availability, day);

-- Migrate JSON calendar fields → rows (once), then drop JSON columns
DO $$
DECLARE
  r RECORD;
  d TEXT;
  key TEXT;
  val INTEGER;
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'stays' AND table_name = 'listings' AND column_name = 'blocked_dates'
  ) THEN
    FOR r IN SELECT id, blocked_dates FROM stays.listings WHERE blocked_dates IS NOT NULL LOOP
      IF jsonb_typeof(r.blocked_dates) = 'array' THEN
        FOR d IN SELECT jsonb_array_elements_text(r.blocked_dates) LOOP
          INSERT INTO stays.listing_calendar_days (listing_id, day, availability)
          VALUES (r.id, d::date, 'blocked_manual')
          ON CONFLICT (listing_id, day) DO UPDATE
            SET availability = CASE
              WHEN stays.listing_calendar_days.availability = 'blocked_ical' THEN 'blocked_manual'
              ELSE 'blocked_manual'
            END,
            updated_at = NOW();
        END LOOP;
      END IF;
    END LOOP;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'stays' AND table_name = 'listings' AND column_name = 'ical_blocked_dates'
  ) THEN
    FOR r IN SELECT id, ical_blocked_dates FROM stays.listings WHERE ical_blocked_dates IS NOT NULL LOOP
      IF jsonb_typeof(r.ical_blocked_dates) = 'array' THEN
        FOR d IN SELECT jsonb_array_elements_text(r.ical_blocked_dates) LOOP
          INSERT INTO stays.listing_calendar_days (listing_id, day, availability)
          VALUES (r.id, d::date, 'blocked_ical')
          ON CONFLICT (listing_id, day) DO UPDATE
            SET availability = CASE
              WHEN stays.listing_calendar_days.availability = 'blocked_manual' THEN 'blocked_manual'
              ELSE 'blocked_ical'
            END,
            updated_at = NOW();
        END LOOP;
      END IF;
    END LOOP;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'stays' AND table_name = 'listings' AND column_name = 'price_overrides'
  ) THEN
    FOR r IN SELECT id, price_overrides FROM stays.listings WHERE price_overrides IS NOT NULL AND price_overrides <> '{}'::jsonb LOOP
      IF jsonb_typeof(r.price_overrides) = 'object' THEN
        FOR key, val IN SELECT * FROM jsonb_each_text(r.price_overrides) LOOP
          BEGIN
            INSERT INTO stays.listing_calendar_days (listing_id, day, availability, price_override)
            VALUES (r.id, key::date, 'available', GREATEST(0, val::integer))
            ON CONFLICT (listing_id, day) DO UPDATE
              SET price_override = EXCLUDED.price_override, updated_at = NOW();
          EXCEPTION WHEN others THEN NULL;
          END;
        END LOOP;
      END IF;
    END LOOP;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'stays' AND table_name = 'listings' AND column_name = 'instant_book_dates'
  ) THEN
    FOR r IN SELECT id, instant_book_dates FROM stays.listings WHERE instant_book_dates IS NOT NULL LOOP
      IF jsonb_typeof(r.instant_book_dates) = 'array' THEN
        FOR d IN SELECT jsonb_array_elements_text(r.instant_book_dates) LOOP
          INSERT INTO stays.listing_calendar_days (listing_id, day, availability, instant_book_eligible)
          VALUES (r.id, d::date, 'available', true)
          ON CONFLICT (listing_id, day) DO UPDATE
            SET instant_book_eligible = true, updated_at = NOW();
        END LOOP;
      END IF;
    END LOOP;
  END IF;
END $$;

ALTER TABLE stays.listings DROP COLUMN IF EXISTS blocked_dates;
ALTER TABLE stays.listings DROP COLUMN IF EXISTS ical_blocked_dates;
ALTER TABLE stays.listings DROP COLUMN IF EXISTS price_overrides;
ALTER TABLE stays.listings DROP COLUMN IF EXISTS instant_book_dates;

-- ── 4. listing_sessions capacity CHECKs ─────────────────────────────────────

DO $$ BEGIN
  ALTER TABLE stays.listing_sessions DROP CONSTRAINT IF EXISTS listing_sessions_capacity_chk;
  ALTER TABLE stays.listing_sessions ADD CONSTRAINT listing_sessions_capacity_chk
    CHECK (capacity > 0 AND spots_booked >= 0 AND spots_booked <= capacity);
EXCEPTION WHEN others THEN NULL;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_listing_sessions_listing_starts
  ON stays.listing_sessions (listing_id, starts_at);

-- ── 5. listing_members + cohost_invites ─────────────────────────────────────

CREATE TABLE IF NOT EXISTS stays.listing_members (
  id SERIAL PRIMARY KEY,
  listing_id INTEGER NOT NULL REFERENCES stays.listings(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  role VARCHAR(40) NOT NULL,
  permissions JSONB NOT NULL DEFAULT '{}'::jsonb,
  accepted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_from_invite_id INTEGER,
  CONSTRAINT listing_members_listing_user_key UNIQUE (listing_id, user_id),
  CONSTRAINT listing_members_role_chk CHECK (role IN ('owner', 'calendar', 'messages'))
);

CREATE INDEX IF NOT EXISTS idx_listing_members_user ON stays.listing_members (user_id);
CREATE INDEX IF NOT EXISTS idx_listing_members_listing ON stays.listing_members (listing_id);

INSERT INTO stays.listing_members (listing_id, user_id, role, accepted_at)
SELECT l.id, l.host_id, 'owner', COALESCE(l.created_at, NOW())
FROM stays.listings l
ON CONFLICT (listing_id, user_id) DO NOTHING;

ALTER TABLE stays.cohost_invites ADD COLUMN IF NOT EXISTS listing_id INTEGER;
ALTER TABLE stays.cohost_invites ADD COLUMN IF NOT EXISTS invitee_user_id INTEGER;
ALTER TABLE stays.cohost_invites ADD COLUMN IF NOT EXISTS token VARCHAR(64);
ALTER TABLE stays.cohost_invites ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;

UPDATE stays.cohost_invites ci
SET listing_id = (
  SELECT l.id FROM stays.listings l WHERE l.host_id = ci.host_id ORDER BY l.id LIMIT 1
)
WHERE listing_id IS NULL;

DELETE FROM stays.cohost_invites WHERE listing_id IS NULL;

UPDATE stays.cohost_invites
SET token = encode(gen_random_bytes(24), 'hex')
WHERE token IS NULL OR token = '';

UPDATE stays.cohost_invites
SET expires_at = created_at + INTERVAL '14 days'
WHERE expires_at IS NULL;

DO $$ BEGIN
  ALTER TABLE stays.cohost_invites ALTER COLUMN listing_id SET NOT NULL;
EXCEPTION WHEN others THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE stays.cohost_invites ALTER COLUMN token SET NOT NULL;
EXCEPTION WHEN others THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE stays.cohost_invites ALTER COLUMN expires_at SET NOT NULL;
EXCEPTION WHEN others THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE stays.cohost_invites
    ADD CONSTRAINT cohost_invites_listing_id_fkey
    FOREIGN KEY (listing_id) REFERENCES stays.listings(id) ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE stays.cohost_invites
    ADD CONSTRAINT cohost_invites_invitee_user_id_fkey
    FOREIGN KEY (invitee_user_id) REFERENCES stays.users(id) ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_cohost_invites_token ON stays.cohost_invites (token);
CREATE UNIQUE INDEX IF NOT EXISTS idx_cohost_invites_pending
  ON stays.cohost_invites (listing_id, lower(email), role)
  WHERE status IN ('sent', 'pending');

DO $$ BEGIN
  ALTER TABLE stays.cohost_invites DROP CONSTRAINT IF EXISTS cohost_invites_status_chk;
  ALTER TABLE stays.cohost_invites ADD CONSTRAINT cohost_invites_status_chk
    CHECK (status IN ('sent', 'pending', 'accepted', 'expired', 'cancelled'));
EXCEPTION WHEN others THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE stays.cohost_invites DROP CONSTRAINT IF EXISTS cohost_invites_role_chk;
  ALTER TABLE stays.cohost_invites ADD CONSTRAINT cohost_invites_role_chk
    CHECK (role IN ('calendar', 'messages'));
EXCEPTION WHEN others THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE stays.listing_members
    ADD CONSTRAINT listing_members_invite_fkey
    FOREIGN KEY (created_from_invite_id) REFERENCES stays.cohost_invites(id) ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- ── 6. Wishlists → collections only ─────────────────────────────────────────

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'stays' AND table_name = 'wishlists'
  ) THEN
    INSERT INTO stays.wishlist_collections (user_id, name)
    SELECT DISTINCT w.user_id, 'My Wishlist'
    FROM stays.wishlists w
    WHERE NOT EXISTS (
      SELECT 1 FROM stays.wishlist_collections wc WHERE wc.user_id = w.user_id
    )
    ON CONFLICT DO NOTHING;

    INSERT INTO stays.wishlist_collection_items (collection_id, listing_id, created_at)
    SELECT wc.id, w.listing_id, w.created_at
    FROM stays.wishlists w
    JOIN stays.wishlist_collections wc ON wc.user_id = w.user_id
    WHERE wc.id = (
      SELECT id FROM stays.wishlist_collections c2
      WHERE c2.user_id = w.user_id
      ORDER BY c2.created_at ASC LIMIT 1
    )
    ON CONFLICT DO NOTHING;
  END IF;
END $$;

DROP TABLE IF EXISTS stays.wishlists;

-- ── 7. FK RESTRICT for financial / booking history ──────────────────────────

DO $$ BEGIN
  ALTER TABLE stays.bookings DROP CONSTRAINT IF EXISTS bookings_listing_id_fkey;
  ALTER TABLE stays.bookings
    ADD CONSTRAINT bookings_listing_id_fkey
    FOREIGN KEY (listing_id) REFERENCES stays.listings(id) ON DELETE RESTRICT;
EXCEPTION WHEN others THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE stays.bookings DROP CONSTRAINT IF EXISTS bookings_guest_id_fkey;
  ALTER TABLE stays.bookings
    ADD CONSTRAINT bookings_guest_id_fkey
    FOREIGN KEY (guest_id) REFERENCES stays.users(id) ON DELETE RESTRICT;
EXCEPTION WHEN others THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE stays.reviews DROP CONSTRAINT IF EXISTS reviews_booking_id_fkey;
  ALTER TABLE stays.reviews
    ADD CONSTRAINT reviews_booking_id_fkey
    FOREIGN KEY (booking_id) REFERENCES stays.bookings(id) ON DELETE RESTRICT;
EXCEPTION WHEN others THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE stays.guest_reviews DROP CONSTRAINT IF EXISTS guest_reviews_booking_id_fkey;
  ALTER TABLE stays.guest_reviews
    ADD CONSTRAINT guest_reviews_booking_id_fkey
    FOREIGN KEY (booking_id) REFERENCES stays.bookings(id) ON DELETE RESTRICT;
EXCEPTION WHEN others THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE stays.listings DROP CONSTRAINT IF EXISTS listings_host_id_fkey;
  ALTER TABLE stays.listings
    ADD CONSTRAINT listings_host_id_fkey
    FOREIGN KEY (host_id) REFERENCES stays.users(id) ON DELETE RESTRICT;
EXCEPTION WHEN others THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE stays.payouts DROP CONSTRAINT IF EXISTS payouts_host_id_fkey;
  ALTER TABLE stays.payouts
    ADD CONSTRAINT payouts_host_id_fkey
    FOREIGN KEY (host_id) REFERENCES stays.users(id) ON DELETE RESTRICT;
EXCEPTION WHEN others THEN NULL;
END $$;

-- workflow status lowercase (DEFAULT must match CHECK — legacy was 'Draft')
UPDATE stays.workflow_sessions SET status = lower(status)
WHERE status IN ('Draft', 'Completed');

ALTER TABLE stays.workflow_sessions
  ALTER COLUMN status SET DEFAULT 'draft';

ALTER TABLE stays.workflow_sessions DROP CONSTRAINT IF EXISTS workflow_sessions_status_check;
DO $$ BEGIN
  ALTER TABLE stays.workflow_sessions ADD CONSTRAINT workflow_sessions_status_check
    CHECK (status IN ('draft', 'completed'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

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
