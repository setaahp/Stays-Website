import { createHash, randomUUID } from 'node:crypto';
import { pool } from '../db.js';

export function newTokenJti(): string {
  return randomUUID();
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export async function isJtiDenied(jti: string): Promise<boolean> {
  const row = await pool.query(
    `SELECT 1 FROM stays.auth_token_denylist
     WHERE jti = $1 AND expires_at > NOW()
     LIMIT 1`,
    [jti],
  );
  return (row.rowCount ?? 0) > 0;
}

/** Deny a jti until its natural JWT expiry (required for logout / refresh rotation). */
export async function denyJti(jti: string, expiresAt: Date): Promise<void> {
  const exp = expiresAt.getTime() > Date.now() ? expiresAt : new Date(Date.now() + 60_000);
  await pool.query(
    `INSERT INTO stays.auth_token_denylist (jti, expires_at)
     VALUES ($1, $2)
     ON CONFLICT (jti) DO UPDATE SET expires_at = GREATEST(stays.auth_token_denylist.expires_at, EXCLUDED.expires_at)`,
    [jti, exp.toISOString()],
  );
}

export async function storeRefreshToken(input: {
  jti: string;
  userId: number;
  token: string;
  expiresAt: Date;
}): Promise<void> {
  await pool.query(
    `INSERT INTO stays.auth_refresh_tokens (jti, user_id, token_hash, expires_at)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (jti) DO NOTHING`,
    [input.jti, input.userId, hashToken(input.token), input.expiresAt.toISOString()],
  );
}

export async function findActiveRefreshToken(jti: string): Promise<{
  jti: string;
  user_id: number;
  token_hash: string;
  expires_at: Date;
} | null> {
  const row = await pool.query(
    `SELECT jti, user_id, token_hash, expires_at
     FROM stays.auth_refresh_tokens
     WHERE jti = $1
       AND revoked_at IS NULL
       AND expires_at > NOW()
     LIMIT 1`,
    [jti],
  );
  return row.rows[0] ?? null;
}

export async function revokeRefreshToken(jti: string, replacedByJti?: string): Promise<void> {
  await pool.query(
    `UPDATE stays.auth_refresh_tokens
     SET revoked_at = NOW(),
         replaced_by_jti = COALESCE($2, replaced_by_jti)
     WHERE jti = $1 AND revoked_at IS NULL`,
    [jti, replacedByJti ?? null],
  );
}

/** Logout / session hardening — invalidate all active refresh sessions for a user. */
export async function revokeAllUserRefreshTokens(userId: number): Promise<void> {
  await pool.query(
    `UPDATE stays.auth_refresh_tokens
     SET revoked_at = NOW()
     WHERE user_id = $1 AND revoked_at IS NULL`,
    [userId],
  );
}

/** Best-effort cleanup of expired denylist rows (called occasionally). */
export async function purgeExpiredDenylist(limit = 500): Promise<number> {
  const row = await pool.query(
    `WITH doomed AS (
       SELECT jti FROM stays.auth_token_denylist
       WHERE expires_at <= NOW()
       LIMIT $1
     )
     DELETE FROM stays.auth_token_denylist d
     USING doomed
     WHERE d.jti = doomed.jti
     RETURNING d.jti`,
    [limit],
  );
  return row.rowCount ?? 0;
}
