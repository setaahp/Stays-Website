const SHELL_ORIGIN = (() => {
  const raw = (import.meta.env.VITE_SHELL_URL as string | undefined) ?? 'http://localhost:5173/'
  try {
    return new URL(raw).origin
  } catch {
    return 'http://localhost:5173'
  }
})()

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

export function ssoLoginHref(returnUrl?: string): string {
  const fallback =
    typeof window !== 'undefined'
      ? `${window.location.origin}${import.meta.env.BASE_URL}`
      : `${SHELL_ORIGIN}/flow-monitor/`
  const ret = (returnUrl ?? (typeof window !== 'undefined' ? window.location.href : fallback)).trim()
  const safeReturn =
    !ret || /\/login\/?(\?|$)/i.test(ret) || ret.endsWith('/login') ? fallback : ret

  if (typeof window !== 'undefined' && window.location.origin === SHELL_ORIGIN) {
    return `${SHELL_ORIGIN}/login?returnUrl=${encodeURIComponent(safeReturn)}`
  }
  return `${SSO_LOGIN_URL}?returnUrl=${encodeURIComponent(safeReturn)}`
}
