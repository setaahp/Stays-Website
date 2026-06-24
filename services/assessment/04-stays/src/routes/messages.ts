import { Router } from 'express';
import { pool } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { moderateMessage } from '../lib/bookingHelpers.js';
import { onGuestMessage, onHostMessageReply } from '../lib/processHooks.js';

const router = Router();

router.get('/listing/:listingId', requireAuth, async (req, res) => {
  const listingId = Number(req.params.listingId);
  const listing = await pool.query('SELECT id, host_id FROM stays.listings WHERE id = $1', [listingId]);
  const l = listing.rows[0];
  if (!l) return res.status(404).json({ ok: false, error: 'Listing not found' });
  const uid = req.authUser!.id;
  if (uid !== l.host_id) {
    const guestThread = await pool.query(
      `SELECT 1 FROM stays.messages WHERE listing_id = $1 AND sender_id = $2 LIMIT 1`,
      [listingId, uid],
    );
    if (guestThread.rowCount === 0 && uid !== l.host_id) {
      // allow guest to open empty thread
    }
  }
  const rows = await pool.query(
    `SELECT m.*, u.full_name AS sender_name
     FROM stays.messages m
     JOIN stays.users u ON u.id = m.sender_id
     WHERE m.listing_id = $1 AND (m.sender_id = $2 OR m.recipient_id = $2)
     ORDER BY m.created_at ASC`,
    [listingId, uid],
  );
  const confirmed = await pool.query(
    `SELECT 1 FROM stays.bookings b
     WHERE b.listing_id = $1 AND b.guest_id = $2
       AND b.status IN ('confirmed','paid','in_stay','completed')
     LIMIT 1`,
    [listingId, uid],
  );
  return res.json({
    ok: true,
    data: rows.rows,
    booking_confirmed: confirmed.rowCount! > 0 || uid === l.host_id,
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
  const listing = await pool.query('SELECT id, host_id FROM stays.listings WHERE id = $1', [listing_id]);
  const l = listing.rows[0];
  if (!l) return res.status(404).json({ ok: false, error: 'Listing not found' });
  const senderId = req.authUser!.id;
  if (senderId === l.host_id) {
    return res.status(400).json({ ok: false, error: 'Use reply endpoint as host' });
  }
  const recipientId = l.host_id;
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
  onGuestMessage(listing_id, senderId, recipientId, mod.body);
  return res.status(201).json({ ok: true, data: row.rows[0] });
});

router.post('/:listingId/reply', requireAuth, async (req, res) => {
  const listingId = Number(req.params.listingId);
  const { body, guest_id } = req.body as { body?: string; guest_id?: number };
  const listing = await pool.query('SELECT host_id FROM stays.listings WHERE id = $1', [listingId]);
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
  const row = await pool.query(
    `INSERT INTO stays.messages (listing_id, sender_id, recipient_id, body, moderated, booking_confirmed)
     VALUES ($1,$2,$3,$4,true,$5) RETURNING *`,
    [listingId, req.authUser!.id, guest_id, mod.body, bookingConfirmed],
  );
  onHostMessageReply(listingId, guest_id, req.authUser!.id);
  return res.status(201).json({ ok: true, data: row.rows[0] });
});

export default router;
