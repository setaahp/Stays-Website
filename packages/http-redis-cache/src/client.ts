import Redis from 'ioredis';

let client: Redis | null | undefined;

function resolveRedisUrl(): string {
  return (
    String(process.env.INTERNSHIP_REDIS_URL ?? '').trim() ||
    String(process.env.PREREG_REDIS_URL ?? '').trim() ||
    String(process.env.REDIS_URL ?? '').trim() ||
    String(process.env.SESSION_REDIS_URL ?? '').trim() ||
    ''
  );
}

/** آیا کش Redis فعال است (متغیر URL تنظیم شده باشد). */
export function isHttpRedisCacheEnabled(): boolean {
  return resolveRedisUrl().length > 0;
}

/**
 * کلاینت مشترک Redis؛ اگر URL تنظیم نشده باشد `null` (بدون خطا — فقط loader اجرا می‌شود).
 */
export function getHttpRedisClient(): Redis | null {
  const url = resolveRedisUrl();
  if (!url) return null;
  if (client != null) return client;
  const c = new Redis(url, {
    maxRetriesPerRequest: 2,
    enableReadyCheck: true,
    lazyConnect: false,
  });
  c.on('error', (err) => {
    console.warn('[http-redis-cache]', (err as Error).message);
  });
  client = c;
  return client;
}

/** برای تست یا تغییر REDIS_URL در runtime (مثلاً پس از loadEnv دیررس) */
export function resetHttpRedisClientForTests(): void {
  if (client) {
    void client.quit().catch(() => {});
  }
  client = undefined;
}
