import { Router } from 'express';
import bcrypt from 'bcrypt';
import { pool } from '../db.js';
import {
  issueTokenPair,
  logoutTokens,
  optionalAuth,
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
  otpSendUserLimiter,
  otpSendIpLimiter,
  emailOtpSendIpLimiter,
  emailOtpSendAccountLimiter,
  emailOtpVerifyIpLimiter,
  emailOtpVerifyAccountLimiter,
} from '../middleware/rateLimits.js';
import { normalizeRequiredUsername, usernameTaken } from '../lib/username.js';
import { onProfileActivity } from '../lib/processHooks.js';
import { INVALID_CREDENTIALS, passwordsMatchAntiEnum } from '../lib/authCredentials.js';
import {
  HOST_SHABA_SELECT,
  normalizeIranSheba,
  validateIranSheba,
} from '../lib/hostPayout.js';
import { sendEmailVerification, verifyEmailToken } from '../lib/emailVerification.js';
import { issuePhoneOtp, verifyPhoneOtp, PhoneOtpError } from '../lib/phoneOtp.js';
import {
  issueEmailLoginOtp,
  verifyEmailLoginOtp,
  EmailOtpError,
} from '../lib/emailOtp.js';
import { validatePassword } from '../lib/passwordPolicy.js';
import {
  clearRefreshTokenCookie,
  readRefreshTokenCookie,
  setRefreshTokenCookie,
} from '../lib/refreshCookie.js';
import { revokeAllUserRefreshTokens } from '../lib/tokenDenylist.js';

const router = Router();

const PROFILE_SELECT = `
  id, email, username, full_name, avatar_url, is_host, is_admin, email_verified, email_verified_at, phone_verified,
  identity_verified, phone, notification_prefs, created_at,
  preferred_first_name, residential_address, mailing_address,
  emergency_contact_name, emergency_contact_phone, show_read_receipts, deactivated_at,
  COALESCE(profile_prompts, '{}'::jsonb) AS profile_prompts,
  profile_intro,
  COALESCE(travel_stamps, '{"show_public":true,"places":[null,null,null,null,null]}'::jsonb) AS travel_stamps,
  ${HOST_SHABA_SELECT}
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
    return res.status(400).json({
      ok: false,
      error: 'email, password, full_name, username required',
      code: 'REGISTER_FIELDS_REQUIRED',
    });
  }
  const finalUsername = normalizeRequiredUsername(username);
  if (!finalUsername) {
    const missing = !username?.trim();
    return res.status(422).json({
      ok: false,
      error: missing
        ? 'username required'
        : 'username required: 1–40 characters, letters (English/Persian), numbers, underscore; no leading/trailing underscore',
      code: missing ? 'USERNAME_REQUIRED' : 'USERNAME_INVALID',
    });
  }
  const passwordCheck = validatePassword(password);
  if (passwordCheck.ok === false) {
    return res.status(422).json({ ok: false, error: passwordCheck.message, code: passwordCheck.code });
  }
  if (await usernameTaken(pool, finalUsername)) {
    return res.status(409).json({
      ok: false,
      error: 'Username already registered',
      code: 'USERNAME_TAKEN',
    });
  }
  const hash = await bcrypt.hash(password, 10);
  try {
    const row = await pool.query(
      `INSERT INTO stays.users (email, password_hash, full_name, username, is_host, is_admin)
       VALUES ($1, $2, $3, $4, false, false)
       RETURNING id, email, username, full_name, is_host, is_admin`,
      [email.trim().toLowerCase(), hash, full_name.trim(), finalUsername],
    );
    const user = row.rows[0];
    void sendEmailVerification(user.id, user.email).catch((err) => {
      console.warn('[stays] register: verification email failed:', err);
    });
    const tokens = await issueTokenPair({
      id: user.id,
      email: user.email,
      full_name: user.full_name,
      is_host: user.is_host,
    });
    setRefreshTokenCookie(res, tokens.refresh_token);
    return res.status(201).json({
      ok: true,
      token: tokens.token,
      access_token: tokens.access_token,
      expires_in: tokens.expires_in,
      user: mapUser(user),
    });
  } catch (e: unknown) {
    if ((e as { code?: string }).code === '23505') {
      const constraint = String((e as { constraint?: string }).constraint ?? '');
      const detail = String((e as { detail?: string }).detail ?? '');
      const looksUsername =
        /username/i.test(constraint) || /username/i.test(detail) || /Key \(lower\(username\)\)/i.test(detail);
      if (looksUsername) {
        return res.status(409).json({
          ok: false,
          error: 'Username already registered',
          code: 'USERNAME_TAKEN',
        });
      }
      return res.status(409).json({
        ok: false,
        error: 'Email already registered',
        code: 'EMAIL_TAKEN',
      });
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
  setRefreshTokenCookie(res, tokens.refresh_token);
  return res.json({
    ok: true,
    token: tokens.token,
    access_token: tokens.access_token,
    expires_in: tokens.expires_in,
    user: mapUser(user),
  });
});

/** Public — email login OTP send (anti-enumeration: same message if unknown). */
router.post(
  '/email-otp/send',
  emailOtpSendIpLimiter,
  emailOtpSendAccountLimiter,
  async (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email : '';
    try {
      const result = await issueEmailLoginOtp(email);
      return res.json({ ok: true, message: result.message });
    } catch (err) {
      if (err instanceof EmailOtpError) {
        if (err.code === 'OTP_COOLDOWN') {
          return res.status(429).json({ ok: false, error: err.message, code: 'OTP_COOLDOWN' });
        }
        if (err.code === 'SMTP_NOT_CONFIGURED') {
          return res.status(503).json({ ok: false, error: err.message, code: 'SMTP_NOT_CONFIGURED' });
        }
        if (err.code === 'INVALID_EMAIL') {
          return res.status(400).json({ ok: false, error: err.message, code: 'INVALID_EMAIL' });
        }
        return res.status(400).json({ ok: false, error: err.message, code: err.code });
      }
      const message = err instanceof Error ? err.message : 'Failed to send verification code';
      return res.status(503).json({ ok: false, error: message, code: 'SMTP_SEND_FAILED' });
    }
  },
);

/** Public — verify email login OTP and issue the same JWT + refresh cookie as password login. */
router.post(
  '/email-otp/verify',
  emailOtpVerifyIpLimiter,
  emailOtpVerifyAccountLimiter,
  async (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email : '';
    const code = typeof req.body?.code === 'string' ? req.body.code : '';
    if (!email.trim() || !code.trim()) {
      return res.status(400).json({
        ok: false,
        error: 'email and code required',
        code: 'INVALID_OTP',
      });
    }
    const result = await verifyEmailLoginOtp(email, code);
    if (result.ok === false) {
      if (result.code === 'ACCOUNT_DEACTIVATED') {
        return res.status(403).json({ ok: false, error: 'Account deactivated', code: 'ACCOUNT_DEACTIVATED' });
      }
      const status =
        result.code === 'EXPIRED_CODE'
          ? 410
          : result.code === 'TOO_MANY_ATTEMPTS'
            ? 429
            : 400;
      const apiCode =
        result.code === 'EXPIRED_CODE'
          ? 'EXPIRED_OTP'
          : result.code === 'TOO_MANY_ATTEMPTS'
            ? 'TOO_MANY_OTP_ATTEMPTS'
            : result.code === 'NO_ACTIVE_CODE'
              ? 'NO_ACTIVE_OTP'
              : result.code === 'INVALID_EMAIL'
                ? 'INVALID_EMAIL'
                : 'INVALID_OTP';
      const message =
        result.code === 'EXPIRED_CODE'
          ? 'Verification code has expired'
          : result.code === 'TOO_MANY_ATTEMPTS'
            ? 'Too many incorrect attempts'
            : result.code === 'NO_ACTIVE_CODE'
              ? 'No active verification code — request a new one'
              : result.code === 'INVALID_EMAIL'
                ? 'Valid email required'
                : 'Invalid verification code';
      return res.status(status).json({ ok: false, error: message, code: apiCode });
    }

    const tokens = await issueTokenPair({
      id: result.user.id,
      email: result.user.email,
      full_name: result.user.full_name,
      is_host: result.user.is_host,
    });
    onProfileActivity(result.user.id, 'VERIFY', 'email_otp_login_success');
    setRefreshTokenCookie(res, tokens.refresh_token);
    return res.json({
      ok: true,
      token: tokens.token,
      access_token: tokens.access_token,
      expires_in: tokens.expires_in,
      user: mapUser(result.user),
    });
  },
);

router.post('/refresh', refreshIpLimiter, async (req, res) => {
  const refreshToken = readRefreshTokenCookie(req)?.trim();
  if (!refreshToken) {
    return res.status(401).json({
      ok: false,
      error: 'Refresh token required',
      code: 'REFRESH_REQUIRED',
    });
  }
  try {
    const tokens = await rotateRefreshToken(refreshToken);
    setRefreshTokenCookie(res, tokens.refresh_token);
    return res.json({
      ok: true,
      token: tokens.token,
      access_token: tokens.access_token,
      expires_in: tokens.expires_in,
    });
  } catch (err) {
    clearRefreshTokenCookie(res);
    const code =
      err && typeof err === 'object' && 'code' in err ? String((err as { code: string }).code) : '';
    return res.status(401).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Invalid refresh token',
      code: code || 'INVALID_REFRESH',
    });
  }
});

router.post('/logout', optionalAuth, async (req, res) => {
  if (req.authUser && req.authJti) {
    await logoutTokens({
      accessJti: req.authJti,
      accessExp: req.authTokenExp ?? new Date(Date.now() + 15 * 60 * 1000),
      refreshToken: null,
    });
    await revokeAllUserRefreshTokens(req.authUser.id);
  } else {
    const refreshToken = readRefreshTokenCookie(req)?.trim();
    if (refreshToken) {
      await logoutTokens({
        accessJti: '',
        accessExp: new Date(),
        refreshToken,
      });
    }
  }
  clearRefreshTokenCookie(res);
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

router.put('/profile/payout', requireAuth, async (req, res) => {
  const { shaba_number, shaba_owner_name } = req.body as {
    shaba_number?: string;
    shaba_owner_name?: string;
  };

  if (typeof shaba_number !== 'string' || typeof shaba_owner_name !== 'string') {
    return res.status(400).json({
      ok: false,
      error: 'shaba_number and shaba_owner_name required',
      code: 'INVALID_SHABA',
    });
  }

  const normalized = normalizeIranSheba(shaba_number);
  if (!validateIranSheba(normalized)) {
    return res.status(422).json({
      ok: false,
      error: 'Invalid SHABA format (expected IR + 24 digits)',
      code: 'INVALID_SHABA',
    });
  }

  const ownerName = shaba_owner_name.trim().slice(0, 255);
  if (ownerName.length < 2) {
    return res.status(422).json({
      ok: false,
      error: 'Account holder name required',
      code: 'INVALID_SHABA_OWNER',
    });
  }

  const userId = req.authUser!.id;
  const prior = await pool.query(
    `SELECT shaba_number FROM stays.users WHERE id = $1`,
    [userId],
  );
  const previousSheba = prior.rows[0]?.shaba_number != null ? String(prior.rows[0].shaba_number) : null;
  const shebaChanged = previousSheba !== normalized;

  const row = await pool.query(
    `UPDATE stays.users SET
      shaba_number = $2,
      shaba_owner_name = $3,
      shaba_verification_status = CASE
        WHEN $4::boolean THEN 'pending'
        WHEN shaba_verification_status = 'not_submitted' THEN 'pending'
        ELSE shaba_verification_status
      END,
      shaba_verified_at = CASE WHEN $4::boolean THEN NULL ELSE shaba_verified_at END
     WHERE id = $1
     RETURNING ${PROFILE_SELECT}`,
    [userId, normalized, ownerName, shebaChanged],
  );

  onProfileActivity(userId, 'PROFILE_UPDATE', 'payout_shaba');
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
  const passwordCheck = validatePassword(new_password);
  if (passwordCheck.ok === false) {
    return res.status(422).json({ ok: false, error: passwordCheck.message, code: passwordCheck.code });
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

/** Public — consume email verification link token. */
router.get('/verify-email', async (req, res) => {
  const token = typeof req.query.token === 'string' ? req.query.token.trim() : '';
  if (!token) {
    return res.status(400).json({ ok: false, error: 'token required', code: 'EMAIL_VERIFY_INVALID_TOKEN' });
  }
  const result = await verifyEmailToken(token);
  if (result.ok === false) {
    const status = result.code === 'EXPIRED_TOKEN' ? 410 : 400;
    const code =
      result.code === 'INVALID_TOKEN' ? 'EMAIL_VERIFY_INVALID_TOKEN' : result.code;
    const message =
      result.code === 'EXPIRED_TOKEN'
        ? 'Verification link has expired'
        : result.code === 'ALREADY_VERIFIED'
          ? 'Email is already verified'
          : 'Invalid verification token';
    return res.status(status).json({ ok: false, error: message, code });
  }
  onProfileActivity(result.userId, 'VERIFY', 'email_verified');
  return res.json({ ok: true, message: 'Email verified' });
});

/** Authenticated — resend verification email (SMTP). */
router.post('/resend-verification-email', requireAuth, verifyUserLimiter, async (req, res) => {
  const userId = req.authUser!.id;
  const row = await pool.query<{ email: string; email_verified: boolean }>(
    `SELECT email, email_verified FROM stays.users WHERE id = $1`,
    [userId],
  );
  const user = row.rows[0];
  if (!user) return res.status(404).json({ ok: false, error: 'User not found' });
  if (user.email_verified) {
    return res.json({ ok: true, message: 'Email already verified' });
  }
  try {
    await sendEmailVerification(userId, user.email);
    onProfileActivity(userId, 'VERIFY', 'email_verification_sent');
    return res.json({ ok: true, message: 'Verification email sent' });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to send verification email';
    return res.status(503).json({ ok: false, error: message, code: 'SMTP_NOT_CONFIGURED' });
  }
});

/** Authenticated — send SMS OTP for phone verification. */
router.post(
  '/otp/send',
  requireAuth,
  otpSendIpLimiter,
  otpSendUserLimiter,
  async (req, res) => {
    const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
    if (!phone) {
      return res.status(400).json({ ok: false, error: 'phone required', code: 'INVALID_PHONE' });
    }
    try {
      await issuePhoneOtp(req.authUser!.id, phone);
      onProfileActivity(req.authUser!.id, 'VERIFY', 'phone_otp_sent');
      return res.json({ ok: true, message: 'Verification code sent' });
    } catch (err) {
      if (err instanceof PhoneOtpError) {
        if (err.code === 'OTP_COOLDOWN') {
          return res.status(429).json({ ok: false, error: err.message, code: 'OTP_COOLDOWN' });
        }
        if (err.code === 'SMS_NOT_CONFIGURED') {
          return res.status(503).json({ ok: false, error: err.message, code: 'SMS_NOT_CONFIGURED' });
        }
        return res.status(400).json({ ok: false, error: err.message, code: err.code });
      }
      const message = err instanceof Error ? err.message : 'Failed to send verification code';
      return res.status(503).json({ ok: false, error: message, code: 'SMS_SEND_FAILED' });
    }
  },
);

/** Authenticated — verify SMS OTP and mark phone verified. */
router.post('/otp/verify', requireAuth, verifyUserLimiter, async (req, res) => {
  const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
  const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
  if (!phone || !code) {
    return res.status(400).json({
      ok: false,
      error: 'phone and code required',
      code: 'INVALID_OTP',
    });
  }
  const result = await verifyPhoneOtp(req.authUser!.id, phone, code);
  if (result.ok === false) {
    const status =
      result.code === 'EXPIRED_CODE'
        ? 410
        : result.code === 'TOO_MANY_ATTEMPTS'
          ? 429
          : 400;
    const apiCode =
      result.code === 'EXPIRED_CODE'
        ? 'EXPIRED_OTP'
        : result.code === 'TOO_MANY_ATTEMPTS'
          ? 'TOO_MANY_OTP_ATTEMPTS'
          : result.code === 'NO_ACTIVE_CODE'
            ? 'NO_ACTIVE_OTP'
            : result.code === 'INVALID_PHONE'
              ? 'INVALID_PHONE'
              : 'INVALID_OTP';
    const message =
      result.code === 'EXPIRED_CODE'
        ? 'Verification code has expired'
        : result.code === 'TOO_MANY_ATTEMPTS'
          ? 'Too many incorrect attempts'
          : result.code === 'NO_ACTIVE_CODE'
            ? 'No active verification code — request a new one'
            : result.code === 'INVALID_PHONE'
              ? 'Invalid phone number'
              : 'Invalid verification code';
    return res.status(status).json({ ok: false, error: message, code: apiCode });
  }
  onProfileActivity(req.authUser!.id, 'VERIFY', 'phone_verified');
  const me = await pool.query(`SELECT ${PROFILE_SELECT} FROM stays.users WHERE id = $1`, [
    req.authUser!.id,
  ]);
  return res.json({ ok: true, message: 'Phone verified', user: me.rows[0] });
});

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
