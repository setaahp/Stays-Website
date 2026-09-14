export const USERNAME_MAX_LENGTH = 40;

/** Allowed chars match slugUsername: Latin alnum, underscore, Persian letters. */
const USERNAME_CHAR_RE = /^[a-z0-9_\u0600-\u06FF]+$/i;

export function slugUsername(input: string): string {
  const base = input
    .trim()
    .toLowerCase()
    .replace(/@.+$/, '')
    .replace(/[^a-z0-9_\u0600-\u06FF]+/gi, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, USERNAME_MAX_LENGTH);
  return base || 'user';
}

/**
 * Strict validation for explicit signup usernames (no auto-slug from email).
 * Returns normalized lowercase username or null when invalid.
 */
export function normalizeRequiredUsername(raw: string | undefined | null): string | null {
  if (raw == null) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.length > USERNAME_MAX_LENGTH) return null;
  if (!USERNAME_CHAR_RE.test(trimmed)) return null;
  if (trimmed.startsWith('_') || trimmed.endsWith('_')) return null;
  const normalized = trimmed.toLowerCase();
  if (!normalized) return null;
  return normalized;
}

export async function uniqueUsername(
  pool: { query: (sql: string, params?: unknown[]) => Promise<{ rows: Array<{ username?: string }> }> },
  preferred: string,
): Promise<string> {
  let candidate = slugUsername(preferred);
  let n = 0;
  for (;;) {
    const tryName = n === 0 ? candidate : `${candidate}_${n}`;
    const row = await pool.query(
      'SELECT username FROM stays.users WHERE LOWER(username) = LOWER($1) LIMIT 1',
      [tryName],
    );
    if (!row.rows[0]) return tryName;
    n += 1;
  }
}

export async function usernameTaken(
  pool: { query: (sql: string, params?: unknown[]) => Promise<{ rows: unknown[] }> },
  username: string,
): Promise<boolean> {
  const row = await pool.query(
    'SELECT 1 FROM stays.users WHERE LOWER(username) = LOWER($1) LIMIT 1',
    [username],
  );
  return row.rows.length > 0;
}
