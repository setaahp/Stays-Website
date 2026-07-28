import { Router } from 'express';
import { pool } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { moderateMessage } from '../lib/bookingHelpers.js';
import { onGuestMessage, onHostMessageReply } from '../lib/processHooks.js';
import { notifyNewMessage } from '../lib/notificationService.js';

const router = Router();

/** Inbox threads — Airbnb Messages list */
router.get('/inbox', requireAuth, async (req, res) => {
  const uid = req.authUser!.id;
  const rows = await pool.query(
    `SELECT DISTINCT ON (m.listing_id, LEAST(m.sender_id, m.recipient_id), GREATEST(m.sender_id, m.recipient_id))
       m.listing_id,
       l.title AS listing_title,
       l.photos,
       CASE WHEN m.sender_id = $1 THEN m.recipient_id ELSE m.sender_id END AS other_user_id,
       u.full_name AS other_user_name,
       m.body AS last_body,
       m.created_at AS last_at,
       m.sender_id AS last_sender_id,
       NOT EXISTS (
         SELECT 1 FROM stays.bookings b
         WHERE b.listing_id = m.listing_id
           AND b.guest_id = CASE
             WHEN l.host_id = $1 THEN CASE WHEN m.sender_id = $1 THEN m.recipient_id ELSE m.sender_id END
             ELSE $1
           END
           AND b.status NOT IN (
             'declined_by_host','cancelled_by_guest','cancelled_by_host',
             'expired_approval','expired_payment','refunded','rejected','cancelled'
           )
       ) AS is_inquiry
     FROM stays.messages m
     JOIN stays.listings l ON l.id = m.listing_id
     JOIN stays.users u ON u.id = CASE WHEN m.sender_id = $1 THEN m.recipient_id ELSE m.sender_id END
     WHERE m.sender_id = $1 OR m.recipient_id = $1
     ORDER BY m.listing_id,
       LEAST(m.sender_id, m.recipient_id),
       GREATEST(m.sender_id, m.recipient_id),
       m.created_at DESC`,
    [uid],
  );
  return res.json({
    ok: true,
    data: rows.rows.map((r) => ({
      listing_id: r.listing_id,
      listing_title: r.listing_title,
      listing_photo: Array.isArray(r.photos) ? r.photos[0] : null,
      other_user_id: r.other_user_id,
      other_user_name: r.other_user_name,
      last_body: r.last_body,
      last_at: r.last_at,
      last_sender_id: r.last_sender_id,
      is_inquiry: Boolean(r.is_inquiry),
    })),
  });
});

/** Latest booking between current user and guest for listing context card */
router.get('/listing/:listingId/context', requireAuth, async (req, res) => {
  const listingId = Number(req.params.listingId);
  const guestId = Number(req.query.guestId);
  if (!guestId) return res.status(400).json({ ok: false, error: 'guestId required' });

  const listing = await pool.query('SELECT id, host_id, title, photos FROM stays.listings WHERE id = $1', [
    listingId,
  ]);
  const l = listing.rows[0];
  if (!l) return res.status(404).json({ ok: false, error: 'Listing not found' });

  const uid = req.authUser!.id;
  const allowed = uid === l.host_id || uid === guestId;
  if (!allowed) return res.status(403).json({ ok: false, error: 'Forbidden' });

  const row = await pool.query(
    `SELECT b.id, b.listing_id, b.guest_id, b.check_in, b.check_out, b.guests, b.status, b.total_price,
       l.title AS listing_title, l.photos
     FROM stays.bookings b
     JOIN stays.listings l ON l.id = b.listing_id
     WHERE b.listing_id = $1 AND b.guest_id = $2
     ORDER BY b.created_at DESC
     LIMIT 1`,
    [listingId, guestId],
  );

  if (!row.rows[0]) {
    return res.json({ ok: true, data: null });
  }

  const b = row.rows[0];
  return res.json({
    ok: true,
    data: {
      id: b.id,
      listing_id: b.listing_id,
      guest_id: b.guest_id,
      check_in: b.check_in,
      check_out: b.check_out,
      guests: b.guests,
      status: b.status,
      total_price: b.total_price,
      listing_title: b.listing_title,
      listing_photo: Array.isArray(b.photos) ? b.photos[0] : null,
    },
  });
});

router.get('/listing/:listingId', requireAuth, async (req, res) => {
  const listingId = Number(req.params.listingId);
  const withUser =
    req.query.withUser != null && Number.isFinite(Number(req.query.withUser))
      ? Number(req.query.withUser)
      : null;
  const listing = await pool.query(
    'SELECT id, host_id, title, photos FROM stays.listings WHERE id = $1',
    [listingId],
  );
  const l = listing.rows[0];
  if (!l) return res.status(404).json({ ok: false, error: 'Listing not found' });
  const uid = req.authUser!.id;

  const params: unknown[] = [listingId, uid];
  let where = `m.listing_id = $1 AND (m.sender_id = $2 OR m.recipient_id = $2)`;
  if (withUser != null && withUser !== uid) {
    params.push(withUser);
    where += ` AND (
      (m.sender_id = $2 AND m.recipient_id = $3)
      OR (m.sender_id = $3 AND m.recipient_id = $2)
    )`;
  }

  const rows = await pool.query(
    `SELECT m.*, u.full_name AS sender_name
     FROM stays.messages m
     LEFT JOIN stays.users u ON u.id = m.sender_id
     WHERE ${where}
     ORDER BY m.created_at ASC`,
    params,
  );
  const confirmed = await pool.query(
    `SELECT 1 FROM stays.bookings b
     WHERE b.listing_id = $1 AND b.guest_id = $2
       AND b.status IN ('confirmed','paid','in_stay','completed')
     LIMIT 1`,
    [listingId, uid],
  );
  const photos = Array.isArray(l.photos) ? l.photos : [];
  return res.json({
    ok: true,
    data: rows.rows,
    booking_confirmed: confirmed.rowCount! > 0 || uid === l.host_id,
    listing: {
      id: l.id,
      host_id: l.host_id,
      title: l.title,
      photo: photos[0] ?? null,
    },
  });
});

router.post('/moderate', requireAuth, async (req, res) => {
  const { body, booking_confirmed } = req.body as { body?: string; booking_confirmed?: boolean };
  if (!body?.trim()) return res.status(400).json({ ok: false, error: 'body required' });
  const result = moderateMessage(body.trim(), !!booking_confirmed);
  if (!result.ok) {
    return res.status(400).json({ ok: false, error: result.blockedReason, moderated: true });
  }
  return res.json({ ok: true, body: result.body });
});

router.post('/', requireAuth, async (req, res) => {
  const { listing_id, body } = req.body as { listing_id?: number; body?: string };
  if (!listing_id || !body?.trim()) {
    return res.status(400).json({ ok: false, error: 'listing_id and body required' });
  }
  const listing = await pool.query('SELECT id, host_id, title FROM stays.listings WHERE id = $1', [
    listing_id,
  ]);
  const l = listing.rows[0];
  if (!l) return res.status(404).json({ ok: false, error: 'Listing not found' });
  const senderId = req.authUser!.id;
  if (senderId === l.host_id) {
    return res.status(400).json({ ok: false, error: 'Use reply endpoint as host' });
  }
  const recipientId = l.host_id as number;
  const confirmed = await pool.query(
    `SELECT 1 FROM stays.bookings b
     WHERE b.listing_id = $1 AND b.guest_id = $2
       AND b.status IN ('confirmed','paid','in_stay','completed')
     LIMIT 1`,
    [listing_id, senderId],
  );
  const bookingConfirmed = confirmed.rowCount! > 0;
  const mod = moderateMessage(body.trim(), bookingConfirmed);
  if (!mod.ok) {
    return res.status(400).json({ ok: false, error: mod.blockedReason });
  }
  const row = await pool.query(
    `INSERT INTO stays.messages (listing_id, sender_id, recipient_id, body, moderated, booking_confirmed)
     VALUES ($1,$2,$3,$4,true,$5) RETURNING *`,
    [listing_id, senderId, recipientId, mod.body, bookingConfirmed],
  );
  const sender = await pool.query<{ full_name: string | null; username: string }>(
    'SELECT full_name, username FROM stays.users WHERE id = $1',
    [senderId],
  );
  const senderName = sender.rows[0]?.full_name || sender.rows[0]?.username || 'مهمان';
  await notifyNewMessage({
    recipientId,
    listingId: listing_id,
    listingTitle: l.title,
    senderId,
    senderName,
    preview: mod.body,
    inquiry: !bookingConfirmed,
  });
  onGuestMessage(listing_id, senderId, recipientId, mod.body);
  return res.status(201).json({ ok: true, data: row.rows[0] });
});

router.post('/:listingId/reply', requireAuth, async (req, res) => {
  const listingId = Number(req.params.listingId);
  const { body, guest_id } = req.body as { body?: string; guest_id?: number };
  const listing = await pool.query('SELECT host_id, title FROM stays.listings WHERE id = $1', [
    listingId,
  ]);
  const l = listing.rows[0];
  if (!l || l.host_id !== req.authUser!.id) {
    return res.status(403).json({ ok: false, error: 'Forbidden' });
  }
  if (!guest_id || !body?.trim()) {
    return res.status(400).json({ ok: false, error: 'guest_id and body required' });
  }
  const confirmed = await pool.query(
    `SELECT 1 FROM stays.bookings WHERE listing_id = $1 AND guest_id = $2
     AND status IN ('confirmed','paid','in_stay','completed') LIMIT 1`,
    [listingId, guest_id],
  );
  const bookingConfirmed = confirmed.rowCount! > 0;
  const mod = moderateMessage(body.trim(), bookingConfirmed);
  if (!mod.ok) return res.status(400).json({ ok: false, error: mod.blockedReason });
  const hostId = req.authUser!.id;
  const row = await pool.query(
    `INSERT INTO stays.messages (listing_id, sender_id, recipient_id, body, moderated, booking_confirmed)
     VALUES ($1,$2,$3,$4,true,$5) RETURNING *`,
    [listingId, hostId, guest_id, mod.body, bookingConfirmed],
  );
  const sender = await pool.query<{ full_name: string | null; username: string }>(
    'SELECT full_name, username FROM stays.users WHERE id = $1',
    [hostId],
  );
  const senderName = sender.rows[0]?.full_name || sender.rows[0]?.username || 'میزبان';
  await notifyNewMessage({
    recipientId: guest_id,
    listingId,
    listingTitle: l.title,
    senderId: hostId,
    senderName,
    preview: mod.body,
  });
  onHostMessageReply(listingId, guest_id, hostId);
  return res.status(201).json({ ok: true, data: row.rows[0] });
});

export default router;
