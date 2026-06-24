import { Router } from 'express';
import bcrypt from 'bcrypt';
import { pool } from '../db.js';
import { requireAuth, signToken } from '../middleware/auth.js';
import { slugUsername, uniqueUsername } from '../lib/username.js';
import { onProfileActivity } from '../lib/processHooks.js';

const router = Router();

function mapUser(row: Record<string, unknown>) {
  return {
    id: row.id,
    email: row.email,
    username: row.username ?? null,
    full_name: row.full_name,
    is_host: row.is_host,
  };
}

router.post('/register', async (req, res) => {
  const { email, password, full_name, username, is_host } = req.body as {
    email?: string;
    password?: string;
    full_name?: string;
    username?: string;
    is_host?: boolean;
  };
  if (!email?.trim() || !password || !full_name?.trim()) {
    return res.status(400).json({ ok: false, error: 'email, password, full_name required' });
  }
  const hash = await bcrypt.hash(password, 10);
  const requested = username?.trim() || slugUsername(email);
  const finalUsername = await uniqueUsername(pool, requested);
  try {
    const row = await pool.query(
      `INSERT INTO stays.users (email, password_hash, full_name, username, is_host)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, email, username, full_name, is_host`,
      [email.trim().toLowerCase(), hash, full_name.trim(), finalUsername, !!is_host],
    );
    const user = row.rows[0];
    const token = signToken(user);
    return res.status(201).json({ ok: true, token, user: mapUser(user) });
  } catch (e: unknown) {
    if ((e as { code?: string }).code === '23505') {
      return res.status(409).json({ ok: false, error: 'Email or username already registered' });
    }
    throw e;
  }
});

router.post('/login', async (req, res) => {
  const { email, login, password } = req.body as {
    email?: string;
    login?: string;
    password?: string;
  };
  const identifier = (login ?? email)?.trim();
  if (!identifier || !password) {
    return res.status(400).json({ ok: false, error: 'login and password required' });
  }
  const lowered = identifier.toLowerCase();
  const row = await pool.query(
    `SELECT id, email, username, password_hash, full_name, is_host FROM stays.users
     WHERE email = $1 OR LOWER(username) = $1 OR LOWER(full_name) = $1`,
    [lowered],
  );
  const user = row.rows[0];
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    return res.status(401).json({ ok: false, error: 'Invalid credentials' });
  }
  const token = signToken({
    id: user.id,
    email: user.email,
    full_name: user.full_name,
    is_host: user.is_host,
  });
  onProfileActivity(user.id, 'VERIFY', 'login_success');
  return res.json({
    ok: true,
    token,
    user: mapUser(user),
  });
});

router.get('/me', requireAuth, async (req, res) => {
  const row = await pool.query(
    `SELECT id, email, username, full_name, avatar_url, is_host, email_verified, phone_verified, phone, created_at
     FROM stays.users WHERE id = $1`,
    [req.authUser!.id],
  );
  return res.json({ ok: true, user: row.rows[0] });
});

router.put('/profile', requireAuth, async (req, res) => {
  const { full_name, phone } = req.body as { full_name?: string; phone?: string };
  const row = await pool.query(
    `UPDATE stays.users SET
      full_name = COALESCE($2, full_name),
      phone = COALESCE($3, phone),
      email_verified = COALESCE(email_verified, false)
     WHERE id = $1
     RETURNING id, email, username, full_name, avatar_url, is_host, email_verified, phone_verified, phone`,
    [req.authUser!.id, full_name?.trim() ?? null, phone?.trim() ?? null],
  );
  onProfileActivity(req.authUser!.id, 'PROFILE_UPDATE', 'profile_edit');
  return res.json({ ok: true, user: row.rows[0] });
});

router.post('/verify', requireAuth, async (_req, res) => {
  await pool.query(
    `UPDATE stays.users SET email_verified = true, phone_verified = true WHERE id = $1`,
    [_req.authUser!.id],
  );
  onProfileActivity(_req.authUser!.id, 'VERIFY', 'verify_identity');
  return res.json({ ok: true, message: 'Demo verification applied' });
});

/** Demo/testing — switch between guest and host sandbox accounts */
router.post('/demo-switch', async (req, res) => {
  const role = (req.body as { role?: string }).role === 'host' ? 'host' : 'guest';
  const wantHost = role === 'host';

  const usernameCandidates = wantHost
    ? ['demo_host', 'user_host_01']
    : ['demo_guest', 'user_guest_01'];
  const emailCandidates = wantHost
    ? ['host@stays.demo', 'host@test.stays.sandbox']
    : ['guest@stays.demo', 'guest@test.stays.sandbox'];

  let user: Record<string, unknown> | undefined;

  for (const username of usernameCandidates) {
    const row = await pool.query(
      `SELECT id, email, username, password_hash, full_name, is_host FROM stays.users
       WHERE username = $1 LIMIT 1`,
      [username],
    );
    if (row.rows[0]) {
      user = row.rows[0];
      break;
    }
  }

  if (!user) {
    for (const email of emailCandidates) {
      const row = await pool.query(
        `SELECT id, email, username, password_hash, full_name, is_host FROM stays.users
         WHERE email = $1 LIMIT 1`,
        [email],
      );
      if (row.rows[0]) {
        user = row.rows[0];
        break;
      }
    }
  }

  if (!user) {
    return res.status(404).json({ ok: false, error: 'Demo user not found — restart stays API to seed' });
  }

  if (Boolean(user.is_host) !== wantHost) {
    await pool.query('UPDATE stays.users SET is_host = $1 WHERE id = $2', [wantHost, user.id]);
    user = { ...user, is_host: wantHost };
  }

  const token = signToken({
    id: user.id as number,
    email: user.email as string,
    full_name: user.full_name as string,
    is_host: user.is_host as boolean,
  });
  return res.json({
    ok: true,
    token,
    user: mapUser(user),
  });
});

router.get('/me/activity', requireAuth, async (req, res) => {
  const uid = req.authUser!.id;
  const trips = await pool.query(
    `SELECT id, status, check_in, check_out, total_price FROM stays.bookings WHERE guest_id = $1 ORDER BY created_at DESC LIMIT 5`,
    [uid],
  );
  const hostBookings = await pool.query(
    `SELECT b.id, b.status, b.check_in, l.title FROM stays.bookings b
     JOIN stays.listings l ON l.id = b.listing_id WHERE l.host_id = $1 ORDER BY b.created_at DESC LIMIT 5`,
    [uid],
  );
  onProfileActivity(uid, 'ACTIVITY_VIEW', 'activity_dashboard');
  return res.json({
    ok: true,
    data: {
      recent_trips: trips.rows,
      recent_host_reservations: hostBookings.rows,
    },
  });
});

export default router;
