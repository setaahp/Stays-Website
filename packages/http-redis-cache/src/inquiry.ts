import { createHash } from 'node:crypto';
import { parseTtlSeconds, redisDelKeys, redisGetJson, redisSetJson } from './cache.js';

/** پاسخ موفق استعلام والد — پیش‌فرض ۱۰ دقیقه */
export function ttlInquiryResultSeconds(): number {
  return parseTtlSeconds(process.env.HTTP_CACHE_TTL_INQUIRY_RESULT_SEC, 600);
}

export function inquiryResultCacheEnabled(): boolean {
  const v = String(process.env.PREREG_INQUIRY_RESULT_CACHE_ENABLED ?? 'true').trim().toLowerCase();
  return v !== '0' && v !== 'false' && v !== 'no';
}

function safeKeyPart(raw: string): string {
  return String(raw ?? '')
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .slice(0, 120);
}

/** fingerprint پایدار از ورودی استعلام (فقط فیلدهای معنادار) */
export function fingerprintInquiryPayload(payload: Record<string, unknown>): string {
  const sorted: Record<string, unknown> = {};
  for (const k of Object.keys(payload).sort()) {
    const v = payload[k];
    if (v === undefined || v === null) continue;
    if (typeof v === 'string' && !v.trim()) continue;
    sorted[k] = v;
  }
  return createHash('sha256').update(JSON.stringify(sorted)).digest('hex').slice(0, 32);
}

export function inquiryResultRedisKey(
  userId: string,
  mode: 'mock' | 'live',
  inquiryType: string,
  fingerprint: string,
): string {
  return `sp:v1:inquiry-result:${safeKeyPart(userId)}:${mode}:${safeKeyPart(inquiryType)}:${fingerprint}`;
}

export type CachedInquiryHttpResponse = {
  status: number;
  body: Record<string, unknown>;
  cachedAt: string;
};

function inquiryCacheDebugEnabled(): boolean {
  return String(process.env.PREREG_INQUIRY_CACHE_DEBUG ?? '0').trim() === '1';
}

export async function readInquirySuccessCache(
  userId: string,
  mode: 'mock' | 'live',
  inquiryType: string,
  fingerprintPayload: Record<string, unknown>,
): Promise<CachedInquiryHttpResponse | null> {
  if (!inquiryResultCacheEnabled()) return null;
  const uid = String(userId ?? '').trim();
  if (!uid) return null;
  const fp = fingerprintInquiryPayload(fingerprintPayload);
  const key = inquiryResultRedisKey(uid, mode, inquiryType, fp);
  const hit = await redisGetJson<CachedInquiryHttpResponse>(key);
  if (inquiryCacheDebugEnabled()) {
    console.info('[inquiry-cache]', hit ? 'HIT' : 'MISS', key);
  }
  return hit;
}

export async function writeInquirySuccessCache(
  userId: string,
  mode: 'mock' | 'live',
  inquiryType: string,
  fingerprintPayload: Record<string, unknown>,
  response: { status: number; body: Record<string, unknown> },
): Promise<void> {
  if (!inquiryResultCacheEnabled()) return;
  const uid = String(userId ?? '').trim();
  if (!uid) return;
  const fp = fingerprintInquiryPayload(fingerprintPayload);
  const key = inquiryResultRedisKey(uid, mode, inquiryType, fp);
  const entry: CachedInquiryHttpResponse = {
    status: response.status,
    body: response.body,
    cachedAt: new Date().toISOString(),
  };
  const ttl = ttlInquiryResultSeconds();
  await redisSetJson(key, entry, ttl);
  if (inquiryCacheDebugEnabled()) {
    console.info('[inquiry-cache]', 'WRITE', key, `ttl=${ttl}s`);
  }
}

export async function invalidateInquirySuccessCache(
  userId: string,
  mode: 'mock' | 'live',
  inquiryType: string,
  fingerprintPayload: Record<string, unknown>,
): Promise<void> {
  const uid = String(userId ?? '').trim();
  if (!uid) return;
  const fp = fingerprintInquiryPayload(fingerprintPayload);
  const key = inquiryResultRedisKey(uid, mode, inquiryType, fp);
  await redisDelKeys([key]);
}
