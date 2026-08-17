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
  const params = new URLSearchParams(window.location.search)
  navDebug("initial URL", {
    pathname: window.location.pathname,
    hasCode: params.has("code"),
    hasState: params.has("state"),
    hasError: params.has("error") || params.has("error_description"),
    hasHash: Boolean(window.location.hash),
    hashHasAccessToken: /(?:^|[&#])access_token=/.test(window.location.hash),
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
