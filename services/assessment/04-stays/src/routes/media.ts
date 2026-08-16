/**
 * Demo media uploads — signed URL flow (assessment stand-in for S3/Cloudinary).
 * Client compresses → requests sign → PUTs data URL → stores public file URL on listing.
 */

import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { resolveStaysUploadSecret } from '../lib/uploadSecret.js';

const router = Router();

const __dirname = dirname(fileURLToPath(import.meta.url));
export const MEDIA_UPLOAD_DIR = join(__dirname, '../../uploads');
mkdirSync(MEDIA_UPLOAD_DIR, { recursive: true });

const SIGN_TTL_MS = 15 * 60 * 1000;

function signPayload(key: string, expires: number, userId: number): string {
  return createHmac('sha256', resolveStaysUploadSecret())
    .update(`${key}:${expires}:${userId}`)
    .digest('hex');
}

function verifySign(key: string, expires: number, userId: number, sig: string): boolean {
  if (!Number.isFinite(expires) || Date.now() > expires) return false;
  if (typeof sig !== 'string' || sig.length === 0) return false;
  const expected = signPayload(key, expires, userId);
  try {
    const a = Buffer.from(expected, 'utf8');
    const b = Buffer.from(sig, 'utf8');
    if (a.length !== b.length) return false;
    return timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

function extFromContentType(ct: string | undefined, filename?: string): string {
  const fromName = filename ? extname(filename).toLowerCase() : '';
  if (fromName && ['.jpg', '.jpeg', '.png', '.webp', '.gif'].includes(fromName)) return fromName;
  if (ct?.includes('png')) return '.png';
  if (ct?.includes('webp')) return '.webp';
  if (ct?.includes('gif')) return '.gif';
  return '.jpg';
}

function parseDataUrl(dataUrl: string): { mime: string; buffer: Buffer } | null {
  const m = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/s.exec(dataUrl);
  if (!m) return null;
  try {
    return { mime: m[1]!, buffer: Buffer.from(m[2]!, 'base64') };
  } catch {
    return null;
  }
}

/** POST /sign — returns time-limited upload + public file URLs */
router.post('/sign', requireAuth, (req, res) => {
  const { content_type, filename } = req.body as { content_type?: string; filename?: string };
  const ext = extFromContentType(content_type, filename);
  const key = `${Date.now()}-${randomBytes(8).toString('hex')}${ext}`;
  const expires = Date.now() + SIGN_TTL_MS;
  const uid = req.authUser!.id;
  const sig = signPayload(key, expires, uid);
  const q = new URLSearchParams({
    key,
    expires: String(expires),
    uid: String(uid),
    sig,
  });
  return res.json({
    ok: true,
    data: {
      key,
      upload_url: `/api/v1/stays/media/upload?${q.toString()}`,
      file_url: `/api/v1/stays/media/files/${key}`,
      expires_at: new Date(expires).toISOString(),
    },
  });
});

/** PUT/POST /upload?key&expires&uid&sig — body: { data_url } */
async function handleUpload(req: import('express').Request, res: import('express').Response) {
  const key = String(req.query.key || '');
  const expires = Number(req.query.expires);
  const uid = Number(req.query.uid);
  const sig = String(req.query.sig || '');
  if (!key || !/^[a-zA-Z0-9._-]+$/.test(key)) {
    return res.status(400).json({ ok: false, error: 'Invalid key' });
  }
  if (!verifySign(key, expires, uid, sig)) {
    return res.status(403).json({ ok: false, error: 'Invalid or expired upload signature' });
  }
  if (req.authUser && req.authUser.id !== uid) {
    return res.status(403).json({ ok: false, error: 'Forbidden' });
  }

  const dataUrl =
    typeof (req.body as { data_url?: string })?.data_url === 'string'
      ? (req.body as { data_url: string }).data_url
      : typeof req.body === 'string'
        ? req.body
        : null;
  if (!dataUrl) {
    return res.status(400).json({ ok: false, error: 'data_url required' });
  }
  if (dataUrl.length > 2_500_000) {
    return res.status(400).json({ ok: false, error: 'Image too large' });
  }
  const parsed = parseDataUrl(dataUrl);
  if (!parsed) {
    return res.status(400).json({ ok: false, error: 'Invalid data URL' });
  }

  const dest = join(MEDIA_UPLOAD_DIR, key);
  writeFileSync(dest, parsed.buffer);
  return res.status(201).json({
    ok: true,
    data: {
      key,
      file_url: `/api/v1/stays/media/files/${key}`,
    },
  });
}

router.put('/upload', requireAuth, (req, res) => {
  void handleUpload(req, res);
});
router.post('/upload', requireAuth, (req, res) => {
  void handleUpload(req, res);
});

/** GET /files/:key — public read of uploaded photo */
router.get('/files/:key', (req, res) => {
  const key = String(req.params.key || '');
  if (!/^[a-zA-Z0-9._-]+$/.test(key)) {
    return res.status(400).json({ ok: false, error: 'Invalid key' });
  }
  const dest = join(MEDIA_UPLOAD_DIR, key);
  if (!existsSync(dest)) {
    return res.status(404).json({ ok: false, error: 'Not found' });
  }
  return res.sendFile(dest);
});

export default router;
