import type { NextFunction, Request, Response } from 'express';
import { demoSandboxAllowed, isProductionNodeEnv } from '../lib/demoSandbox.js';

/**
 * Never expose demo-only endpoints in production (404, not 403).
 * Independent of PAYMENT_MODE — production must not advertise these routes.
 */
export function requireNonProduction(_req: Request, res: Response, next: NextFunction): void {
  if (isProductionNodeEnv()) {
    res.status(404).json({ ok: false, error: 'Not found' });
    return;
  }
  next();
}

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
