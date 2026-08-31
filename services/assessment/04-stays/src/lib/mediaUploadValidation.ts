/**
 * Media upload validation — magic-byte image type + size (not trustable Content-Type / extension).
 */

export const MAX_UPLOAD_IMAGE_BYTES = 10 * 1024 * 1024;

export type AllowedImageMime = 'image/jpeg' | 'image/png' | 'image/webp';

const ALLOWED_SIGN_CONTENT_TYPES = new Set<string>([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

/** Detect real image type from file signature (first bytes). */
export function detectAllowedImageMime(buf: Buffer): AllowedImageMime | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'image/png';
  }
  if (
    buf.length >= 12 &&
    buf.toString('ascii', 0, 4) === 'RIFF' &&
    buf.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

export function isAllowedSignContentType(contentType: string | undefined): boolean {
  if (!contentType) return true; // extension may still be chosen later; magic bytes gate the upload
  const ct = contentType.trim().toLowerCase().split(';')[0]!.trim();
  return ALLOWED_SIGN_CONTENT_TYPES.has(ct);
}

export function extensionForAllowedMime(mime: AllowedImageMime): '.jpg' | '.png' | '.webp' {
  if (mime === 'image/png') return '.png';
  if (mime === 'image/webp') return '.webp';
  return '.jpg';
}

/**
 * Validate decoded upload bytes before persist.
 * @returns null if OK, otherwise { status, error } for the JSON response.
 */
export function validateUploadedImageBuffer(
  buf: Buffer,
): { status: 400 | 415; error: string } | null {
  if (buf.length === 0) {
    return { status: 400, error: 'فایل خالی است' };
  }
  if (buf.length > MAX_UPLOAD_IMAGE_BYTES) {
    return { status: 400, error: 'حجم عکس نباید بیشتر از ۱۰ مگابایت باشد' };
  }
  if (!detectAllowedImageMime(buf)) {
    return {
      status: 415,
      error: 'فقط فایل‌های تصویری JPEG، PNG یا WebP مجاز هستند',
    };
  }
  return null;
}
