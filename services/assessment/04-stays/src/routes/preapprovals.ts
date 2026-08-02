import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import {
  createPreapproval,
  getThreadPreapproval,
} from '../lib/preapprovalService.js';

const router = Router();

router.get('/thread', requireAuth, async (req, res) => {
  const listingId = Number(req.query.listing_id);
  const guestId = Number(req.query.guest_id);
  if (!Number.isFinite(listingId) || !Number.isFinite(guestId)) {
    return res.status(400).json({ ok: false, error: 'listing_id and guest_id required' });
  }
  const uid = req.authUser!.id;
  // Host or the guest themselves may view the active offer
  const row = await getThreadPreapproval(listingId, guestId);
  if (!row) return res.json({ ok: true, data: null });
  if (uid !== Number(row.host_id) && uid !== Number(row.guest_id)) {
    return res.status(403).json({ ok: false, error: 'Forbidden' });
  }
  return res.json({ ok: true, data: row });
});

router.post('/', requireAuth, async (req, res) => {
  const body = req.body as {
    listing_id?: number;
    guest_id?: number;
    check_in?: string;
    check_out?: string;
    guests?: number;
    offer_price?: number;
    message?: string;
  };
  if (!body.listing_id || !body.guest_id || !body.check_in || !body.check_out || body.offer_price == null) {
    return res.status(400).json({
      ok: false,
      error: 'listing_id, guest_id, check_in, check_out, offer_price required',
    });
  }
  try {
    const data = await createPreapproval({
      hostId: req.authUser!.id,
      listingId: Number(body.listing_id),
      guestId: Number(body.guest_id),
      checkIn: String(body.check_in).slice(0, 10),
      checkOut: String(body.check_out).slice(0, 10),
      guests: Number(body.guests ?? 1),
      offerPrice: Number(body.offer_price),
      message: body.message,
    });
    return res.status(201).json({ ok: true, data });
  } catch (err) {
    const e = err as Error & { code?: string };
    const code = e.code || 'ERROR';
    const status =
      code === 'FORBIDDEN'
        ? 403
        : code === 'NOT_FOUND' || code === 'GUEST_NOT_FOUND'
          ? 404
          : code === 'DATE_CONFLICT'
            ? 409
            : 400;
    return res.status(status).json({ ok: false, error: e.message, code });
  }
});

export default router;
