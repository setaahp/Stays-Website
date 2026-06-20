import type { Request, Response, NextFunction } from 'express';
import { ensureApiAndGet } from '../services/apiRegistry';

function getFullPath(req: Request): string {
  return (req.baseUrl || '') + (req.path || '');
}

/**
 * میدلور ثبت و کنترل API در گیت‌وی:
 * - هر درخواست API در جدول gateway_apis ثبت یا به‌روز می‌شود (last_seen_at).
 * - اگر API در لیست بسته شده باشد (is_enabled=false) درخواست بلاک می‌شود.
 * - در غیر این صورت به قوانین دسترسی (rules) و سپس پروکسی می‌رسد.
 */
export function apiRegistryMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const fullPath = getFullPath(req);
  const method = req.method || 'GET';

  ensureApiAndGet(fullPath, method)
    .then(({ is_enabled }) => {
      if (!is_enabled) {
        res.status(403).json({
          error: 'Forbidden',
          message: 'این API در گیت‌وی غیرفعال شده است.',
        });
        return;
      }
      next();
    })
    .catch((err) => {
      console.error('API registry error:', err);
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'خطا در بررسی وضعیت API.',
      });
    });
}
