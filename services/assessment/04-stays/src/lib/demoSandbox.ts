/**
 * Shared gate for demo/sandbox HTTP endpoints and fake payments.
 * Requires BOTH: PAYMENT_MODE=demo AND NODE_ENV !== production.
 */

export function isProductionNodeEnv(): boolean {
  return (
    String(process.env.NODE_ENV ?? '')
      .trim()
      .toLowerCase() === 'production'
  );
}

/**
 * Local-only overlay: NODE_ENV=production gates (email/OTP/SHABA, no demo pay)
 * while still using sandbox Postgres / HTTP / console SMS.
 * Never set this on a public deploy.
 */
export function isLocalProductionSimulation(): boolean {
  if (!isProductionNodeEnv()) return false;
  const raw = String(process.env.STAYS_LOCAL_PRODUCTION ?? '')
    .trim()
    .toLowerCase();
  return raw === '1' || raw === 'true' || raw === 'yes';
}

export function isPaymentModeDemo(): boolean {
  return (
    String(process.env.PAYMENT_MODE ?? '')
      .trim()
      .toLowerCase() === 'demo'
  );
}

export function demoSandboxAllowed(): boolean {
  return isPaymentModeDemo() && !isProductionNodeEnv();
}

/**
 * v1: guests may book homes in production. Experience/service stay in the
 * catalog but POST /bookings is rejected. Non-production keeps all types.
 */
export function isOfferingGuestBookable(offering: string | null | undefined): boolean {
  const key = String(offering ?? 'home').trim().toLowerCase();
  if (key === 'home' || key === 'stay' || key === '') return true;
  return !isProductionNodeEnv();
}

/**
 * Fail-closed boot when production is misconfigured with PAYMENT_MODE=demo.
 * Demo HTTP routes and recordDemoPayment stay disabled via demoSandboxAllowed();
 * this refuses to start so the flag cannot ship on a public process.
 *
 * Call from bootstrap.ts after secret asserts.
 */
export function warnIfPaymentModeDemoInProduction(): void {
  if (!isProductionNodeEnv() || !isPaymentModeDemo()) return;

  const banner = [
    '',
    '╔══════════════════════════════════════════════════════════════════╗',
    '║  [stays] FATAL: PAYMENT_MODE=demo while NODE_ENV=production       ║',
    '║                                                                  ║',
    '║  Unset PAYMENT_MODE or set a real provider. See DEPLOYMENT_CHECKLIST.md. ║',
    '╚══════════════════════════════════════════════════════════════════╝',
    '',
  ].join('\n');
  console.error(banner);
  throw new Error(
    '[stays] FATAL: PAYMENT_MODE=demo is not allowed when NODE_ENV=production. ' +
      'Unset PAYMENT_MODE or set a real provider.',
  );
}
