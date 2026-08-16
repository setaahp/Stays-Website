/**
 * Explicit CORS allowlist for Stays API (never reflect arbitrary Origin).
 *
 * Sources (merged, de-duplicated):
 * - STAYS_CORS_ORIGINS — comma-separated origins (required for real prod frontends)
 * - Origin of STAYS_PUBLIC_APP_URL (already used for Stripe/ZarinPal redirects)
 * - Local defaults (mf-stays :3024, platform shell :5173) — only when NODE_ENV≠production
 */

function originFromUrl(raw: string | undefined): string | null {
  const s = String(raw ?? '').trim();
  if (!s) return null;
  try {
    const u = new URL(s);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    return u.origin;
  } catch {
    return null;
  }
}

const LOCAL_DEV_ORIGINS = [
  'http://localhost:3024',
  'http://127.0.0.1:3024',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
] as const;

export function resolveStaysCorsOrigins(): string[] {
  const set = new Set<string>();

  const csv = String(process.env.STAYS_CORS_ORIGINS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  for (const entry of csv) {
    const origin = originFromUrl(entry) ?? (entry.match(/^https?:\/\/[^/]+$/i) ? entry.replace(/\/$/, '') : null);
    if (origin) set.add(origin);
  }

  const fromPublic = originFromUrl(process.env.STAYS_PUBLIC_APP_URL);
  if (fromPublic) set.add(fromPublic);

  const isProd =
    String(process.env.NODE_ENV ?? '')
      .trim()
      .toLowerCase() === 'production';

  if (!isProd) {
    for (const o of LOCAL_DEV_ORIGINS) set.add(o);
  }

  return [...set];
}

/**
 * cors package `origin` option — allow only allowlisted browser Origins.
 * Requests with no Origin (curl, server-to-server) are allowed (no CORS headers needed).
 */
export function staysCorsOriginDelegate(
  origin: string | undefined,
  callback: (err: Error | null, allow?: boolean) => void,
): void {
  if (!origin) {
    callback(null, true);
    return;
  }
  const allowlist = resolveStaysCorsOrigins();
  if (allowlist.includes(origin)) {
    callback(null, true);
    return;
  }
  callback(null, false);
}
