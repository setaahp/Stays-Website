import type { CookieOptions, Request, Response } from 'express';
import { isLocalProductionSimulation, isProductionNodeEnv } from './demoSandbox.js';

export const REFRESH_COOKIE_NAME = 'stays_refresh';
/** Cookie is sent only to the refresh endpoint (not general API traffic). */
export const REFRESH_COOKIE_PATH = '/api/v1/stays/auth/refresh';

const REFRESH_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

function refreshCookieBaseOptions(): Pick<CookieOptions, 'httpOnly' | 'secure' | 'sameSite' | 'path'> {
  return {
    httpOnly: true,
    // Secure cookies are rejected by the browser on http://localhost.
    secure: isProductionNodeEnv() && !isLocalProductionSimulation(),
    sameSite: 'lax',
    path: REFRESH_COOKIE_PATH,
  };
}

export function setRefreshTokenCookie(res: Response, token: string): void {
  res.cookie(REFRESH_COOKIE_NAME, token, {
    ...refreshCookieBaseOptions(),
    maxAge: REFRESH_MAX_AGE_MS,
  });
}

export function clearRefreshTokenCookie(res: Response): void {
  res.clearCookie(REFRESH_COOKIE_NAME, refreshCookieBaseOptions());
}

export function readRefreshTokenCookie(req: Request): string | undefined {
  const raw = req.headers.cookie;
  if (!raw) return undefined;
  for (const segment of raw.split(';')) {
    const eq = segment.indexOf('=');
    if (eq < 0) continue;
    const key = segment.slice(0, eq).trim();
    if (key !== REFRESH_COOKIE_NAME) continue;
    const value = segment.slice(eq + 1).trim();
    if (!value) return undefined;
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  }
  return undefined;
}
