/** Shell hosts `/login` and forwards to mf-sso with returnUrl. */
const SHELL_ORIGIN = (() => {
  const raw = (import.meta.env.VITE_SHELL_URL as string | undefined) ?? 'http://localhost:5173/'
  try {
    return new URL(raw).origin
  } catch {
    return 'http://localhost:5173'
  }
})()

/** Fallback when opening SSO directly (dev without Shell). */
const SSO_LOGIN_URL = (() => {
  const raw =
    (import.meta.env.VITE_SSO_LOGIN_URL as string | undefined) ?? 'http://localhost:5176/login/'
  try {
    const u = new URL(raw)
    const path = u.pathname.endsWith('/') ? u.pathname : `${u.pathname}/`
    return `${u.origin}${path}`
  } catch {
    return 'http://localhost:5176/login/'
  }
})()

/**
 * URL صفحه ورود با بازگشت به استودیو (نه `/login` روی :3020 که وجود ندارد).
 */
export function ssoLoginHref(returnUrl?: string): string {
  const fallback =
    typeof window !== 'undefined'
      ? `${window.location.origin}${import.meta.env.BASE_URL}`
      : `${SHELL_ORIGIN}/workflow/`
  const ret = (returnUrl ?? (typeof window !== 'undefined' ? window.location.href : fallback)).trim()
  // Never bounce back to the broken same-origin /login path
  const safeReturn =
    !ret || /\/login\/?(\?|$)/i.test(ret) || ret.endsWith('/login') ? fallback : ret

  // Prefer Shell so returnUrl is preserved the same way as IAM
  if (typeof window !== 'undefined' && window.location.origin === SHELL_ORIGIN) {
    return `${SHELL_ORIGIN}/login?returnUrl=${encodeURIComponent(safeReturn)}`
  }
  return `${SSO_LOGIN_URL}?returnUrl=${encodeURIComponent(safeReturn)}`
}
