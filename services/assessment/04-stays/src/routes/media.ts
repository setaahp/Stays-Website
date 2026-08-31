/**
 * Demo media uploads — signed URL flow (assessment stand-in for S3/Cloudinary).
 * Client compresses → requests sign → PUTs data URL → stores public file URL on listing.
 */

import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { existsSync } from 'node:fs';
import { extname } from 'node:path';
import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { resolveStaysUploadSecret } from '../lib/uploadSecret.js';
import {
  MEDIA_UPLOAD_DIR,
  ensureMediaUploadDir,
  mediaFilePath,
  persistMediaFile,
} from '../lib/mediaStore.js';
import {
  MAX_UPLOAD_IMAGE_BYTES,
  isAllowedSignContentType,
  validateUploadedImageBuffer,
} from '../lib/mediaUploadValidation.js';

const router = Router();
ensureMediaUploadDir();
export { MEDIA_UPLOAD_DIR };

const SIGN_TTL_MS = 15 * 60 * 1000;

/** Base64 data-URL string ceiling (~10MB binary + prefix/padding). */
const MAX_DATA_URL_CHARS = Math.ceil(MAX_UPLOAD_IMAGE_BYTES * (4 / 3)) + 128;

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
  if (fromName && ['.jpg', '.jpeg', '.png', '.webp'].includes(fromName)) {
    return fromName === '.jpeg' ? '.jpg' : fromName;
  }
  if (ct?.includes('png')) return '.png';
  if (ct?.includes('webp')) return '.webp';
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
  if (content_type != null && !isAllowedSignContentType(content_type)) {
    return res.status(415).json({
      ok: false,
      error: 'فقط فایل‌های تصویری JPEG، PNG یا WebP مجاز هستند',
    });
  }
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
      file_ready: false,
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
  if (dataUrl.length > MAX_DATA_URL_CHARS) {
    return res.status(400).json({ ok: false, error: 'حجم عکس نباید بیشتر از ۱۰ مگابایت باشد' });
  }
  const parsed = parseDataUrl(dataUrl);
  if (!parsed) {
    return res.status(400).json({ ok: false, error: 'Invalid data URL' });
  }

  const rejected = validateUploadedImageBuffer(parsed.buffer);
  if (rejected) {
    return res.status(rejected.status).json({ ok: false, error: rejected.error });
  }

  try {
    persistMediaFile(key, parsed.buffer);
  } catch (err) {
    console.error('[stays] media persist failed:', err);
    return res.status(500).json({ ok: false, error: 'Failed to store upload' });
  }
  return res.status(201).json({
    ok: true,
    data: {
      key,
      file_url: `/api/v1/stays/media/files/${key}`,
      file_ready: true,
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
  const dest = mediaFilePath(key);
  if (!existsSync(dest)) {
    return res.status(404).json({ ok: false, error: 'Not found' });
  }
  return res.sendFile(dest);
});

export default router;
