/**
 * باید قبل از هر ماژولی که process.env می‌خواند (مثل db/index) import شود.
 * در ESM همهٔ importها hoist می‌شوند؛ پس این فایل اولین import در index.ts است.
 */
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const serviceRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: path.join(serviceRoot, '.env') });

/** لوکال: فقط وقتی PREREG_MEDU_TLS_SKIP_VERIFY=1 TLS verification غیرفعال می‌شود */
function applyMeduTlsSkipVerifyIfConfigured(): void {
  const v = String(process.env.PREREG_MEDU_TLS_SKIP_VERIFY ?? '')
    .trim()
    .toLowerCase();
  const explicit = v === '1' || v === 'true' || v === 'yes';
  if (!explicit) return;

  process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
  console.warn('[internship] PREREG_MEDU_TLS_SKIP_VERIFY: TLS verification disabled (local dev only)');
}

applyMeduTlsSkipVerifyIfConfigured();
