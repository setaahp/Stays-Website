export function slugUsername(input: string): string {
  const base = input
    .trim()
    .toLowerCase()
    .replace(/@.+$/, '')
    .replace(/[^a-z0-9_\u0600-\u06FF]+/gi, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
  return base || 'user';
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
