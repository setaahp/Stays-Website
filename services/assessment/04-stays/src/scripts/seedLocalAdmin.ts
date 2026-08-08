/**
 * Local/dev only — set stays.users.is_admin = true for a known demo account.
 * Does NOT use email heuristics at runtime; admins are explicit DB flags.
 *
 * Usage:
 *   npx tsx src/scripts/seedLocalAdmin.ts
 *   npx tsx src/scripts/seedLocalAdmin.ts --email=host@stays.demo
 *
 * Refuses to run when NODE_ENV=production.
 */
import 'dotenv/config';
import { pool, ensureDatabaseReady } from '../db.js';

const DEFAULT_EMAIL = 'host@stays.demo';

async function main() {
  if (process.env.NODE_ENV === 'production') {
    console.error('[seedLocalAdmin] refused: NODE_ENV=production');
    process.exit(1);
  }

  await ensureDatabaseReady();

  const arg = process.argv.find((a) => a.startsWith('--email='));
  const email = (arg?.slice('--email='.length) || process.env.STAYS_LOCAL_ADMIN_EMAIL || DEFAULT_EMAIL)
    .trim()
    .toLowerCase();

  const updated = await pool.query(
    `UPDATE stays.users
     SET is_admin = true
     WHERE LOWER(email) = $1
     RETURNING id, email, is_admin, is_host`,
    [email],
  );

  if (!updated.rows[0]) {
    console.error(`[seedLocalAdmin] no user with email=${email}`);
    process.exit(1);
  }

  console.log('[seedLocalAdmin] ok', updated.rows[0]);
  await pool.end();
}

main().catch(async (err) => {
  console.error('[seedLocalAdmin] failed:', err);
  try {
    await pool.end();
  } catch {
    /* ignore */
  }
  process.exit(1);
});
