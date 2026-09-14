/**
 * Explicit CORS allowlist for Stays API (never reflect arbitrary Origin, never `*`).
 *
 * Sources (merged, de-duplicated):
 * - STAYS_ALLOWED_ORIGINS — preferred comma-separated origins
 * - STAYS_CORS_ORIGINS — legacy alias (same format; still honored)
 * - Origin of STAYS_PUBLIC_APP_URL (Stripe/ZarinPal return links)
 * - Local defaults (mf-stays :3024, platform shell :5173) — only when NODE_ENV≠production
 *
 * Unknown browser Origins are rejected (cors callback false → no ACAO header).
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

function parseOriginCsv(raw: string | undefined): string[] {
  const out: string[] = [];
  for (const entry of String(raw ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)) {
    const origin =
      originFromUrl(entry) ?? (entry.match(/^https?:\/\/[^/]+$/i) ? entry.replace(/\/$/, '') : null);
    if (origin) out.push(origin);
  }
  return out;
}

const LOCAL_DEV_ORIGINS = [
  'http://localhost:3024',
  'http://127.0.0.1:3024',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
] as const;

export function resolveStaysCorsOrigins(): string[] {
  const set = new Set<string>();

  // Preferred name + legacy alias
  for (const o of parseOriginCsv(process.env.STAYS_ALLOWED_ORIGINS)) set.add(o);
  for (const o of parseOriginCsv(process.env.STAYS_CORS_ORIGINS)) set.add(o);

  const fromPublic = originFromUrl(process.env.STAYS_PUBLIC_APP_URL);
  if (fromPublic) set.add(fromPublic);

  const isProd =
    String(process.env.NODE_ENV ?? '')
      .trim()
      .toLowerCase() === 'production';
  const localProd =
    isProd &&
    ['1', 'true', 'yes'].includes(
      String(process.env.STAYS_LOCAL_PRODUCTION ?? '')
        .trim()
        .toLowerCase(),
    );

  if (!isProd || localProd) {
    for (const o of LOCAL_DEV_ORIGINS) set.add(o);
  }

  return [...set];
}

/**
 * cors package `origin` option — allow only allowlisted browser Origins.
 * Requests with no Origin (curl, server-to-server) are allowed (no CORS headers needed).
 * Disallowed Origins → callback(null, false) so the browser gets no Access-Control-Allow-Origin.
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
