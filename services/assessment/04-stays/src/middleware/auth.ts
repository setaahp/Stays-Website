import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

export type AuthUser = { id: number; email: string; full_name: string; is_host: boolean };

declare global {
  namespace Express {
    interface Request {
      authUser?: AuthUser;
    }
  }
}

function jwtSecret(): string {
  return process.env.STAYS_JWT_SECRET || 'stays-dev-secret';
}

export function signToken(user: AuthUser): string {
  return jwt.sign(user, jwtSecret(), { expiresIn: '7d' });
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) {
    res.status(401).json({ ok: false, error: 'Unauthorized' });
    return;
  }
  try {
    req.authUser = jwt.verify(token, jwtSecret()) as AuthUser;
    next();
  } catch {
    res.status(401).json({ ok: false, error: 'Invalid token' });
  }
}

export function optionalAuth(req: Request, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7) : null;
  if (token) {
    try {
      req.authUser = jwt.verify(token, jwtSecret()) as AuthUser;
    } catch {
      /* ignore */
    }
  }
  next();
}
