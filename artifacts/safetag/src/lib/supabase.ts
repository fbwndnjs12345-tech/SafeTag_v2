import { createClient } from "@supabase/supabase-js"

// --- Supabase client (browser-safe) ---
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseAnonKey) {
  console.error(
    "Missing Supabase configuration. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.local."
  )
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
})

// Temporary Naver OAuth diagnostics. No tokens/secrets are logged.
const NAV_DEBUG = import.meta.env.VITE_NAV_DEBUG !== "false"
const navDebug = (label: string, payload?: Record<string, unknown>) => {
  if (!NAV_DEBUG) return
  console.info(`[NAV_DEBUG] ${label}`, payload ? JSON.stringify(payload) : "")
}

const storageKey = `sb-${new URL(supabaseUrl).hostname.split(".")[0]}-auth-token`

navDebug("client initialized", {
  persistSession: true,
  autoRefreshToken: true,
  detectSessionInUrl: true,
  flowType: "pkce (SDK default; not explicitly configured)",
  storageKey,
  storageAdapter: "localStorage (SDK default in browser)",
})

if (typeof window !== "undefined") {
  const searchParams = new URLSearchParams(window.location.search)
  const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""))
  const getFirst = (name: string) => searchParams.get(name) ?? hashParams.get(name)
  const hasParam = (name: string) => searchParams.has(name) || hashParams.has(name)
  const redactSensitive = (value: string | null) => {
    if (!value) return null
    return value
      .replace(/eyJ[a-zA-Z0-9_-]{20,}/g, "[REDACTED_TOKEN]")
      .replace(/(?:access_token|refresh_token|client_secret|service_role|apikey)=([^&\s]+)/gi, "$1=[REDACTED]")
  }

  navDebug("initial URL", {
    pathname: window.location.pathname,
    hasCode: hasParam("code"),
    hasState: hasParam("state"),
    hasError: hasParam("error") || hasParam("error_description"),
    hasHash: Boolean(window.location.hash),
    hashHasAccessToken: hashParams.has("access_token"),
  })

  navDebug("oauth callback diagnostics", {
    pathname: window.location.pathname,
    hasCode: hasParam("code"),
    hasState: hasParam("state"),
    error: redactSensitive(getFirst("error")),
    error_description: redactSensitive(getFirst("error_description")),
    error_code: redactSensitive(getFirst("error_code")),
    error_reason: redactSensitive(getFirst("error_reason")),
    error_status: redactSensitive(getFirst("error_status")),
  })

  navDebug("auth storage", {
    storageKey,
    exists: window.localStorage.getItem(storageKey) !== null,
  })
}

// Register immediately after createClient so post-redirect auth events cannot
// be missed while React is mounting the AuthProvider.
supabase.auth.onAuthStateChange((event, session) => {
  navDebug("auth event", {
    event,
    hasSession: Boolean(session),
    hasUser: Boolean(session?.user),
  })
})
