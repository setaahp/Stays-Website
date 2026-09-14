import { randomBytes } from 'crypto';
import { Router } from 'express';
import { pool } from '../db.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { adminActionLimiter, referHitIpLimiter } from '../middleware/rateLimits.js';
import { acceptCohostInvite } from '../lib/listingAuth.js';

const router = Router();

async function isAdmin(userId: number): Promise<boolean> {
  const row = await pool.query(`SELECT is_admin FROM stays.users WHERE id = $1`, [userId]);
  return Boolean(row.rows[0]?.is_admin);
}

/** Platform settings — booking calendar + instant book */
router.get('/platform', optionalAuth, async (_req, res) => {
  const { getPlatformBookingSettings } = await import('../lib/platformBookingSettings.js');
  const settings = await getPlatformBookingSettings();
  return res.json({
    ok: true,
    data: {
      instant_book_global: settings.instant_book_global,
      lock_pending_bookings: settings.lock_pending_bookings,
      minimum_stay: settings.minimum_stay,
      maximum_stay: settings.maximum_stay,
      advance_notice_days: settings.advance_notice_days,
      allow_same_day_booking: settings.allow_same_day_booking,
      booking_window_days: settings.booking_window_days,
    },
  });
});

router.put('/platform', requireAuth, adminActionLimiter, async (req, res) => {
  if (!(await isAdmin(req.authUser!.id))) {
    return res.status(403).json({ ok: false, error: 'فقط ادمین می‌تواند این تنظیم را تغییر دهد' });
  }
  const body = req.body as {
    instant_book_global?: boolean;
    lock_pending_bookings?: boolean;
    minimum_stay?: number;
    maximum_stay?: number | null;
    advance_notice_days?: number;
    allow_same_day_booking?: boolean;
    booking_window_days?: number | null;
  };

  if (body.instant_book_global !== undefined) {
    await pool.query(
      `INSERT INTO stays.platform_settings (key, value, updated_at)
       VALUES ('instant_book_global', $1::jsonb, NOW())
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
      [JSON.stringify({ enabled: Boolean(body.instant_book_global) })],
    );
  }
  if (body.lock_pending_bookings !== undefined) {
    await pool.query(
      `INSERT INTO stays.platform_settings (key, value, updated_at)
       VALUES ('lock_pending_bookings', $1::jsonb, NOW())
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
      [JSON.stringify({ enabled: Boolean(body.lock_pending_bookings) })],
    );
  }

  const rulesPatch: Record<string, unknown> = {};
  if (body.minimum_stay !== undefined) rulesPatch.minimum_stay = Number(body.minimum_stay) || 1;
  if (body.maximum_stay !== undefined) rulesPatch.maximum_stay = body.maximum_stay;
  if (body.advance_notice_days !== undefined) {
    rulesPatch.advance_notice_days = Number(body.advance_notice_days) || 0;
  }
  if (body.allow_same_day_booking !== undefined) {
    rulesPatch.allow_same_day_booking = Boolean(body.allow_same_day_booking);
  }
  if (body.booking_window_days !== undefined) {
    rulesPatch.booking_window_days = body.booking_window_days;
  }
  if (Object.keys(rulesPatch).length) {
    await pool.query(
      `INSERT INTO stays.platform_settings (key, value, updated_at)
       VALUES ('booking_rules', $1::jsonb, NOW())
       ON CONFLICT (key) DO UPDATE SET value = COALESCE(stays.platform_settings.value, '{}'::jsonb) || EXCLUDED.value, updated_at = NOW()`,
      [JSON.stringify(rulesPatch)],
    );
  }

  const { getPlatformBookingSettings } = await import('../lib/platformBookingSettings.js');
  const settings = await getPlatformBookingSettings();
  return res.json({
    ok: true,
    data: {
      instant_book_global: settings.instant_book_global,
      lock_pending_bookings: settings.lock_pending_bookings,
      minimum_stay: settings.minimum_stay,
      maximum_stay: settings.maximum_stay,
      advance_notice_days: settings.advance_notice_days,
      allow_same_day_booking: settings.allow_same_day_booking,
      booking_window_days: settings.booking_window_days,
    },
  });
});

/** Cohost invites — listing-scoped */
router.get('/cohost-invites', requireAuth, async (req, res) => {
  const rows = await pool.query(
    `SELECT id, listing_id, email, role, status, token, expires_at, invitee_user_id, created_at
     FROM stays.cohost_invites
     WHERE host_id = $1 ORDER BY created_at DESC LIMIT 50`,
    [req.authUser!.id],
  );
  return res.json({ ok: true, data: rows.rows });
});

router.post('/cohost-invites', requireAuth, async (req, res) => {
  const { email, role, listing_id } = req.body as {
    email?: string;
    role?: string;
    listing_id?: number;
  };
  const listingId = Number(listing_id);
  if (!listingId || !Number.isFinite(listingId)) {
    return res.status(400).json({ ok: false, error: 'listing_id لازم است' });
  }
  if (!email?.trim() || !role?.trim()) {
    return res.status(400).json({ ok: false, error: 'ایمیل و نقش لازم است' });
  }
  if (!['calendar', 'messages'].includes(role)) {
    return res.status(400).json({ ok: false, error: 'نقش نامعتبر است' });
  }
  const owned = await pool.query(
    `SELECT 1 FROM stays.listings WHERE id = $1 AND host_id = $2`,
    [listingId, req.authUser!.id],
  );
  if (!owned.rowCount) {
    return res.status(403).json({ ok: false, error: 'Forbidden' });
  }
  const token = randomBytes(24).toString('hex');
  const row = await pool.query(
    `INSERT INTO stays.cohost_invites (host_id, listing_id, email, role, status, token, expires_at)
     VALUES ($1, $2, $3, $4, 'sent', $5, NOW() + INTERVAL '14 days')
     RETURNING id, listing_id, email, role, status, token, expires_at, invitee_user_id, created_at`,
    [req.authUser!.id, listingId, email.trim().toLowerCase(), role, token],
  );
  return res.status(201).json({ ok: true, data: row.rows[0] });
});

router.post('/cohost-invites/accept', requireAuth, async (req, res) => {
  const token = String((req.body as { token?: string }).token || '').trim();
  if (!token) return res.status(400).json({ ok: false, error: 'token لازم است' });
  try {
    const data = await acceptCohostInvite({
      token,
      userId: req.authUser!.id,
      userEmail: req.authUser!.email,
    });
    return res.json({ ok: true, data });
  } catch (e) {
    const err = e as Error & { code?: string };
    const code = err.code;
    if (code === 'NOT_FOUND') return res.status(404).json({ ok: false, error: err.message });
    if (code === 'EXPIRED' || code === 'INVALID_STATE') {
      return res.status(400).json({ ok: false, error: err.message });
    }
    if (code === 'FORBIDDEN') return res.status(403).json({ ok: false, error: err.message });
    throw e;
  }
});

/** Refer host */
router.get('/refer', requireAuth, async (req, res) => {
  let row = await pool.query(
    `SELECT id, refer_code, refer_success_count FROM stays.users WHERE id = $1`,
    [req.authUser!.id],
  );
  let code = row.rows[0]?.refer_code as string | null;
  if (!code) {
    code = `HOST${req.authUser!.id}`;
    await pool.query(`UPDATE stays.users SET refer_code = $2 WHERE id = $1`, [req.authUser!.id, code]);
  }
  return res.json({
    ok: true,
    data: {
      code,
      success_count: Number(row.rows[0]?.refer_success_count || 0),
      path: `/signup?ref=${code}`,
    },
  });
});

router.post('/refer/hit', referHitIpLimiter, async (req, res) => {
  const code = String((req.body as { code?: string }).code || '').trim().toUpperCase();
  if (!code) return res.status(400).json({ ok: false, error: 'کد لازم است' });
  await pool.query(
    `UPDATE stays.users SET refer_success_count = refer_success_count + 1
     WHERE UPPER(refer_code) = $1 OR CONCAT('HOST', id::text) = $1`,
    [code],
  );
  return res.json({ ok: true });
});

/**
 * Grant/revoke is_admin — only an existing authenticated admin may call this.
 * Email content is never used to decide privilege.
 */
router.put('/users/:id/admin', requireAuth, adminActionLimiter, async (req, res) => {
  if (!(await isAdmin(req.authUser!.id))) {
    return res.status(403).json({ ok: false, error: 'فقط ادمین می‌تواند نقش ادمین را تغییر دهد' });
  }
  const targetId = Number(req.params.id);
  if (!Number.isFinite(targetId) || targetId <= 0) {
    return res.status(400).json({ ok: false, error: 'شناسه کاربر نامعتبر است' });
  }
  const body = (req.body ?? {}) as { is_admin?: boolean; note?: string };
  if (typeof body.is_admin !== 'boolean') {
    return res.status(400).json({ ok: false, error: 'is_admin (boolean) لازم است' });
  }
  if (targetId === req.authUser!.id && body.is_admin === false) {
    return res.status(400).json({ ok: false, error: 'نمی‌توانید دسترسی ادمین خود را حذف کنید' });
  }

  const updated = await pool.query(
    `UPDATE stays.users SET is_admin = $2 WHERE id = $1
     RETURNING id, email, full_name, is_host, is_admin`,
    [targetId, body.is_admin],
  );
  if (!updated.rows[0]) {
    return res.status(404).json({ ok: false, error: 'کاربر یافت نشد' });
  }

  await pool.query(
    `INSERT INTO stays.admin_role_grants (target_user_id, actor_user_id, is_admin, note)
     VALUES ($1, $2, $3, $4)`,
    [targetId, req.authUser!.id, body.is_admin, body.note?.trim() || null],
  );

  // Clear pending review flag once an authenticated admin explicitly sets the role.
  await pool.query(
    `UPDATE stays.admin_privilege_review
     SET reviewed_at = NOW(),
         notes = COALESCE(notes || E'\n', '') || $2
     WHERE user_id = $1 AND reviewed_at IS NULL`,
    [
      targetId,
      `reviewed via PUT /extras/users/${targetId}/admin by user ${req.authUser!.id}`,
    ],
  );

  return res.json({ ok: true, data: updated.rows[0] });
});

/** List users flagged for admin-privilege review (admin only). Does not change access. */
router.get('/admin/privilege-review', requireAuth, async (req, res) => {
  if (!(await isAdmin(req.authUser!.id))) {
    return res.status(403).json({ ok: false, error: 'Forbidden' });
  }
  const rows = await pool.query(
    `SELECT user_id, email, is_admin, is_host, reason, flagged_at, reviewed_at, notes
     FROM stays.admin_privilege_review
     ORDER BY reviewed_at NULLS FIRST, flagged_at DESC
     LIMIT 200`,
  );
  return res.json({ ok: true, data: rows.rows });
});

/**
 * SHABA review queue — admin only.
 * Auth: stays.users.is_admin (same guard as PUT /platform). Tighten with RBAC later if needed.
 */
router.get('/admin/shaba/pending', requireAuth, adminActionLimiter, async (req, res) => {
  if (!(await isAdmin(req.authUser!.id))) {
    return res.status(403).json({ ok: false, error: 'فقط ادمین به این بخش دسترسی دارد' });
  }
  const rows = await pool.query(
    `SELECT id, email, full_name, is_host,
            shaba_number, shaba_owner_name, shaba_verification_status, shaba_verified_at,
            updated_at
     FROM stays.users
     WHERE shaba_verification_status = 'pending'
     ORDER BY updated_at ASC NULLS LAST, id ASC
     LIMIT 200`,
  );
  return res.json({ ok: true, data: rows.rows });
});

/**
 * Approve or reject host SHABA — admin only.
 * Body: { status: 'verified' | 'rejected', note?: string }
 */
router.put('/users/:id/shaba-verification', requireAuth, adminActionLimiter, async (req, res) => {
  if (!(await isAdmin(req.authUser!.id))) {
    return res.status(403).json({ ok: false, error: 'فقط ادمین می‌تواند وضعیت شبا را تغییر دهد' });
  }
  const targetId = Number(req.params.id);
  if (!Number.isFinite(targetId) || targetId <= 0) {
    return res.status(400).json({ ok: false, error: 'شناسه کاربر نامعتبر است' });
  }
  const body = (req.body ?? {}) as { status?: string; note?: string };
  const status = body.status === 'verified' || body.status === 'rejected' ? body.status : null;
  if (!status) {
    return res.status(400).json({ ok: false, error: 'status باید verified یا rejected باشد' });
  }

  const current = await pool.query<{
    shaba_number: string | null;
    shaba_verification_status: string | null;
  }>(
    `SELECT shaba_number, shaba_verification_status FROM stays.users WHERE id = $1`,
    [targetId],
  );
  const host = current.rows[0];
  if (!host) {
    return res.status(404).json({ ok: false, error: 'کاربر یافت نشد' });
  }
  if (!host.shaba_number?.trim()) {
    return res.status(400).json({ ok: false, error: 'این کاربر شبا ثبت نکرده است' });
  }
  if (host.shaba_verification_status !== 'pending') {
    return res.status(409).json({
      ok: false,
      error: 'فقط درخواست‌های در انتظار (pending) قابل بررسی هستند',
      code: 'SHABA_NOT_PENDING',
    });
  }

  const verifiedAt = status === 'verified' ? new Date().toISOString() : null;
  const updated = await pool.query(
    `UPDATE stays.users
     SET shaba_verification_status = $2,
         shaba_verified_at = $3,
         updated_at = NOW()
     WHERE id = $1
     RETURNING id, email, full_name, shaba_number, shaba_owner_name,
               shaba_verification_status, shaba_verified_at`,
    [targetId, status, verifiedAt],
  );

  return res.json({
    ok: true,
    data: {
      ...updated.rows[0],
      admin_note: body.note?.trim() || null,
      reviewed_by: req.authUser!.id,
    },
  });
});

export default router;
