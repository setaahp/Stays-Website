-- =============================================================================
-- reforms_v8_email_otp.sql
-- Email one-time login codes: store OTP by email (phone column becomes nullable).
-- Applied after reforms_v7_email_verification.sql on service boot / db:init.
-- Idempotent — safe to re-run.
-- =============================================================================

ALTER TABLE stays.otp_codes ALTER COLUMN phone DROP NOT NULL;

ALTER TABLE stays.otp_codes ADD COLUMN IF NOT EXISTS email VARCHAR(320);

ALTER TABLE stays.otp_codes DROP CONSTRAINT IF EXISTS otp_purpose_chk;
ALTER TABLE stays.otp_codes ADD CONSTRAINT otp_purpose_chk
  CHECK (purpose IN ('phone_verification', 'login', 'password_reset', 'email_login'));

ALTER TABLE stays.otp_codes DROP CONSTRAINT IF EXISTS otp_codes_target_chk;
ALTER TABLE stays.otp_codes ADD CONSTRAINT otp_codes_target_chk
  CHECK (
    (phone IS NOT NULL AND email IS NULL)
    OR (phone IS NULL AND email IS NOT NULL)
  );

CREATE INDEX IF NOT EXISTS idx_otp_email_active
  ON stays.otp_codes (LOWER(email), expires_at DESC)
  WHERE consumed_at IS NULL AND email IS NOT NULL;

COMMENT ON COLUMN stays.otp_codes.email IS
  'Normalized email for purpose=email_login OTPs; mutually exclusive with phone.';
