-- Admin privilege review: flag is_admin users whose email matches the OLD
-- client-side heuristic (email contains 'admin' / known demo host emails).
-- Does NOT revoke access — output is for manual review only.

CREATE TABLE IF NOT EXISTS stays.admin_privilege_review (
  user_id INTEGER PRIMARY KEY REFERENCES stays.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  is_admin BOOLEAN NOT NULL,
  is_host BOOLEAN NOT NULL,
  reason TEXT NOT NULL,
  flagged_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_at TIMESTAMPTZ,
  notes TEXT
);

CREATE INDEX IF NOT EXISTS idx_admin_privilege_review_pending
  ON stays.admin_privilege_review (flagged_at DESC)
  WHERE reviewed_at IS NULL;

-- Flag current admins that match the retired email heuristic patterns.
INSERT INTO stays.admin_privilege_review (user_id, email, is_admin, is_host, reason)
SELECT
  u.id,
  u.email,
  u.is_admin,
  u.is_host,
  CASE
    WHEN LOWER(u.email) LIKE '%admin%' THEN 'email_contains_admin'
    WHEN LOWER(u.email) IN ('host@stays.demo', 'host@test.stays.sandbox') THEN 'demo_host_email_heuristic'
    ELSE 'unknown'
  END
FROM stays.users u
WHERE u.is_admin = true
  AND (
    LOWER(u.email) LIKE '%admin%'
    OR LOWER(u.email) IN ('host@stays.demo', 'host@test.stays.sandbox')
  )
ON CONFLICT (user_id) DO UPDATE SET
  email = EXCLUDED.email,
  is_admin = EXCLUDED.is_admin,
  is_host = EXCLUDED.is_host,
  reason = EXCLUDED.reason,
  flagged_at = NOW(),
  reviewed_at = NULL;

-- Also flag any other is_admin rows with no known grant audit (all admins until reviewed),
-- excluding those already inserted above — reason distinguishes seed/unknown grants.
INSERT INTO stays.admin_privilege_review (user_id, email, is_admin, is_host, reason)
SELECT
  u.id,
  u.email,
  u.is_admin,
  u.is_host,
  'is_admin_no_authenticated_grant_audit'
FROM stays.users u
WHERE u.is_admin = true
  AND NOT EXISTS (
    SELECT 1 FROM stays.admin_privilege_review r WHERE r.user_id = u.id
  )
ON CONFLICT (user_id) DO NOTHING;

-- Audit log for future authenticated admin grants (empty until used).
CREATE TABLE IF NOT EXISTS stays.admin_role_grants (
  id BIGSERIAL PRIMARY KEY,
  target_user_id INTEGER NOT NULL REFERENCES stays.users(id) ON DELETE CASCADE,
  actor_user_id INTEGER NOT NULL REFERENCES stays.users(id) ON DELETE RESTRICT,
  is_admin BOOLEAN NOT NULL,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_role_grants_target
  ON stays.admin_role_grants (target_user_id, created_at DESC);
