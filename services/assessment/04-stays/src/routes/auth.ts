import { Router } from 'express';
import bcrypt from 'bcrypt';
import { pool } from '../db.js';
import {
  issueTokenPair,
  logoutTokens,
  requireAuth,
  rotateRefreshToken,
} from '../middleware/auth.js';
import {
  loginAccountLimiter,
  loginIpLimiter,
  passwordIpLimiter,
  passwordUserLimiter,
  refreshIpLimiter,
  registerIpLimiter,
  verifyUserLimiter,
} from '../middleware/rateLimits.js';
import { requireDemoSandbox, requireNonProduction } from '../middleware/requireDemoSandbox.js';
import { slugUsername, uniqueUsername } from '../lib/username.js';
import { onProfileActivity } from '../lib/processHooks.js';
import { INVALID_CREDENTIALS, passwordsMatchAntiEnum } from '../lib/authCredentials.js';

const router = Router();

const PROFILE_SELECT = `
  id, email, username, full_name, avatar_url, is_host, is_admin, email_verified, phone_verified,
  identity_verified, phone, notification_prefs, created_at,
  preferred_first_name, residential_address, mailing_address,
  emergency_contact_name, emergency_contact_phone, show_read_receipts, deactivated_at,
  COALESCE(profile_prompts, '{}'::jsonb) AS profile_prompts,
  profile_intro,
  COALESCE(travel_stamps, '{"show_public":true,"places":[null,null,null,null,null]}'::jsonb) AS travel_stamps
`;

function mapUser(row: Record<string, unknown>) {
  return {
    id: row.id,
    email: row.email,
    username: row.username ?? null,
    full_name: row.full_name,
    is_host: row.is_host,
    is_admin: Boolean(row.is_admin),
  };
}

router.post('/register', registerIpLimiter, async (req, res) => {
  const { email, password, full_name, username } = req.body as {
    email?: string;
    password?: string;
    full_name?: string;
    username?: string;
    is_host?: boolean;
    is_admin?: boolean;
  };
  // Client-submitted role flags are intentionally ignored.
  void (req.body as { is_host?: unknown; is_admin?: unknown }).is_host;
  void (req.body as { is_admin?: unknown }).is_admin;
  if (!email?.trim() || !password || !full_name?.trim()) {
    return res.status(400).json({ ok: false, error: 'email, password, full_name required' });
  }
  const hash = await bcrypt.hash(password, 10);
  const requested = username?.trim() || slugUsername(email);
  const finalUsername = await uniqueUsername(pool, requested);
  try {
    const row = await pool.query(
      `INSERT INTO stays.users (email, password_hash, full_name, username, is_host, is_admin)
       VALUES ($1, $2, $3, $4, false, false)
       RETURNING id, email, username, full_name, is_host, is_admin`,
      [email.trim().toLowerCase(), hash, full_name.trim(), finalUsername],
    );
    const user = row.rows[0];
    const tokens = await issueTokenPair({
      id: user.id,
      email: user.email,
      full_name: user.full_name,
      is_host: user.is_host,
    });
    return res.status(201).json({
      ok: true,
      token: tokens.token,
      access_token: tokens.access_token,
      refresh_token: tokens.refresh_token,
      expires_in: tokens.expires_in,
      user: mapUser(user),
    });
  } catch (e: unknown) {
    if ((e as { code?: string }).code === '23505') {
      return res.status(409).json({ ok: false, error: 'Email or username already registered' });
    }
    throw e;
  }
});

router.post('/login', loginIpLimiter, loginAccountLimiter, async (req, res) => {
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
    `SELECT id, email, username, password_hash, full_name, is_host, is_admin, deactivated_at FROM stays.users
     WHERE email = $1 OR LOWER(username) = $1 OR LOWER(full_name) = $1`,
    [lowered],
  );
  const user = row.rows[0] as
    | {
        id: number;
        email: string;
        username: string | null;
        password_hash: string;
        full_name: string;
        is_host: boolean;
        is_admin: boolean;
        deactivated_at: string | null;
      }
    | undefined;

  // Always bcrypt-compare (dummy hash if no user) so timing/body match for missing vs wrong password.
  const passwordOk = await passwordsMatchAntiEnum(password, user?.password_hash);
  if (!user || !passwordOk) {
    return res.status(401).json({ ok: false, error: INVALID_CREDENTIALS });
  }
  if (user.deactivated_at) {
    // Authenticated identity with correct password, but account is blocked.
    return res.status(403).json({ ok: false, error: 'Account deactivated' });
  }
  const tokens = await issueTokenPair({
    id: user.id,
    email: user.email,
    full_name: user.full_name,
    is_host: user.is_host,
  });
  onProfileActivity(user.id, 'VERIFY', 'login_success');
  return res.json({
    ok: true,
    token: tokens.token,
    access_token: tokens.access_token,
    refresh_token: tokens.refresh_token,
    expires_in: tokens.expires_in,
    user: mapUser(user),
  });
});

router.post('/refresh', refreshIpLimiter, async (req, res) => {
  const refreshToken = String(
    (req.body as { refresh_token?: string; refreshToken?: string })?.refresh_token ??
      (req.body as { refreshToken?: string })?.refreshToken ??
      '',
  ).trim();
  if (!refreshToken) {
    return res.status(400).json({ ok: false, error: 'refresh_token required' });
  }
  try {
    const tokens = await rotateRefreshToken(refreshToken);
    return res.json({
      ok: true,
      token: tokens.token,
      access_token: tokens.access_token,
      refresh_token: tokens.refresh_token,
      expires_in: tokens.expires_in,
    });
  } catch (err) {
    const code =
      err && typeof err === 'object' && 'code' in err ? String((err as { code: string }).code) : '';
    return res.status(401).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Invalid refresh token',
      code: code || 'INVALID_REFRESH',
    });
  }
});

router.post('/logout', requireAuth, async (req, res) => {
  const refreshToken = String(
    (req.body as { refresh_token?: string })?.refresh_token ?? '',
  ).trim();
  await logoutTokens({
    accessJti: req.authJti!,
    accessExp: req.authTokenExp ?? new Date(Date.now() + 15 * 60 * 1000),
    refreshToken: refreshToken || null,
  });
  return res.json({ ok: true });
});

router.get('/me', requireAuth, async (req, res) => {
  const row = await pool.query(`SELECT ${PROFILE_SELECT} FROM stays.users WHERE id = $1`, [
    req.authUser!.id,
  ]);
  return res.json({ ok: true, user: row.rows[0] });
});

router.put('/profile', requireAuth, async (req, res) => {
  const {
    full_name,
    phone,
    notification_prefs,
    preferred_first_name,
    residential_address,
    mailing_address,
    emergency_contact_name,
    emergency_contact_phone,
    show_read_receipts,
    avatar_url,
    profile_prompts,
    profile_intro,
    travel_stamps,
  } = req.body as {
    full_name?: string;
    phone?: string;
    notification_prefs?: { email?: boolean; sms?: boolean; in_app?: boolean };
    preferred_first_name?: string | null;
    residential_address?: string | null;
    mailing_address?: string | null;
    emergency_contact_name?: string | null;
    emergency_contact_phone?: string | null;
    show_read_receipts?: boolean;
    avatar_url?: string | null;
    profile_prompts?: Record<string, string | null | undefined> | null;
    profile_intro?: string | null;
    travel_stamps?: {
      show_public?: boolean;
      places?: Array<{ name?: string; country?: string; flag?: string } | null>;
    } | null;
  };

  let prefsJson: string | null = null;
  if (notification_prefs && typeof notification_prefs === 'object') {
    prefsJson = JSON.stringify({
      email: notification_prefs.email !== false,
      sms: notification_prefs.sms === true,
      in_app: notification_prefs.in_app !== false,
    });
  }

  let promptsJson: string | null = null;
  let promptsDelete: string[] = [];
  let promptsProvided = false;
  if (profile_prompts && typeof profile_prompts === 'object') {
    promptsProvided = true;
    const cleaned: Record<string, string> = {};
    for (const [k, v] of Object.entries(profile_prompts)) {
      if (typeof k !== 'string' || !k.trim()) continue;
      const key = k.trim();
      const text = typeof v === 'string' ? v.trim() : '';
      if (text) cleaned[key] = text.slice(0, 500);
      else promptsDelete.push(key);
    }
    promptsJson = JSON.stringify(cleaned);
  }

  let stampsJson: string | null = null;
  let stampsProvided = false;
  if (travel_stamps && typeof travel_stamps === 'object') {
    stampsProvided = true;
    const placesIn = Array.isArray(travel_stamps.places) ? travel_stamps.places : [];
    const places = Array.from({ length: 5 }, (_, i) => {
      const p = placesIn[i];
      if (!p || typeof p !== 'object') return null;
      const name = typeof p.name === 'string' ? p.name.trim().slice(0, 120) : '';
      if (!name) return null;
      return {
        name,
        country: typeof p.country === 'string' ? p.country.trim().slice(0, 80) : '',
        flag: typeof p.flag === 'string' ? p.flag.trim().slice(0, 8) : '',
      };
    });
    stampsJson = JSON.stringify({
      show_public: travel_stamps.show_public !== false,
      places,
    });
  }

  const phoneProvided = phone !== undefined;
  const phoneVal = phoneProvided ? (phone?.trim() ?? '') : null;
  const avatarProvided = avatar_url !== undefined;
  const avatarVal = avatarProvided ? (typeof avatar_url === 'string' ? avatar_url.trim() || null : null) : null;
  const introProvided = profile_intro !== undefined;
  const introVal = introProvided
    ? (typeof profile_intro === 'string' ? profile_intro.trim().slice(0, 500) || null : null)
    : null;

  const row = await pool.query(
    `UPDATE stays.users SET
      full_name = COALESCE($2, full_name),
      phone = CASE WHEN $3::boolean THEN $4 ELSE phone END,
      phone_verified = CASE
        WHEN $3::boolean AND COALESCE($4, '') IS DISTINCT FROM COALESCE(phone, '') THEN false
        ELSE phone_verified
      END,
      notification_prefs = COALESCE($5::jsonb, notification_prefs),
      preferred_first_name = CASE WHEN $6::boolean THEN $7 ELSE preferred_first_name END,
      residential_address = CASE WHEN $8::boolean THEN $9 ELSE residential_address END,
      mailing_address = CASE WHEN $10::boolean THEN $11 ELSE mailing_address END,
      emergency_contact_name = CASE WHEN $12::boolean THEN $13 ELSE emergency_contact_name END,
      emergency_contact_phone = CASE WHEN $14::boolean THEN $15 ELSE emergency_contact_phone END,
      show_read_receipts = COALESCE($16, show_read_receipts),
      avatar_url = CASE WHEN $17::boolean THEN $18 ELSE avatar_url END,
      profile_prompts = CASE
        WHEN $19::boolean THEN
          (COALESCE(profile_prompts, '{}'::jsonb) || COALESCE($20::jsonb, '{}'::jsonb))
            - COALESCE($21::text[], ARRAY[]::text[])
        ELSE profile_prompts
      END,
      profile_intro = CASE WHEN $22::boolean THEN $23 ELSE profile_intro END,
      travel_stamps = CASE WHEN $24::boolean THEN COALESCE($25::jsonb, travel_stamps) ELSE travel_stamps END,
      email_verified = COALESCE(email_verified, false)
     WHERE id = $1
     RETURNING ${PROFILE_SELECT}`,
    [
      req.authUser!.id,
      full_name?.trim() ?? null,
      phoneProvided,
      phoneVal,
      prefsJson,
      preferred_first_name !== undefined,
      preferred_first_name?.trim() || null,
      residential_address !== undefined,
      residential_address?.trim() || null,
      mailing_address !== undefined,
      mailing_address?.trim() || null,
      emergency_contact_name !== undefined,
      emergency_contact_name?.trim() || null,
      emergency_contact_phone !== undefined,
      emergency_contact_phone?.trim() || null,
      show_read_receipts !== undefined ? show_read_receipts : null,
      avatarProvided,
      avatarVal,
      promptsProvided,
      promptsJson ?? '{}',
      promptsDelete,
      introProvided,
      introVal,
      stampsProvided,
      stampsJson,
    ],
  );
  onProfileActivity(req.authUser!.id, 'PROFILE_UPDATE', 'profile_edit');
  return res.json({ ok: true, user: row.rows[0] });
});

router.put('/password', passwordIpLimiter, requireAuth, passwordUserLimiter, async (req, res) => {
  const { current_password, new_password, confirm_password } = req.body as {
    current_password?: string;
    new_password?: string;
    confirm_password?: string;
  };
  if (!current_password || !new_password || !confirm_password) {
    return res.status(400).json({ ok: false, error: 'current_password, new_password, confirm_password required' });
  }
  if (new_password !== confirm_password) {
    return res.status(422).json({ ok: false, error: 'New passwords do not match' });
  }
  if (new_password.length < 6) {
    return res.status(422).json({ ok: false, error: 'Password must be at least 6 characters' });
  }
  const row = await pool.query(`SELECT password_hash FROM stays.users WHERE id = $1`, [req.authUser!.id]);
  const user = row.rows[0];
  if (!user || !(await passwordsMatchAntiEnum(current_password, user.password_hash))) {
    return res.status(401).json({ ok: false, error: 'Current password is incorrect' });
  }
  const hash = await bcrypt.hash(new_password, 10);
  await pool.query(`UPDATE stays.users SET password_hash = $2 WHERE id = $1`, [req.authUser!.id, hash]);
  onProfileActivity(req.authUser!.id, 'PROFILE_UPDATE', 'password_change');
  return res.json({ ok: true });
});

router.post('/deactivate', requireAuth, async (req, res) => {
  const { confirmation } = req.body as { confirmation?: string };
  const me = await pool.query(`SELECT email FROM stays.users WHERE id = $1`, [req.authUser!.id]);
  const email = String(me.rows[0]?.email ?? '').toLowerCase();
  if (!confirmation?.trim() || confirmation.trim().toLowerCase() !== email) {
    return res.status(400).json({ ok: false, error: 'Type your email address to confirm deactivation' });
  }
  await pool.query(`UPDATE stays.users SET deactivated_at = NOW() WHERE id = $1`, [req.authUser!.id]);
  onProfileActivity(req.authUser!.id, 'PROFILE_UPDATE', 'account_deactivate');
  return res.json({ ok: true });
});

/**
 * Demo verification — body may select channels.
 * Empty / legacy body verifies email + phone (keeps flow seeds working).
 * Host identity: `{ identity: true }` or `{ channel: "identity" }`.
 * Hard-blocked in production (404) regardless of PAYMENT_MODE; also needs demo sandbox.
 */
router.post(
  '/verify',
  requireNonProduction,
  requireDemoSandbox,
  requireAuth,
  verifyUserLimiter,
  async (req, res) => {
    const body = (req.body ?? {}) as {
      email?: boolean;
      phone?: boolean;
      identity?: boolean;
      channel?: string;
    };

    let email = body.email === true;
    let phone = body.phone === true;
    let identity = body.identity === true;

    if (body.channel === 'email') email = true;
    if (body.channel === 'phone') phone = true;
    if (body.channel === 'identity') identity = true;

    // Legacy / flow seed: no flags → verify email + phone
    if (!email && !phone && !identity) {
      email = true;
      phone = true;
    }

    await pool.query(
      `UPDATE stays.users SET
      email_verified = CASE WHEN $2 THEN true ELSE email_verified END,
      phone_verified = CASE WHEN $3 THEN true ELSE phone_verified END,
      identity_verified = CASE WHEN $4 THEN true ELSE identity_verified END
     WHERE id = $1`,
      [req.authUser!.id, email, phone, identity],
    );
    onProfileActivity(
      req.authUser!.id,
      'VERIFY',
      identity ? 'verify_identity' : email && phone ? 'verify_contact' : 'verify_partial',
    );

    const me = await pool.query(`SELECT ${PROFILE_SELECT} FROM stays.users WHERE id = $1`, [req.authUser!.id]);
    return res.json({
      ok: true,
      message: 'Demo verification applied',
      user: me.rows[0],
    });
  },
);
/**
 * @deprecated No-op for role flip. is_host is set only on listing publish
 * (completeWorkflow / POST /listings/:id/publish).
 */
router.post('/enable-host', requireAuth, async (req, res) => {
  const me = await pool.query(`SELECT ${PROFILE_SELECT} FROM stays.users WHERE id = $1`, [
    req.authUser!.id,
  ]);
  return res.json({
    ok: true,
    user: me.rows[0],
    deprecated: true,
    message: 'Use listing publish to become a host; is_host was not changed',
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
