import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { pool } from '../db.js';
import { resolveStaysJwtSecret } from '../lib/jwtSecret.js';
import {
  denyJti,
  findActiveRefreshToken,
  hashToken,
  isJtiDenied,
  newTokenJti,
  revokeRefreshToken,
  storeRefreshToken,
} from '../lib/tokenDenylist.js';

export type AuthUser = { id: number; email: string; full_name: string; is_host: boolean };

type AccessPayload = AuthUser & { typ: 'access'; jti: string };
type RefreshPayload = { id: number; typ: 'refresh'; jti: string };

const ACCESS_TTL = '15m';
const ACCESS_TTL_MS = 15 * 60 * 1000;
const REFRESH_TTL = '7d';
const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000;

declare global {
  namespace Express {
    interface Request {
      authUser?: AuthUser;
      authJti?: string;
      authTokenExp?: Date;
    }
  }
}

function jwtSecret(): string {
  return resolveStaysJwtSecret();
}

function expDateFromNow(ms: number): Date {
  return new Date(Date.now() + ms);
}

function jwtExpToDate(payload: jwt.JwtPayload): Date {
  if (payload.exp) return new Date(payload.exp * 1000);
  return expDateFromNow(ACCESS_TTL_MS);
}

/** @deprecated Use issueTokenPair — kept name for call-site migration via issueTokenPair.token */
export function signToken(user: AuthUser): string {
  const { accessToken } = issueTokenPairSync(user);
  return accessToken;
}

function issueTokenPairSync(user: AuthUser): {
  accessToken: string;
  refreshToken: string;
  accessJti: string;
  refreshJti: string;
  refreshExpiresAt: Date;
} {
  const accessJti = newTokenJti();
  const refreshJti = newTokenJti();
  const accessToken = jwt.sign(
    {
      id: user.id,
      email: user.email,
      full_name: user.full_name,
      is_host: user.is_host,
      typ: 'access',
      jti: accessJti,
    } satisfies AccessPayload,
    jwtSecret(),
    { expiresIn: ACCESS_TTL },
  );
  const refreshToken = jwt.sign(
    {
      id: user.id,
      typ: 'refresh',
      jti: refreshJti,
    } satisfies RefreshPayload,
    jwtSecret(),
    { expiresIn: REFRESH_TTL },
  );
  return {
    accessToken,
    refreshToken,
    accessJti,
    refreshJti,
    refreshExpiresAt: expDateFromNow(REFRESH_TTL_MS),
  };
}

/** Issue access (15m) + refresh (7d); persists refresh hash for rotation. */
export async function issueTokenPair(user: AuthUser): Promise<{
  token: string;
  access_token: string;
  refresh_token: string;
  expires_in: number;
  user: AuthUser;
}> {
  const pair = issueTokenPairSync(user);
  await storeRefreshToken({
    jti: pair.refreshJti,
    userId: user.id,
    token: pair.refreshToken,
    expiresAt: pair.refreshExpiresAt,
  });
  return {
    token: pair.accessToken,
    access_token: pair.accessToken,
    refresh_token: pair.refreshToken,
    expires_in: Math.floor(ACCESS_TTL_MS / 1000),
    user,
  };
}

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) {
    res.status(401).json({ ok: false, error: 'Unauthorized' });
    return;
  }
  try {
    const payload = jwt.verify(token, jwtSecret()) as AccessPayload & jwt.JwtPayload;
    if (payload.typ !== 'access' || !payload.jti || !payload.id) {
      res.status(401).json({ ok: false, error: 'Invalid token' });
      return;
    }
    if (await isJtiDenied(payload.jti)) {
      res.status(401).json({ ok: false, error: 'Token revoked' });
      return;
    }
    req.authUser = {
      id: Number(payload.id),
      email: String(payload.email ?? ''),
      full_name: String(payload.full_name ?? ''),
      is_host: Boolean(payload.is_host),
    };
    req.authJti = payload.jti;
    req.authTokenExp = jwtExpToDate(payload);
    next();
  } catch {
    res.status(401).json({ ok: false, error: 'Invalid token' });
  }
}

export async function optionalAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7) : null;
  if (token) {
    try {
      const payload = jwt.verify(token, jwtSecret()) as AccessPayload & jwt.JwtPayload;
      if (payload.typ === 'access' && payload.jti && !(await isJtiDenied(payload.jti))) {
        req.authUser = {
          id: Number(payload.id),
          email: String(payload.email ?? ''),
          full_name: String(payload.full_name ?? ''),
          is_host: Boolean(payload.is_host),
        };
        req.authJti = payload.jti;
        req.authTokenExp = jwtExpToDate(payload);
      }
    } catch {
      /* ignore */
    }
  }
  next();
}

/** Revoke current access token (and optional refresh token) immediately. */
export async function logoutTokens(input: {
  accessJti: string;
  accessExp: Date;
  refreshToken?: string | null;
}): Promise<void> {
  if (input.accessJti) {
    await denyJti(input.accessJti, input.accessExp);
  }
  const refresh = input.refreshToken?.trim();
  if (!refresh) return;
  try {
    const payload = jwt.verify(refresh, jwtSecret()) as RefreshPayload & jwt.JwtPayload;
    if (payload.typ === 'refresh' && payload.jti) {
      await denyJti(payload.jti, jwtExpToDate(payload));
      await revokeRefreshToken(payload.jti);
    }
  } catch {
    /* ignore invalid refresh on logout */
  }
}

/**
 * Rotate refresh: deny old refresh jti, revoke DB row, issue new pair.
 */
export async function rotateRefreshToken(refreshToken: string): Promise<{
  token: string;
  access_token: string;
  refresh_token: string;
  expires_in: number;
  userId: number;
}> {
  let payload: RefreshPayload & jwt.JwtPayload;
  try {
    payload = jwt.verify(refreshToken, jwtSecret()) as RefreshPayload & jwt.JwtPayload;
  } catch {
    throw Object.assign(new Error('Invalid refresh token'), { code: 'INVALID_REFRESH' });
  }
  if (payload.typ !== 'refresh' || !payload.jti || !payload.id) {
    throw Object.assign(new Error('Invalid refresh token'), { code: 'INVALID_REFRESH' });
  }
  if (await isJtiDenied(payload.jti)) {
    throw Object.assign(new Error('Refresh token revoked'), { code: 'REFRESH_REVOKED' });
  }

  const stored = await findActiveRefreshToken(payload.jti);
  if (!stored || stored.token_hash !== hashToken(refreshToken)) {
    throw Object.assign(new Error('Refresh token revoked'), { code: 'REFRESH_REVOKED' });
  }

  await denyJti(payload.jti, jwtExpToDate(payload));

  const userRow = await pool.query(
    `SELECT id, email, full_name, is_host, deactivated_at FROM stays.users WHERE id = $1`,
    [payload.id],
  );
  const user = userRow.rows[0];
  if (!user || user.deactivated_at) {
    await revokeRefreshToken(payload.jti);
    throw Object.assign(new Error('User not found'), { code: 'INVALID_REFRESH' });
  }

  const pair = issueTokenPairSync({
    id: user.id,
    email: user.email,
    full_name: user.full_name,
    is_host: user.is_host,
  });
  await revokeRefreshToken(payload.jti, pair.refreshJti);
  await storeRefreshToken({
    jti: pair.refreshJti,
    userId: user.id,
    token: pair.refreshToken,
    expiresAt: pair.refreshExpiresAt,
  });

  return {
    token: pair.accessToken,
    access_token: pair.accessToken,
    refresh_token: pair.refreshToken,
    expires_in: Math.floor(ACCESS_TTL_MS / 1000),
    userId: user.id,
  };
}
