-- =============================================================================
-- reforms_v2_iran.sql
-- بازار ایران: زرین‌پال + کیف‌پول + تسویه شبا + OTP + Co-host واقعی + گیفت‌کارت/معرفی
-- Applied after reforms_v1.sql on service boot / sandbox:init-db / db:reset.
-- سبک: idempotent (IF NOT EXISTS / DO $$ … EXCEPTION) — قابل اجرای مکرر.
--
-- DECISION (payments / refunds vs zarinpal_transactions):
-- stays.payments (reforms_v1) already has a provider-agnostic ledger:
--   provider, provider_payment_id, amount, currency, status, captured_at,
--   failed_at, raw_status, metadata JSONB.
-- That is functionally equivalent to a separate zarinpal_transactions table
-- (authority ≈ provider_payment_id / authority col, verify ref ≈ ref_id,
--  status mapping onto payments_status_chk, raw callback ≈ metadata).
-- Therefore we do NOT create stays.zarinpal_transactions; we ALTER stays.payments
-- (+ light stays.refunds notes via existing provider_refund_id/metadata) instead.
-- gift_cards link via payment_id → stays.payments(id), not a zarinpal tx id.
-- =============================================================================

-- Drop draft table if an older experimental copy ever existed
DROP TABLE IF EXISTS stays.zarinpal_transactions CASCADE;

-- ── 1. کیف‌پول داخلی (Wallet) ─────────────────────────────────────

CREATE TABLE IF NOT EXISTS stays.wallets (
  user_id     INTEGER PRIMARY KEY REFERENCES stays.users(id) ON DELETE CASCADE,
  balance     BIGINT NOT NULL DEFAULT 0,
  currency    VARCHAR(8) NOT NULL DEFAULT 'IRR',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT wallets_balance_nonneg_chk CHECK (balance >= 0)
);

CREATE TABLE IF NOT EXISTS stays.wallet_transactions (
  id            BIGSERIAL PRIMARY KEY,
  user_id       INTEGER NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  amount        BIGINT NOT NULL,
  balance_after BIGINT NOT NULL,
  type          VARCHAR(32) NOT NULL,
  ref_type      VARCHAR(32),
  ref_id        VARCHAR(64),
  note          TEXT NOT NULL DEFAULT '',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT wallet_tx_type_chk CHECK (type IN (
    'booking_earning', 'withdrawal', 'refund', 'gift_card_topup',
    'gift_card_redeem', 'referral_reward', 'adjustment'
  ))
);

CREATE INDEX IF NOT EXISTS idx_wallet_tx_user ON stays.wallet_transactions(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_wallet_tx_ref ON stays.wallet_transactions(ref_type, ref_id);

DROP TRIGGER IF EXISTS trg_wallets_set_updated_at ON stays.wallets;
CREATE TRIGGER trg_wallets_set_updated_at
  BEFORE UPDATE ON stays.wallets
  FOR EACH ROW EXECUTE FUNCTION stays.tg_set_updated_at();

-- ── 2. زرین‌پال — ستون‌های اختصاصی روی stays.payments ──────────────
-- Status enum stays as reforms_v1:
--   requires_payment | authorized | succeeded | cancelled | failed
-- Map gateway: pending→requires_payment/authorized, verified→succeeded.

ALTER TABLE stays.payments ADD COLUMN IF NOT EXISTS authority VARCHAR(64);
ALTER TABLE stays.payments ADD COLUMN IF NOT EXISTS ref_id VARCHAR(64);
ALTER TABLE stays.payments ADD COLUMN IF NOT EXISTS card_pan_masked VARCHAR(32);
ALTER TABLE stays.payments ADD COLUMN IF NOT EXISTS purpose VARCHAR(32) NOT NULL DEFAULT 'booking_payment';
ALTER TABLE stays.payments ADD COLUMN IF NOT EXISTS wallet_tx_id BIGINT;

DO $$ BEGIN
  ALTER TABLE stays.payments
    ADD CONSTRAINT payments_wallet_tx_id_fkey
    FOREIGN KEY (wallet_tx_id) REFERENCES stays.wallet_transactions(id) ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE stays.payments DROP CONSTRAINT IF EXISTS payments_purpose_chk;
  ALTER TABLE stays.payments ADD CONSTRAINT payments_purpose_chk
    CHECK (purpose IN ('booking_payment', 'wallet_topup', 'gift_card_purchase'));
EXCEPTION WHEN others THEN NULL;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_authority
  ON stays.payments (authority) WHERE authority IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_payments_ref_id
  ON stays.payments (ref_id) WHERE ref_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_payments_purpose_status
  ON stays.payments (purpose, status, created_at DESC);

-- Refunds stay on stays.refunds; Zarinpal refund.json id → provider_refund_id,
-- raw payload → metadata. Optional mirror of authority for audit:
ALTER TABLE stays.refunds ADD COLUMN IF NOT EXISTS authority VARCHAR(64);
CREATE INDEX IF NOT EXISTS idx_refunds_authority
  ON stays.refunds (authority) WHERE authority IS NOT NULL;

-- ── 3. احراز شبا/کد ملی میزبان (KYC داخلی) ─────────────────────────

ALTER TABLE stays.users ADD COLUMN IF NOT EXISTS national_id VARCHAR(10);
ALTER TABLE stays.users ADD COLUMN IF NOT EXISTS shaba_number VARCHAR(26);
ALTER TABLE stays.users ADD COLUMN IF NOT EXISTS shaba_owner_name VARCHAR(255);
ALTER TABLE stays.users ADD COLUMN IF NOT EXISTS shaba_verified_at TIMESTAMPTZ;
ALTER TABLE stays.users ADD COLUMN IF NOT EXISTS shaba_verification_status VARCHAR(20) NOT NULL DEFAULT 'not_submitted';

DO $$ BEGIN
  ALTER TABLE stays.users DROP CONSTRAINT IF EXISTS users_shaba_status_chk;
  ALTER TABLE stays.users ADD CONSTRAINT users_shaba_status_chk
    CHECK (shaba_verification_status IN ('not_submitted', 'pending', 'verified', 'rejected'));
EXCEPTION WHEN others THEN NULL;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_national_id
  ON stays.users (national_id) WHERE national_id IS NOT NULL;

-- ── 4. تسویه‌حساب میزبان — مدل شبا/کیف‌پول (Stripe columns remain) ─

ALTER TABLE stays.payouts ADD COLUMN IF NOT EXISTS method VARCHAR(20) NOT NULL DEFAULT 'wallet_manual';
ALTER TABLE stays.payouts ADD COLUMN IF NOT EXISTS shaba_number_snapshot VARCHAR(26);
ALTER TABLE stays.payouts ADD COLUMN IF NOT EXISTS requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE stays.payouts ADD COLUMN IF NOT EXISTS admin_note TEXT NOT NULL DEFAULT '';
ALTER TABLE stays.payouts ADD COLUMN IF NOT EXISTS processed_by_admin_id INTEGER;
ALTER TABLE stays.payouts ADD COLUMN IF NOT EXISTS bank_tracking_code VARCHAR(64);

DO $$ BEGIN
  ALTER TABLE stays.payouts
    ADD CONSTRAINT payouts_processed_by_admin_id_fkey
    FOREIGN KEY (processed_by_admin_id) REFERENCES stays.users(id) ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE stays.payouts DROP CONSTRAINT IF EXISTS payouts_method_chk;
  ALTER TABLE stays.payouts ADD CONSTRAINT payouts_method_chk
    CHECK (method IN ('wallet_manual', 'wallet_batch_api', 'stripe'));
EXCEPTION WHEN others THEN NULL;
END $$;

-- Merge v1 statuses with Iran payout lifecycle (processing / rejected)
DO $$ BEGIN
  ALTER TABLE stays.payouts DROP CONSTRAINT IF EXISTS payouts_status_chk;
  ALTER TABLE stays.payouts ADD CONSTRAINT payouts_status_chk
    CHECK (status IN (
      'pending', 'processing', 'scheduled', 'paid',
      'failed', 'rejected', 'cancelled', 'succeeded'
    ));
EXCEPTION WHEN others THEN NULL;
END $$;

-- ── 5. OTP موبایل ──────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS stays.otp_codes (
  id           BIGSERIAL PRIMARY KEY,
  phone        VARCHAR(20) NOT NULL,
  code_hash    VARCHAR(255) NOT NULL,
  purpose      VARCHAR(24) NOT NULL DEFAULT 'phone_verification',
  attempts     SMALLINT NOT NULL DEFAULT 0,
  max_attempts SMALLINT NOT NULL DEFAULT 5,
  expires_at   TIMESTAMPTZ NOT NULL,
  consumed_at  TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT otp_purpose_chk CHECK (purpose IN ('phone_verification', 'login', 'password_reset'))
);

CREATE INDEX IF NOT EXISTS idx_otp_phone_active ON stays.otp_codes(phone, expires_at DESC)
  WHERE consumed_at IS NULL;

-- ── 6. Co-host واقعی (active grants; invites remain separate)
-- NOTE: reforms_v1 also introduced stays.listing_members (per-listing roles).
-- cohosts is host-scoped (± optional listing_id). App layer must choose which
-- table is source of truth — both are kept for now.

CREATE TABLE IF NOT EXISTS stays.cohosts (
  id             SERIAL PRIMARY KEY,
  host_id        INTEGER NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  cohost_user_id INTEGER NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  listing_id     INTEGER REFERENCES stays.listings(id) ON DELETE CASCADE,
  permissions    JSONB NOT NULL DEFAULT '{"manage_calendar":true,"respond_messages":true,"manage_pricing":false,"view_financials":false}'::jsonb,
  invite_id      INTEGER REFERENCES stays.cohost_invites(id) ON DELETE SET NULL,
  status         VARCHAR(20) NOT NULL DEFAULT 'active',
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT cohosts_status_chk CHECK (status IN ('active', 'revoked')),
  UNIQUE (host_id, cohost_user_id, listing_id)
);

CREATE INDEX IF NOT EXISTS idx_cohosts_cohost_user ON stays.cohosts(cohost_user_id, status);
CREATE INDEX IF NOT EXISTS idx_cohosts_host ON stays.cohosts(host_id, status);
CREATE INDEX IF NOT EXISTS idx_cohosts_listing ON stays.cohosts(listing_id) WHERE listing_id IS NOT NULL;

-- ── 7. گیفت‌کارت واقعی ─────────────────────────────────────────────

ALTER TABLE stays.gift_cards ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'active';
ALTER TABLE stays.gift_cards ADD COLUMN IF NOT EXISTS purchased_by_user_id INTEGER;
ALTER TABLE stays.gift_cards ADD COLUMN IF NOT EXISTS recipient_email VARCHAR(255);
ALTER TABLE stays.gift_cards ADD COLUMN IF NOT EXISTS redeemed_by_user_id INTEGER;
ALTER TABLE stays.gift_cards ADD COLUMN IF NOT EXISTS redeemed_at TIMESTAMPTZ;
ALTER TABLE stays.gift_cards ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;
ALTER TABLE stays.gift_cards ADD COLUMN IF NOT EXISTS payment_id BIGINT;

-- Drop draft FK name if present from older drafts
DO $$ BEGIN
  ALTER TABLE stays.gift_cards DROP CONSTRAINT IF EXISTS gift_cards_zarinpal_tx_id_fkey;
EXCEPTION WHEN undefined_column THEN NULL;
END $$;
ALTER TABLE stays.gift_cards DROP COLUMN IF EXISTS zarinpal_tx_id;

DO $$ BEGIN
  ALTER TABLE stays.gift_cards
    ADD CONSTRAINT gift_cards_purchased_by_user_id_fkey
    FOREIGN KEY (purchased_by_user_id) REFERENCES stays.users(id) ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE stays.gift_cards
    ADD CONSTRAINT gift_cards_redeemed_by_user_id_fkey
    FOREIGN KEY (redeemed_by_user_id) REFERENCES stays.users(id) ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE stays.gift_cards
    ADD CONSTRAINT gift_cards_payment_id_fkey
    FOREIGN KEY (payment_id) REFERENCES stays.payments(id) ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE stays.gift_cards DROP CONSTRAINT IF EXISTS gift_cards_status_chk;
  ALTER TABLE stays.gift_cards ADD CONSTRAINT gift_cards_status_chk
    CHECK (status IN ('active', 'redeemed', 'expired', 'cancelled'));
EXCEPTION WHEN others THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS idx_gift_cards_status ON stays.gift_cards(status);

-- ── 8. معرفی (Referral) ────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS stays.referral_rewards (
  id                 SERIAL PRIMARY KEY,
  referrer_user_id   INTEGER NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  referred_user_id   INTEGER NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  trigger_booking_id INTEGER REFERENCES stays.bookings(id) ON DELETE SET NULL,
  reward_amount      BIGINT NOT NULL,
  wallet_tx_id       BIGINT REFERENCES stays.wallet_transactions(id) ON DELETE SET NULL,
  status             VARCHAR(20) NOT NULL DEFAULT 'pending',
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT referral_rewards_status_chk CHECK (status IN ('pending', 'granted', 'reversed')),
  UNIQUE (referred_user_id)
);

ALTER TABLE stays.users ADD COLUMN IF NOT EXISTS referred_by_user_id INTEGER;
DO $$ BEGIN
  ALTER TABLE stays.users
    ADD CONSTRAINT users_referred_by_user_id_fkey
    FOREIGN KEY (referred_by_user_id) REFERENCES stays.users(id) ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS idx_referral_rewards_referrer
  ON stays.referral_rewards(referrer_user_id, status);

-- ── 9. لاگ پیامک ───────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS stays.sms_log (
  id                  BIGSERIAL PRIMARY KEY,
  phone               VARCHAR(20) NOT NULL,
  event_type          VARCHAR(40) NOT NULL,
  provider            VARCHAR(20) NOT NULL DEFAULT 'kavenegar',
  status              VARCHAR(20) NOT NULL DEFAULT 'queued',
  provider_message_id VARCHAR(64),
  error_message       TEXT,
  attempts            SMALLINT NOT NULL DEFAULT 0,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  sent_at             TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_sms_log_phone ON stays.sms_log(phone, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sms_log_status ON stays.sms_log(status) WHERE status IN ('queued', 'failed');
