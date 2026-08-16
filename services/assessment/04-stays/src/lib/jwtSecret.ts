/**
 * Stays JWT signing secret — fail closed, never fall back to a default.
 */

const WEAK_JWT_SECRETS = new Set(
  [
    'stays-dev-secret',
    'stays-assessment-jwt-secret-change-me',
    'change-me',
    'change-me-in-production',
    'secret',
    'jwt-secret',
    'jwt_secret',
    'dev-secret',
    'development',
    'test',
    'password',
  ].map((s) => s.toLowerCase()),
);

const MIN_SECRET_LENGTH = 24;

let cachedSecret: string | null = null;

/**
 * Resolve STAYS_JWT_SECRET or throw.
 * Missing, empty, known placeholders, or short values are rejected.
 */
export function resolveStaysJwtSecret(): string {
  if (cachedSecret) return cachedSecret;

  const raw = process.env.STAYS_JWT_SECRET;
  const secret = typeof raw === 'string' ? raw.trim() : '';

  if (!secret) {
    throw new Error(
      '[stays] FATAL: STAYS_JWT_SECRET is missing or empty. ' +
        'Set a strong secret (min 24 chars) before starting the server.',
    );
  }

  if (WEAK_JWT_SECRETS.has(secret.toLowerCase())) {
    throw new Error(
      '[stays] FATAL: STAYS_JWT_SECRET matches a known weak/placeholder value. ' +
        'Refuse to start — choose a unique strong secret.',
    );
  }

  if (secret.length < MIN_SECRET_LENGTH) {
    throw new Error(
      `[stays] FATAL: STAYS_JWT_SECRET is too short (${secret.length} < ${MIN_SECRET_LENGTH}). ` +
        'Refuse to start.',
    );
  }

  cachedSecret = secret;
  return cachedSecret;
}

/** Call as early as possible in boot — before routes are registered. */
export function assertStaysJwtSecretConfigured(): void {
  resolveStaysJwtSecret();
}

/** Test helper — clears cached secret between checks. */
export function resetStaysJwtSecretCacheForTests(): void {
  cachedSecret = null;
}
