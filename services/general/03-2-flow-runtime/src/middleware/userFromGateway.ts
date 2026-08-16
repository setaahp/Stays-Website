import type { Request, Response, NextFunction } from 'express';
import { verifiedGatewayUserFromHeaders } from '@integrated-systems/gateway-internal-auth';

export interface GatewayUser {
  id: string;
  roles: string[];
}

declare global {
  namespace Express {
    interface Request {
      user?: GatewayUser | null;
    }
  }
}

/**
 * Trust X-User-* only when accompanied by a valid Gateway HMAC (X-Gateway-Sig).
 * Raw/forged headers without signature are ignored.
 */
export function userFromGatewayHeaders(req: Request, res: Response, next: NextFunction): void {
  const verified = verifiedGatewayUserFromHeaders(
    req.headers as Record<string, string | string[] | undefined>,
  );
  req.user = verified;
  next();
}
