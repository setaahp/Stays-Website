import type { Request, Response, NextFunction } from 'express';

/** مسیرهایی که بدون session معتبر قابل دسترسی‌اند (whitelist). */
const PUBLIC_PATHS = new Set([
  '/api/v1/sso/login',
  '/api/v1/sso/refresh',
  '/api/v1/sso/auth-config',
]);

function isPublicPath(fullPath: string): boolean {
  if (PUBLIC_PATHS.has(fullPath)) return true;
  return /^\/api\/v1\/sso\/external\/[a-z0-9-]+\/(?:start|callback)$/i.test(fullPath);
}

export interface AuthUser {
  userId: number;
  roles: string[];
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

function getFullPath(req: Request): string {
  return (req.baseUrl || '') + (req.path || '');
}

/**
 * میدلور احراز هویت: برای مسیرهای غیرعمومی session را از Redis می‌خواند
 * (همان store سرویس SSO)، و req.user را از session.user پر می‌کند.
 * برای مسیرهای whitelist فقط next() می‌زند.
 */
export function authMiddleware(req: Request, res: Response, next: NextFunction): void {
  const fullPath = getFullPath(req);
  if (isPublicPath(fullPath)) {
    return next();
  }

  const sessionUser = req.session?.user;
  if (!sessionUser) {
    res.status(401).json({ error: 'Unauthorized', message: 'سشن یافت نشد. وارد شوید.' });
    return;
  }

  const roles = Array.isArray(sessionUser.roles) ? sessionUser.roles : [];
  req.user = {
    userId: sessionUser.id,
    roles,
  };
  if (req.session?.user && roles !== sessionUser.roles) {
    req.session.user.roles = roles;
  }
  next();
}
