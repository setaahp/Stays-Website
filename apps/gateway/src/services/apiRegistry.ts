import { sequelize } from '../config/database';
import { QueryTypes } from 'sequelize';
import { pathToPattern } from '../config/pathPatterns';

export interface GatewayApiRow {
  id: number;
  path: string;
  method: string;
  is_enabled: boolean;
}

/**
 * هر API که از گیت‌وی فراخوانی می‌شود در جدول gateway_apis ثبت یا به‌روز می‌شود.
 * مسیر با پارامتر (مثلاً /persons/xxx) به الگو (مثلاً /persons/:personId) نرمال می‌شود.
 * اگر رکورد نبود با is_enabled=true اضافه می‌شود؛ اگر بود last_seen_at به‌روز می‌شود.
 * خروجی: وضعیت is_enabled برای تصمیم بلاک یا عبور.
 */
export async function ensureApiAndGet(
  path: string,
  method: string
): Promise<{ is_enabled: boolean }> {
  const methodUpper = (method || 'GET').toUpperCase();
  const pathPattern = pathToPattern(path);
  const rows = await sequelize.query<GatewayApiRow>(
    `INSERT INTO gateway_apis (path, method, is_enabled, first_seen_at, last_seen_at, created_at, updated_at)
     VALUES (:path, :method, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
     ON CONFLICT (path, method) DO UPDATE SET
       last_seen_at = CURRENT_TIMESTAMP,
       updated_at = CURRENT_TIMESTAMP
     RETURNING id, path, method, is_enabled`,
    {
      replacements: { path: pathPattern, method: methodUpper },
      type: QueryTypes.SELECT,
    }
  );
  const row = Array.isArray(rows) ? rows[0] : (rows as unknown as GatewayApiRow);
  if (!row) {
    return { is_enabled: true };
  }
  return { is_enabled: Boolean(row.is_enabled) };
}
