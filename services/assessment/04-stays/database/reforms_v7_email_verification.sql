-- =============================================================================
-- reforms_v7_email_verification.sql
-- Phase 3 — real email verification (SMTP link tokens)
-- Applied after reforms_v6_host_payout_shaba.sql on service boot / db:init.
-- Idempotent — safe to re-run.
-- =============================================================================

ALTER TABLE stays.users ADD COLUMN IF NOT EXISTS email_verified_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS stays.email_verification_tokens (
  id          BIGSERIAL PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  token_hash  TEXT NOT NULL,
  expires_at  TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_email_verification_token_hash
  ON stays.email_verification_tokens (token_hash);

CREATE INDEX IF NOT EXISTS idx_email_verification_user_active
  ON stays.email_verification_tokens (user_id, expires_at DESC)
  WHERE consumed_at IS NULL;

COMMENT ON TABLE stays.email_verification_tokens IS
  'One-time email verification links (token_hash = SHA-256 of raw token).';
