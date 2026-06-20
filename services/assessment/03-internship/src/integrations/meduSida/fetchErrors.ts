/** تبدیل خطای fetch/undici به پیام قابل‌فهم برای UI */
export function meduSidaFetchError(e: unknown, fallback = 'خطا در ارتباط با سرویس ظرفیت مدرسه'): Error {
  if ((e as Error).name === 'AbortError') {
    return new Error('مهلت درخواست به سرویس ظرفیت مدرسه به پایان رسید.');
  }
  const cause = (e as Error & { cause?: { code?: string; reason?: string } }).cause;
  if (cause?.code === 'ERR_TLS_CERT_ALTNAME_INVALID') {
    return new Error(
      'خطای SSL: نام میزبان با گواهی سرور هم‌خوان نیست. برای لوکال PREREG_MEDU_TLS_SKIP_VERIFY=1 بگذارید یا INTERNSHIP_SIDA_SERVICES_BASE_URL را اصلاح کنید.',
    );
  }
  const msg = (e as Error).message || '';
  if (msg === 'fetch failed' && cause) {
    return new Error(meduSidaFetchError(cause, fallback).message);
  }
  return new Error(msg || fallback);
}
