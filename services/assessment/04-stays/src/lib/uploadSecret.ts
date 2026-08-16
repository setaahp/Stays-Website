/**
 * Stays media upload HMAC secret — fail closed, never fall back to a default.
 */

const WEAK_UPLOAD_SECRETS = new Set(
  [
    'stays-demo-upload-secret',
    'stays-upload-secret',
    'change-me',
    'change-me-in-production',
    'secret',
    'password',
    'upload-secret',
    'dev-secret',
    'development',
    'test',
  ].map((s) => s.toLowerCase()),
);

const MIN_SECRET_LENGTH = 24;

let cachedSecret: string | null = null;

/**
 * Resolve STAYS_UPLOAD_SECRET or throw.
 * Missing, empty, known placeholders, or short values are rejected.
 */
export function resolveStaysUploadSecret(): string {
  if (cachedSecret) return cachedSecret;

  const raw = process.env.STAYS_UPLOAD_SECRET;
  const secret = typeof raw === 'string' ? raw.trim() : '';

  if (!secret) {
    throw new Error(
      '[stays] FATAL: STAYS_UPLOAD_SECRET is missing or empty. ' +
        'Set a strong secret (min 24 chars) before starting the server.',
    );
  }

  if (WEAK_UPLOAD_SECRETS.has(secret.toLowerCase())) {
    throw new Error(
      '[stays] FATAL: STAYS_UPLOAD_SECRET matches a known weak/placeholder value ' +
        '(e.g. stays-demo-upload-secret). Refuse to start — choose a unique strong secret.',
    );
  }

  if (secret.length < MIN_SECRET_LENGTH) {
    throw new Error(
      `[stays] FATAL: STAYS_UPLOAD_SECRET is too short (${secret.length} < ${MIN_SECRET_LENGTH}). ` +
        'Refuse to start.',
    );
  }

  cachedSecret = secret;
  return cachedSecret;
}

/** Call as early as possible in boot — before media routes are used. */
export function assertStaysUploadSecretConfigured(): void {
  resolveStaysUploadSecret();
}

/** Test helper — clears cached secret between checks. */
export function resetStaysUploadSecretCacheForTests(): void {
  cachedSecret = null;
}
