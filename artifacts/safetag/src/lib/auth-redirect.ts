const PENDING_AUTH_REDIRECT_KEY = "safetag:post-login-redirect"

export function getSafeAuthRedirect(value: string | null | undefined): string | null {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return null
  try {
    const url = new URL(value, window.location.origin)
    if (url.origin !== window.location.origin) return null
    const allowedRoots = ["/dashboard", "/home", "/map", "/items", "/register", "/messages", "/settings", "/activity", "/transfers"]
    if (!allowedRoots.some(root => url.pathname === root || url.pathname.startsWith(root + "/"))) return null
    return `${url.pathname}${url.search}${url.hash}`
  } catch {
    return null
  }
}

export function savePendingAuthRedirect(value: string | null | undefined): void {
  const safe = getSafeAuthRedirect(value)
  if (!safe) return
  try { window.sessionStorage.setItem(PENDING_AUTH_REDIRECT_KEY, safe) } catch { /* Storage is optional. */ }
}

export function getPendingAuthRedirect(fallback = "/dashboard"): string {
  try { return getSafeAuthRedirect(window.sessionStorage.getItem(PENDING_AUTH_REDIRECT_KEY)) ?? fallback } catch { return fallback }
}

export function consumePendingAuthRedirect(fallback = "/dashboard"): string {
  try {
    const value = window.sessionStorage.getItem(PENDING_AUTH_REDIRECT_KEY)
    window.sessionStorage.removeItem(PENDING_AUTH_REDIRECT_KEY)
    return getSafeAuthRedirect(value) ?? fallback
  } catch {
    return fallback
  }
}
