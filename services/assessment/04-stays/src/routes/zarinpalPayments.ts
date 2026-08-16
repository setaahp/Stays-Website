import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import {
  BookingEngineError,
  confirmBookingFromZarinpalCallback,
  startZarinpalPaymentForBooking,
} from '../bookingEngine/actions.js';
import { paymentIpLimiter, paymentUserLimiter } from '../middleware/rateLimits.js';
import { zarinpalConfigured } from '../lib/zarinpal.js';

const router = Router();

const FRONTEND_TRIPS =
  process.env.STAYS_PUBLIC_APP_URL?.replace(/\/$/, '') || 'http://localhost:3024/stays';

function mapZarinpalError(err: unknown, res: import('express').Response): boolean {
  if (!(err instanceof BookingEngineError)) return false;
  const code = err.code;
  const status =
    code === 'NOT_FOUND' ? 404
    : code === 'FORBIDDEN' ? 403
    : code === 'UNAUTHORIZED' ? 401
    : code === 'ZARINPAL_NOT_CONFIGURED' ? 503
    : code === 'AMOUNT_MISMATCH' ||
        code === 'ZARINPAL_VERIFY_FAILED' ||
        code === 'ZARINPAL_PAYMENT_FAILED'
      ? 409
    : code === 'ZARINPAL_INVALID_CALLBACK' ? 422
    : code === 'ZARINPAL_REQUEST_FAILED' ? 502
    : 422;
  res.status(status).json({ ok: false, error: err.message, code });
  return true;
}

/**
 * POST /payments/zarinpal/request
 * Body: { booking_id } only — amount is loaded from stays.bookings.total_price.
 */
router.post('/request', requireAuth, paymentIpLimiter, paymentUserLimiter, async (req, res) => {
  if (!zarinpalConfigured()) {
    return res.status(503).json({
      ok: false,
      error: 'ZarinPal is not configured (set ZARINPAL_MERCHANT_ID)',
      code: 'ZARINPAL_NOT_CONFIGURED',
    });
  }
  const body = (req.body ?? {}) as { booking_id?: number; bookingId?: number; amount?: unknown };
  const bookingId = Number(body.booking_id ?? body.bookingId);
  if (!Number.isFinite(bookingId) || bookingId <= 0) {
    return res.status(400).json({ ok: false, error: 'booking_id required' });
  }
  // Explicitly ignore any client-supplied amount (even if present).
  void body.amount;

  try {
    const data = await startZarinpalPaymentForBooking(bookingId, req.authUser!.id);
    return res.status(201).json({ ok: true, data });
  } catch (err) {
    if (mapZarinpalError(err, res)) return;
    throw err;
  }
});

/**
 * GET/POST /payments/zarinpal/callback?Authority=...&Status=...
 * Redirect params are NOT trusted for success — Verify API + server amount required.
 */
async function handleCallback(req: import('express').Request, res: import('express').Response) {
  const q = { ...req.query, ...(req.body as object) } as Record<string, unknown>;
  const authority = String(q.Authority ?? q.authority ?? '').trim();
  const status = String(q.Status ?? q.status ?? '').trim();

  if (!authority) {
    return res.status(422).json({ ok: false, error: 'Missing Authority', code: 'ZARINPAL_INVALID_CALLBACK' });
  }

  try {
    const booking = await confirmBookingFromZarinpalCallback({
      authority,
      callbackStatus: status || null,
    });
    const bookingId = Number(booking.id);
    // Prefer browser redirect back to trips; API clients can use Accept: application/json.
    const wantsJson = String(req.headers.accept ?? '').includes('application/json');
    if (wantsJson) {
      return res.json({
        ok: true,
        data: booking,
        provider: 'zarinpal',
        authority,
      });
    }
    return res.redirect(
      302,
      `${FRONTEND_TRIPS}/trips?payment=success&booking_id=${bookingId}&provider=zarinpal`,
    );
  } catch (err) {
    const code =
      err && typeof err === 'object' && 'code' in err ? String((err as { code: string }).code) : '';
    const message = err instanceof Error ? err.message : 'ZarinPal callback failed';
    console.error('[zarinpal callback]', code || 'ERROR', message);
    const wantsJson = String(req.headers.accept ?? '').includes('application/json');
    if (wantsJson) {
      if (mapZarinpalError(err, res)) return;
      return res.status(409).json({ ok: false, error: message, code: code || 'ZARINPAL_VERIFY_FAILED' });
    }
    return res.redirect(
      302,
      `${FRONTEND_TRIPS}/trips?payment=failed&code=${encodeURIComponent(code || 'ZARINPAL_VERIFY_FAILED')}`,
    );
  }
}

router.get('/callback', paymentIpLimiter, (req, res) => {
  void handleCallback(req, res);
});
router.post('/callback', paymentIpLimiter, (req, res) => {
  void handleCallback(req, res);
});

export default router;
