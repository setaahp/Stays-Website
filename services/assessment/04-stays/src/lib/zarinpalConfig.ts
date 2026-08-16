/**
 * ZarinPal sandbox mode — fail closed in production.
 * Production must set ZARINPAL_SANDBOX=false explicitly (never silently sandbox).
 */

function parseSandboxFlag(raw: string | undefined): boolean | null {
  if (raw == null) return null;
  const v = String(raw).trim().toLowerCase();
  if (v === '') return null;
  if (v === 'false' || v === '0' || v === 'no') return false;
  if (v === 'true' || v === '1' || v === 'yes') return true;
  return true;
}

/**
 * Call at boot. In production, ZARINPAL_SANDBOX must be explicitly false.
 */
export function assertZarinpalSandboxSafeForProduction(): void {
  const nodeEnv = String(process.env.NODE_ENV ?? '')
    .trim()
    .toLowerCase();
  if (nodeEnv !== 'production') return;

  const parsed = parseSandboxFlag(process.env.ZARINPAL_SANDBOX);
  if (parsed === null) {
    throw new Error(
      '[stays] FATAL: ZARINPAL_SANDBOX must be explicitly set to "false" when NODE_ENV=production. ' +
        'Refusing to start with an unset/default sandbox flag.',
    );
  }
  if (parsed === true) {
    throw new Error(
      '[stays] FATAL: ZARINPAL_SANDBOX=true is not allowed when NODE_ENV=production. ' +
        'Set ZARINPAL_SANDBOX=false for live merchant verification.',
    );
  }
}

/**
 * Whether to use ZarinPal sandbox API.
 * - Production: always false after boot assert (explicit false required).
 * - Non-production: defaults to true unless explicitly set to false.
 */
export function zarinpalSandbox(): boolean {
  const parsed = parseSandboxFlag(process.env.ZARINPAL_SANDBOX);
  if (parsed !== null) return parsed;
  return String(process.env.NODE_ENV ?? '')
    .trim()
    .toLowerCase() !== 'production';
}
