-- Auth token denylist + refresh token registry (idempotent)

CREATE TABLE IF NOT EXISTS stays.auth_token_denylist (
  jti TEXT PRIMARY KEY,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_auth_token_denylist_expires
  ON stays.auth_token_denylist (expires_at);

CREATE TABLE IF NOT EXISTS stays.auth_refresh_tokens (
  jti TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  replaced_by_jti TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_auth_refresh_tokens_user
  ON stays.auth_refresh_tokens (user_id)
  WHERE revoked_at IS NULL;
