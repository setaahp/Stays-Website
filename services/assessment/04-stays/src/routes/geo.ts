import { Router } from 'express';
import { makeIpLimiter, WINDOW_15M } from '@integrated-systems/auth-guards';
import {
  NeshanError,
  neshanForwardGeocode,
  neshanReverseGeocode,
} from '../lib/neshan.js';

const router = Router();

const faTooMany = 'تعداد درخواست‌ها زیاد است. لطفاً بعداً تلاش کنید.';

/** Public geocode proxy — IP-capped to protect Neshan quota. */
const geoIpLimiter = makeIpLimiter('neshan_geo_ip', {
  windowMs: WINDOW_15M,
  max: 60,
  okField: 'ok',
  errorMessage: faTooMany,
});

function sendNeshanError(res: import('express').Response, err: unknown) {
  if (err instanceof NeshanError) {
    return res.status(err.status).json({ ok: false, error: err.message, code: err.code });
  }
  const message = err instanceof Error ? err.message : 'Geocoding failed';
  return res.status(502).json({ ok: false, error: message, code: 'NESHAN_UPSTREAM_ERROR' });
}

/** GET /geo/search?address=... → { latitude, longitude } via Neshan v6 geocoding. */
router.get('/search', geoIpLimiter, async (req, res) => {
  const address = typeof req.query.address === 'string' ? req.query.address : '';
  if (!address.trim()) {
    return res.status(400).json({ ok: false, error: 'address required', code: 'ADDRESS_REQUIRED' });
  }
  try {
    const result = await neshanForwardGeocode(address);
    return res.json({
      ok: true,
      latitude: result.latitude,
      longitude: result.longitude,
      address: address.trim(),
    });
  } catch (err) {
    return sendNeshanError(res, err);
  }
});

/** GET /geo/reverse?lat=...&lng=... → address parts via Neshan v2 reverse. */
router.get('/reverse', geoIpLimiter, async (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return res.status(400).json({
      ok: false,
      error: 'lat and lng required',
      code: 'INVALID_COORDINATES',
    });
  }
  try {
    const result = await neshanReverseGeocode(lat, lng);
    return res.json({ ok: true, ...result });
  } catch (err) {
    return sendNeshanError(res, err);
  }
});

export default router;
