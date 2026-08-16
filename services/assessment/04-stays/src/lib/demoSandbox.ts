/**
 * Shared gate for demo/sandbox HTTP endpoints and fake payments.
 * Requires BOTH: PAYMENT_MODE=demo AND NODE_ENV !== production.
 */
export function demoSandboxAllowed(): boolean {
  const mode = String(process.env.PAYMENT_MODE ?? '')
    .trim()
    .toLowerCase();
  const nodeEnv = String(process.env.NODE_ENV ?? '')
    .trim()
    .toLowerCase();
  return mode === 'demo' && nodeEnv !== 'production';
}
