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
 * Loud boot warning when production is misconfigured with PAYMENT_MODE=demo.
 * Demo HTTP routes and recordDemoPayment stay disabled via demoSandboxAllowed();
 * this only surfaces the misconfiguration so it cannot be silent.
 *
 * Call from bootstrap.ts after secret asserts.
 */
export function warnIfPaymentModeDemoInProduction(): void {
  if (!isProductionNodeEnv() || !isPaymentModeDemo()) return;

  const banner = [
    '',
    '╔══════════════════════════════════════════════════════════════════╗',
    '║  [stays] WARNING: PAYMENT_MODE=demo while NODE_ENV=production     ║',
    '║                                                                  ║',
    '║  Demo payments and sandbox HTTP routes remain DISABLED.          ║',
    '║  Set PAYMENT_MODE to a real provider (e.g. unset / zarinpal)      ║',
    '║  before a public launch. See DEPLOYMENT_CHECKLIST.md.            ║',
    '╚══════════════════════════════════════════════════════════════════╝',
    '',
  ].join('\n');
  console.error(banner);

  // Hard block (optional — enable later when ready for fail-closed boots):
  // if (String(process.env.ALLOW_DEMO_PAYMENTS_IN_PROD ?? '').trim().toLowerCase() !== 'true') {
  //   throw new Error(
  //     '[stays] FATAL: PAYMENT_MODE=demo is not allowed when NODE_ENV=production. ' +
  //       'Unset PAYMENT_MODE or set a real provider. ' +
  //       'Override only with ALLOW_DEMO_PAYMENTS_IN_PROD=true (not recommended).',
  //   );
  // }
}
