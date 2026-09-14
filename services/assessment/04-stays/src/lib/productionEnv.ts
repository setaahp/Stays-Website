/**
 * Production-only env validation — fail closed before the server accepts traffic.
 * ZarinPal merchant/callback are optional while ZP phase 1 is paused; ZARINPAL_SANDBOX
 * is enforced separately in zarinpalConfig.ts.
 */
import { isLocalProductionSimulation, isProductionNodeEnv, isPaymentModeDemo } from './demoSandbox.js';
import { isEmailVerifiedRequiredForBooking } from './guestVerification.js';

const PLACEHOLDER_MARKERS = [
  'changeme',
  'change-me',
  'replace-with',
  'example.com',
  'stays.example',
  'your-domain',
  'localhost',
  '127.0.0.1',
  'sandbox-dev',
] as const;

function env(name: string): string {
  return String(process.env[name] ?? '').trim();
}

function looksLikePlaceholder(value: string): boolean {
  const lower = value.toLowerCase();
  return PLACEHOLDER_MARKERS.some((m) => lower.includes(m));
}

function parseHttpsOrigin(raw: string): string | null {
  const s = raw.trim();
  if (!s) return null;
  try {
    const u = new URL(s.startsWith('http') ? s : `https://${s}`);
    if (u.protocol !== 'https:') return null;
    if (looksLikePlaceholder(u.hostname)) return null;
    return u.origin;
  } catch {
    return null;
  }
}

function parseOriginList(raw: string): string[] {
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((entry) => parseHttpsOrigin(entry) ?? (parseHttpsOrigin(`https://${entry}`)))
    .filter((o): o is string => o != null);
}

function assertTrustProxy(errors: string[]): void {
  const raw = env('STAYS_TRUST_PROXY').toLowerCase();
  if (!raw) {
    errors.push('STAYS_TRUST_PROXY must be set (e.g. 1) behind nginx/Caddy/load balancer');
    return;
  }
  if (raw !== '1' && raw !== 'true' && !/^\d+$/.test(raw)) {
    errors.push('STAYS_TRUST_PROXY must be 1, true, or a hop count (e.g. 2)');
  }
}

function assertDatabaseUrl(errors: string[]): void {
  const url = env('STAYS_DATABASE_URL');
  if (!url) {
    errors.push('STAYS_DATABASE_URL is required');
    return;
  }
  if (looksLikePlaceholder(url)) {
    errors.push('STAYS_DATABASE_URL looks like sandbox/placeholder — use production Postgres URL');
  }
  try {
    const u = new URL(url);
    if (u.protocol !== 'postgresql:' && u.protocol !== 'postgres:') {
      errors.push('STAYS_DATABASE_URL must use postgresql:// scheme');
    }
    if (!u.pathname.replace(/^\//, '')) {
      errors.push('STAYS_DATABASE_URL must include database name in path');
    }
  } catch {
    errors.push('STAYS_DATABASE_URL is not a valid URL');
  }
}

function assertPublicAppUrl(errors: string[]): void {
  const raw = env('STAYS_PUBLIC_APP_URL');
  if (!raw) {
    errors.push('STAYS_PUBLIC_APP_URL is required (public HTTPS app URL, e.g. https://stays.sabat.ir/stays)');
    return;
  }
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:') {
      errors.push('STAYS_PUBLIC_APP_URL must use https:// in production');
    }
    if (looksLikePlaceholder(u.hostname)) {
      errors.push('STAYS_PUBLIC_APP_URL must not use localhost or example.com placeholders');
    }
  } catch {
    errors.push('STAYS_PUBLIC_APP_URL is not a valid URL');
  }
}

function assertAllowedOrigins(errors: string[]): void {
  const combined = [env('STAYS_ALLOWED_ORIGINS'), env('STAYS_CORS_ORIGINS')].filter(Boolean).join(',');
  const origins = parseOriginList(combined);
  if (!origins.length) {
    errors.push(
      'STAYS_ALLOWED_ORIGINS must list at least one https origin (comma-separated, e.g. https://stays.sabat.ir)',
    );
  }
}

function assertSmtp(errors: string[]): void {
  const host = env('SMTP_HOST');
  const user = env('SMTP_USER');
  const pass = env('SMTP_PASSWORD') || env('SMTP_PASS');
  const from = env('SMTP_FROM');

  if (!host) errors.push('SMTP_HOST is required (e.g. smtp.gmail.com or mail.sabat.ir)');
  if (!user) errors.push('SMTP_USER is required');
  if (!pass) errors.push('SMTP_PASSWORD (or SMTP_PASS) is required');
  if (!from) {
    errors.push('SMTP_FROM is required (e.g. no-reply@sabat.ir)');
  } else if (looksLikePlaceholder(from)) {
    errors.push('SMTP_FROM must not use stays.example or other placeholder domain');
  }
}

function assertSms(errors: string[]): void {
  const provider = env('SMS_PROVIDER').toLowerCase() || 'console';
  if (!provider || provider === 'console') {
    errors.push('SMS_PROVIDER must be set to kavenegar, melipayamak, or ghasedak (not console)');
    return;
  }
  if (!['kavenegar', 'melipayamak', 'ghasedak'].includes(provider)) {
    errors.push(`SMS_PROVIDER "${provider}" is not supported — use kavenegar, melipayamak, or ghasedak`);
  }
  if (!env('SMS_API_KEY')) {
    errors.push('SMS_API_KEY is required');
  }
  if (!env('SMS_SENDER_LINE')) {
    errors.push('SMS_SENDER_LINE is required (sender number / line from provider panel)');
  }
}

function assertPaymentMode(errors: string[]): void {
  if (isPaymentModeDemo()) {
    errors.push('PAYMENT_MODE must not be demo in production (unset or use a real provider)');
  }
}

/**
 * Validate production env. No-op when NODE_ENV !== production.
 * JWT/upload secrets and ZARINPAL_SANDBOX are validated in sibling boot asserts.
 */
export function assertProductionEnvConfigured(): void {
  if (!isProductionNodeEnv()) return;

  if (!isEmailVerifiedRequiredForBooking()) {
    throw new Error(
      '[stays] FATAL: REQUIRE_EMAIL_VERIFIED_FOR_BOOKING=false is not allowed when NODE_ENV=production. ' +
        'Guests must verify email before booking in production. Unset the flag or set it to true.',
    );
  }

  if (isLocalProductionSimulation()) {
    console.warn(
      '[stays] STAYS_LOCAL_PRODUCTION=1 — production feature gates are ON; ' +
        'HTTPS/SMTP/SMS/CORS boot checks are skipped (local sandbox simulation only).',
    );
    return;
  }

  const errors: string[] = [];
  assertDatabaseUrl(errors);
  assertPublicAppUrl(errors);
  assertAllowedOrigins(errors);
  assertTrustProxy(errors);
  assertSmtp(errors);
  assertSms(errors);
  assertPaymentMode(errors);

  if (errors.length === 0) return;

  const body = errors.map((e) => `  • ${e}`).join('\n');
  throw new Error(
    `[stays] FATAL: Production environment validation failed (${errors.length} issue(s)):\n${body}\n` +
      'See .env.production.example and DEPLOYMENT_CHECKLIST.md',
  );
}
