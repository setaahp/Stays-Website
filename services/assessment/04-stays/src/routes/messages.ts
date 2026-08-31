import { Router } from 'express';
import { pool } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { moderateMessage } from '../lib/bookingHelpers.js';
import { canManageListing, LISTING_ROLE_MESSAGES } from '../lib/listingAuth.js';
import { onGuestMessage, onHostMessageReply } from '../lib/processHooks.js';
import { notifyNewMessage } from '../lib/notificationService.js';
import {
  assertMessageRateLimit,
  getPeerTyping,
  insertUserMessage,
  isValidAttachmentUrl,
  markThreadRead,
  setTyping,
} from '../lib/messageService.js';

const router = Router();

function mapMessage(r: Record<string, unknown>) {
  return {
    id: r.id,
    listing_id: r.listing_id,
    sender_id: r.sender_id,
    recipient_id: r.recipient_id,
    body: r.body,
    sender_name: r.sender_name,
    message_kind: r.message_kind ?? 'user',
    system_code: r.system_code ?? null,
    attachment_url: r.attachment_url ?? null,
    read_at: r.read_at ?? null,
    created_at: r.created_at,
    moderated: r.moderated,
    booking_confirmed: r.booking_confirmed,
  };
}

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
       u.avatar_url AS other_user_avatar,
       m.body AS last_body,
       m.message_kind AS last_message_kind,
       m.system_code AS last_system_code,
       m.created_at AS last_at,
       m.sender_id AS last_sender_id,
       (
         SELECT COUNT(*)::int FROM stays.messages um
         WHERE um.listing_id = m.listing_id
           AND um.recipient_id = $1
           AND um.sender_id = CASE WHEN m.sender_id = $1 THEN m.recipient_id ELSE m.sender_id END
           AND um.message_kind = 'user'
           AND um.read_at IS NULL
       ) AS unread_count,
       NOT EXISTS (
         SELECT 1 FROM stays.bookings b
         WHERE b.listing_id = m.listing_id
           AND b.guest_id = CASE
             WHEN l.host_id = $1 THEN CASE WHEN m.sender_id = $1 THEN m.recipient_id ELSE m.sender_id END
             ELSE $1
           END
           AND b.status NOT IN (
             'declined_by_host','cancelled_by_guest','cancelled_by_host',
             'expired_approval','expired_payment','refunded'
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
      other_user_avatar: r.other_user_avatar ?? null,
      last_body: r.last_body,
      last_message_kind: r.last_message_kind ?? 'user',
      last_system_code: r.last_system_code ?? null,
      last_at: r.last_at,
      last_sender_id: r.last_sender_id,
      unread_count: Number(r.unread_count ?? 0),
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
  const sinceId =
    req.query.since_id != null && Number.isFinite(Number(req.query.since_id))
      ? Number(req.query.since_id)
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
  if (sinceId != null) {
    params.push(sinceId);
    where += ` AND m.id > $${params.length}`;
  }

  const rows = await pool.query(
    `SELECT m.*, u.full_name AS sender_name
     FROM stays.messages m
     LEFT JOIN stays.users u ON u.id = m.sender_id
     WHERE ${where}
     ORDER BY m.created_at ASC`,
    params,
  );

  let peerTyping = false;
  if (withUser != null && withUser !== uid) {
    peerTyping = await getPeerTyping({ listingId, viewerId: uid, peerId: withUser });
  }

  const confirmed = await pool.query(
    `SELECT 1 FROM stays.bookings b
     WHERE b.listing_id = $1 AND b.guest_id = $2
       AND b.status IN ('confirmed','completed','checked_in','checked_out')
     LIMIT 1`,
    [listingId, uid === l.host_id && withUser ? withUser : uid],
  );
  const photos = Array.isArray(l.photos) ? l.photos : [];
  return res.json({
    ok: true,
    data: rows.rows.map((r) => mapMessage(r)),
    booking_confirmed: confirmed.rowCount! > 0 || uid === l.host_id,
    peer_typing: peerTyping,
    listing: {
      id: l.id,
      host_id: l.host_id,
      title: l.title,
      photo: photos[0] ?? null,
    },
  });
});

router.post('/listing/:listingId/read', requireAuth, async (req, res) => {
  const listingId = Number(req.params.listingId);
  const peerId = Number((req.body as { peer_id?: number }).peer_id);
  if (!peerId) return res.status(400).json({ ok: false, error: 'peer_id required' });
  const marked = await markThreadRead({
    listingId,
    readerId: req.authUser!.id,
    peerId,
  });
  return res.json({ ok: true, marked });
});

router.post('/typing', requireAuth, async (req, res) => {
  const { listing_id, peer_id } = req.body as { listing_id?: number; peer_id?: number };
  if (!listing_id || !peer_id) {
    return res.status(400).json({ ok: false, error: 'listing_id and peer_id required' });
  }
  await setTyping({
    listingId: listing_id,
    userId: req.authUser!.id,
    peerId: peer_id,
  });
  return res.json({ ok: true });
});

router.get('/typing', requireAuth, async (req, res) => {
  const listingId = Number(req.query.listing_id);
  const peerId = Number(req.query.peer_id);
  if (!listingId || !peerId) {
    return res.status(400).json({ ok: false, error: 'listing_id and peer_id required' });
  }
  const typing = await getPeerTyping({
    listingId,
    viewerId: req.authUser!.id,
    peerId,
  });
  return res.json({ ok: true, typing });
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
  const { listing_id, body, attachment_url } = req.body as {
    listing_id?: number;
    body?: string;
    attachment_url?: string;
  };
  const text = (body ?? '').trim();
  if (!listing_id || (!text && !attachment_url)) {
    return res.status(400).json({ ok: false, error: 'listing_id and body or attachment required' });
  }
  if (!isValidAttachmentUrl(attachment_url)) {
    return res.status(400).json({ ok: false, error: 'Invalid attachment' });
  }

  const rate = assertMessageRateLimit(req.authUser!.id);
  if (!rate.ok) {
    return res.status(429).json({
      ok: false,
      error: 'Too many messages. Please wait a moment.',
      code: 'RATE_LIMIT',
      retry_after_sec: rate.retryAfterSec,
    });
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
       AND b.status IN ('confirmed','completed','checked_in','checked_out')
     LIMIT 1`,
    [listing_id, senderId],
  );
  const bookingConfirmed = confirmed.rowCount! > 0;
  const mod = text
    ? moderateMessage(text, bookingConfirmed)
    : { ok: true as const, body: attachment_url ? '📷 Photo' : '' };
  if (!mod.ok) {
    return res.status(400).json({ ok: false, error: mod.blockedReason });
  }
  const inserted = await insertUserMessage({
    listingId: listing_id,
    senderId,
    recipientId,
    body: mod.body || (attachment_url ? '📷 Photo' : ''),
    bookingConfirmed,
    attachmentUrl: attachment_url ?? null,
  });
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
    preview: mod.body || 'Photo',
    inquiry: !bookingConfirmed,
  });
  onGuestMessage(listing_id, senderId, recipientId, mod.body);
  return res.status(201).json({ ok: true, data: mapMessage(inserted) });
});

router.post('/:listingId/reply', requireAuth, async (req, res) => {
  const listingId = Number(req.params.listingId);
  const { body, guest_id, attachment_url } = req.body as {
    body?: string;
    guest_id?: number;
    attachment_url?: string;
  };
  const text = (body ?? '').trim();
  const listing = await pool.query('SELECT host_id, title FROM stays.listings WHERE id = $1', [
    listingId,
  ]);
  const l = listing.rows[0];
  if (
    !l ||
    !(await canManageListing(listingId, req.authUser!.id, { role: LISTING_ROLE_MESSAGES }))
  ) {
    return res.status(403).json({ ok: false, error: 'Forbidden' });
  }
  if (!guest_id || (!text && !attachment_url)) {
    return res.status(400).json({ ok: false, error: 'guest_id and body or attachment required' });
  }
  if (!isValidAttachmentUrl(attachment_url)) {
    return res.status(400).json({ ok: false, error: 'Invalid attachment' });
  }

  const rate = assertMessageRateLimit(req.authUser!.id);
  if (!rate.ok) {
    return res.status(429).json({
      ok: false,
      error: 'Too many messages. Please wait a moment.',
      code: 'RATE_LIMIT',
      retry_after_sec: rate.retryAfterSec,
    });
  }

  const confirmed = await pool.query(
    `SELECT 1 FROM stays.bookings WHERE listing_id = $1 AND guest_id = $2
     AND status IN ('confirmed','completed','checked_in','checked_out') LIMIT 1`,
    [listingId, guest_id],
  );
  const bookingConfirmed = confirmed.rowCount! > 0;
  const mod = text
    ? moderateMessage(text, bookingConfirmed)
    : { ok: true as const, body: attachment_url ? '📷 Photo' : '' };
  if (!mod.ok) return res.status(400).json({ ok: false, error: mod.blockedReason });
  const hostId = req.authUser!.id;
  const inserted = await insertUserMessage({
    listingId,
    senderId: hostId,
    recipientId: guest_id,
    body: mod.body || (attachment_url ? '📷 Photo' : ''),
    bookingConfirmed,
    attachmentUrl: attachment_url ?? null,
  });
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
    preview: mod.body || 'Photo',
  });
  onHostMessageReply(listingId, guest_id, hostId);
  return res.status(201).json({ ok: true, data: mapMessage(inserted) });
});

export default router;
