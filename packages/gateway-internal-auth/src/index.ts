import { createHmac, timingSafeEqual } from 'node:crypto';

export const HEADER_USER_ID = 'x-user-id';
export const HEADER_USER_ROLES = 'x-user-roles';
export const HEADER_ACTIVE_ROLE = 'x-active-role';
export const HEADER_GATEWAY_TS = 'x-gateway-ts';
export const HEADER_GATEWAY_SIG = 'x-gateway-sig';

/** Headers the Gateway must strip from the client before attaching its own. */
export const CLIENT_FORGEABLE_USER_HEADERS = [
  HEADER_USER_ID,
  HEADER_USER_ROLES,
  HEADER_ACTIVE_ROLE,
  HEADER_GATEWAY_TS,
  HEADER_GATEWAY_SIG,
  'x-username',
  'x-impersonated-by',
  'x-impersonated-by-username',
] as const;

const WEAK_SECRETS = new Set(
  ['secret-123', 'change-me', 'change-me-in-production', 'secret', 'password'].map((s) =>
    s.toLowerCase(),
  ),
);

/**
 * Prefer GATEWAY_INTERNAL_SECRET; fall back to SESSION_SECRET if strong enough.
 * Returns null when unset/weak — backends must then refuse unsigned X-User-* trust.
 */
export function getGatewayInternalSecret(): string | null {
  const raw = (process.env.GATEWAY_INTERNAL_SECRET || process.env.SESSION_SECRET || '').trim();
  if (!raw || WEAK_SECRETS.has(raw.toLowerCase()) || raw.length < 16) return null;
  return raw;
}

export function requireGatewayInternalSecret(): string {
  const secret = getGatewayInternalSecret();
  if (!secret) {
    throw new Error(
      '[gateway-internal-auth] GATEWAY_INTERNAL_SECRET (or strong SESSION_SECRET, min 16 chars) is required',
    );
  }
  return secret;
}

function canonicalPayload(userId: string, roles: string, activeRole: string, ts: string): string {
  return `${userId}\n${roles}\n${activeRole}\n${ts}`;
}

export function signGatewayUserAssertion(input: {
  userId: string;
  roles: string;
  activeRole?: string;
  secret: string;
  nowMs?: number;
}): { ts: string; sig: string } {
  const ts = String(input.nowMs ?? Date.now());
  const activeRole = input.activeRole ?? '';
  const payload = canonicalPayload(input.userId, input.roles, activeRole, ts);
  const sig = createHmac('sha256', input.secret).update(payload, 'utf8').digest('hex');
  return { ts, sig };
}

export function verifyGatewayUserAssertion(input: {
  userId: string;
  roles: string;
  activeRole?: string;
  ts: string;
  sig: string;
  secret: string;
  /** Default 5 minutes clock skew / replay window. */
  maxAgeMs?: number;
}): boolean {
  const maxAge = input.maxAgeMs ?? 5 * 60 * 1000;
  const tsNum = Number(input.ts);
  if (!Number.isFinite(tsNum) || Math.abs(Date.now() - tsNum) > maxAge) return false;
  if (!/^[a-f0-9]{64}$/i.test(input.sig)) return false;

  const expected = signGatewayUserAssertion({
    userId: input.userId,
    roles: input.roles,
    activeRole: input.activeRole,
    secret: input.secret,
    nowMs: tsNum,
  }).sig;

  try {
    const a = Buffer.from(expected, 'utf8');
    const b = Buffer.from(input.sig, 'utf8');
    if (a.length !== b.length) return false;
    return timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export type VerifiedGatewayUser = { id: string; roles: string[] };

/**
 * Parse X-User-* only when X-Gateway-Sig verifies.
 * Unsigned or missing signature → null (do not trust raw headers).
 */
export function verifiedGatewayUserFromHeaders(
  headers: Record<string, string | string[] | undefined>,
  secret: string | null = getGatewayInternalSecret(),
): VerifiedGatewayUser | null {
  if (!secret) return null;

  const pick = (name: string): string => {
    const v = headers[name];
    return (Array.isArray(v) ? v[0] : v)?.toString().trim() ?? '';
  };

  const userId = pick(HEADER_USER_ID);
  if (!userId) return null;

  const roles = pick(HEADER_USER_ROLES);
  const activeRole = pick(HEADER_ACTIVE_ROLE);
  const ts = pick(HEADER_GATEWAY_TS);
  const sig = pick(HEADER_GATEWAY_SIG);
  if (!ts || !sig) return null;

  const ok = verifyGatewayUserAssertion({
    userId,
    roles,
    activeRole,
    ts,
    sig,
    secret,
  });
  if (!ok) return null;

  return {
    id: userId,
    roles: roles
      .split(',')
      .map((r) => r.trim())
      .filter(Boolean),
  };
}
