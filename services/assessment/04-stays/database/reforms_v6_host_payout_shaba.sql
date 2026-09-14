-- =============================================================================
-- reforms_v6_host_payout_shaba.sql
-- Phase 2 — Host payout (Iran SHABA / IBAN on host profile)
-- Applied after reforms_v5_listing_wizard_metadata.sql on service boot / db:init.
-- Idempotent — safe to re-run.
--
-- Note: base columns were introduced in reforms_v2_iran.sql; this migration
-- documents the Phase 2 contract and adds format enforcement + lookup indexes.
-- =============================================================================

-- ── Host profile: Iranian SHABA (IBAN) ───────────────────────────────────────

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

-- IR + 24 digits (Iranian IBAN / Sheba), e.g. IRxxxxxxxxxxxxxxxxxxxxxxxx
DO $$ BEGIN
  ALTER TABLE stays.users DROP CONSTRAINT IF EXISTS users_shaba_number_format_chk;
  ALTER TABLE stays.users ADD CONSTRAINT users_shaba_number_format_chk
    CHECK (shaba_number IS NULL OR shaba_number ~ '^IR[0-9]{24}$');
EXCEPTION WHEN others THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS idx_users_shaba_number
  ON stays.users (shaba_number)
  WHERE shaba_number IS NOT NULL;

COMMENT ON COLUMN stays.users.shaba_number IS
  'Host payout SHABA (Iranian IBAN): IR + 24 digits. Required before guest booking.';
COMMENT ON COLUMN stays.users.shaba_owner_name IS
  'Account holder name as registered with the bank (for manual settlement).';
COMMENT ON COLUMN stays.users.shaba_verification_status IS
  'not_submitted | pending | verified | rejected — admin/manual review for Phase 2 v1.';
