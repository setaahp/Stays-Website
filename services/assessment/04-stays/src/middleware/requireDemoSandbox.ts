import type { NextFunction, Request, Response } from 'express';
import { demoSandboxAllowed } from '../lib/demoSandbox.js';

/**
 * Blocks demo/debug routes unless PAYMENT_MODE=demo and NODE_ENV !== production.
 * Responds 404 (not 403) so production scanners do not learn the route exists.
 */
export function requireDemoSandbox(_req: Request, res: Response, next: NextFunction): void {
  if (!demoSandboxAllowed()) {
    res.status(404).json({ ok: false, error: 'Not found' });
    return;
  }
  next();
}
