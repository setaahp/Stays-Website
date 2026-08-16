import rateLimit, { type Options, type RateLimitRequestHandler } from 'express-rate-limit';
import type { Request } from 'express';

export const WINDOW_15M = 15 * 60 * 1000;

/** Normalize IP for keys (express-rate-limit v7 has no ipKeyGenerator export). */
export function requestIp(req: Request): string {
  const raw = String(req.ip || req.socket.remoteAddress || '0.0.0.0');
  return raw.startsWith('::ffff:') ? raw.slice(7) : raw;
}

/** First non-empty string among body fields (lowercased). */
export function accountKeyFromBody(req: Request, fields: string[]): string {
  const body = (req.body ?? {}) as Record<string, unknown>;
  for (const f of fields) {
    const v = body[f];
    if (typeof v === 'string' && v.trim()) return v.trim().toLowerCase();
  }
  return 'unknown';
}

export type MakeLimiterOptions = Partial<Options> & {
  windowMs: number;
  max: number;
  /** Response envelope: Stays uses `ok`, SSO/base-entity often use `success`. */
  okField?: 'ok' | 'success';
  /** Optional localized error message. */
  errorMessage?: string;
};

/**
 * Shared 429 + Retry-After rate limiter factory.
 */
export function makeRateLimiter(
  name: string,
  opts: MakeLimiterOptions,
): RateLimitRequestHandler {
  const okField = opts.okField ?? 'ok';
  const errorMessage =
    opts.errorMessage ?? 'Too many requests. Please try again later.';

  return rateLimit({
    windowMs: opts.windowMs,
    max: opts.max,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: opts.keyGenerator,
    skip: opts.skip,
    validate: opts.validate,
    handler: (_req, res, _next, options) => {
      const retryAfterSec = Math.ceil(options.windowMs / 1000);
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        [okField]: false,
        error: errorMessage,
        code: 'RATE_LIMITED',
        limit: name,
        retry_after_sec: retryAfterSec,
      });
    },
  });
}

/** Per-IP limiter (default key = request IP). */
export function makeIpLimiter(
  name: string,
  opts: Omit<MakeLimiterOptions, 'keyGenerator'> & { windowMs: number; max: number },
): RateLimitRequestHandler {
  return makeRateLimiter(name, opts);
}

/**
 * Per-account limiter — keys by body account fields only (NOT account+IP),
 * so the same account is limited across different source IPs.
 */
export function makeAccountLimiter(
  name: string,
  accountFields: string[],
  opts: Omit<MakeLimiterOptions, 'keyGenerator'> & { windowMs: number; max: number },
): RateLimitRequestHandler {
  return makeRateLimiter(name, {
    ...opts,
    keyGenerator: (req) => `acct:${accountKeyFromBody(req, accountFields)}`,
  });
}
