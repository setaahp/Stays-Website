import 'dotenv/config';
import bcrypt from 'bcrypt';
import { ensureDatabaseReady, pool } from '../src/db.ts';

async function main() {
  await ensureDatabaseReady();

  const password = 'VerifyRoleFix1!';
  const cases = ['spoof-admin@evil.example', 'admin@stays.demo', 'host@stays.demo.fake'];

  for (const email of cases) {
    await pool.query('DELETE FROM stays.users WHERE email = $1', [email]);
    const hash = await bcrypt.hash(password, 10);
    const username = `u_${email.replace(/[^a-z0-9]/gi, '_').slice(0, 24)}`;
    const ins = await pool.query(
      `INSERT INTO stays.users (email, password_hash, full_name, username, is_host, is_admin)
       VALUES ($1, $2, $3, $4, false, false)
       RETURNING id, email, is_host, is_admin`,
      [email, hash, 'Spoof', username],
    );
    const row = ins.rows[0];
    if (row.is_admin || row.is_host) {
      console.error('FAIL elevated for', email, row);
      process.exit(1);
    }
    console.log('OK non-elevated:', row.email, { is_admin: row.is_admin, is_host: row.is_host });
  }

  const email = 'client-flag-admin@example.com';
  await pool.query('DELETE FROM stays.users WHERE email = $1', [email]);
  const hash = await bcrypt.hash(password, 10);
  const ins = await pool.query(
    `INSERT INTO stays.users (email, password_hash, full_name, username, is_host, is_admin)
     VALUES ($1, $2, 'X', 'client_flag_admin', false, false)
     RETURNING is_admin, is_host`,
    [email, hash],
  );
  console.log('OK client-flag simulation:', ins.rows[0]);

  const review = await pool.query(
    `SELECT user_id, email, reason, reviewed_at IS NULL AS pending
     FROM stays.admin_privilege_review
     ORDER BY flagged_at DESC
     LIMIT 30`,
  );
  console.log('admin_privilege_review count=', review.rowCount);
  for (const r of review.rows) {
    console.log('  FLAG', r);
  }

  await pool.query('DELETE FROM stays.users WHERE email = ANY($1::text[])', [[...cases, email]]);
  await pool.end();
  console.log('OK verification complete');
}

main().catch(async (err) => {
  console.error(err);
  try {
    await pool.end();
  } catch {
    /* ignore */
  }
  process.exit(1);
});
