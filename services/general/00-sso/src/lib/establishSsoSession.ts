import type { Request } from 'express';

export type SsoSessionUser = NonNullable<import('express-session').SessionData['user']>;

/**
 * Centralize password-login (and similar) session establishment:
 * assign `req.session.user` then persist to Redis via `session.save`.
 */
export function establishSsoSession(req: Request, user: SsoSessionUser): Promise<void> {
  req.session.user = user;
  return new Promise((resolve, reject) => {
    req.session.save((err) => (err ? reject(err) : resolve()));
  });
}
