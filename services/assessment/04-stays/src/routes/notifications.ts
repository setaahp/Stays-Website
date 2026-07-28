import { Router } from 'express';
import { pool } from '../db.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.get('/mine', requireAuth, async (req, res) => {
  const unreadOnly = req.query.unread === '1';
  const type = typeof req.query.type === 'string' ? req.query.type : null;
  const params: unknown[] = [req.authUser!.id];
  let where = 'user_id = $1';
  if (unreadOnly) where += ' AND read = false';
  if (type) {
    params.push(type);
    // Prefix match: type=booking → booking_request, booking_instant, …
    where += ` AND type LIKE $${params.length}`;
    params[params.length - 1] = type.includes('%') ? type : `${type}%`;
  }
  const rows = await pool.query(
    `SELECT id, user_id, type, title, body, payload, read, created_at
     FROM stays.notifications
     WHERE ${where}
     ORDER BY created_at DESC
     LIMIT 100`,
    params,
  );
  const unread = await pool.query<{ count: string }>(
    `SELECT COUNT(*)::text AS count FROM stays.notifications WHERE user_id = $1 AND read = false`,
    [req.authUser!.id],
  );
  return res.json({
    ok: true,
    data: rows.rows,
    unread_count: Number(unread.rows[0]?.count ?? 0),
  });
});

router.post('/mark-read', requireAuth, async (req, res) => {
  const type = typeof req.body?.type === 'string' ? req.body.type : null;
  const listingId =
    req.body?.listing_id != null && Number.isFinite(Number(req.body.listing_id))
      ? Number(req.body.listing_id)
      : null;
  const params: unknown[] = [req.authUser!.id];
  let where = 'user_id = $1 AND read = false';
  if (type) {
    params.push(type.includes('%') ? type : `${type}%`);
    where += ` AND type LIKE $${params.length}`;
  }
  if (listingId != null) {
    params.push(String(listingId));
    where += ` AND payload->>'listing_id' = $${params.length}`;
  }
  const updated = await pool.query(
    `UPDATE stays.notifications SET read = true WHERE ${where} RETURNING id`,
    params,
  );
  return res.json({ ok: true, marked: updated.rowCount ?? 0 });
});

router.post('/:id/read', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const row = await pool.query(
    `UPDATE stays.notifications SET read = true
     WHERE id = $1 AND user_id = $2 RETURNING *`,
    [id, req.authUser!.id],
  );
  if (!row.rows[0]) return res.status(404).json({ ok: false, error: 'Not found' });
  return res.json({ ok: true, data: row.rows[0] });
});

export default router;
