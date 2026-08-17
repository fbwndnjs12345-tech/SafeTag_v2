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
const navDebug = (...args: unknown[]) => {
  if (NAV_DEBUG) console.info("[NAV_DEBUG]", ...args)
}

navDebug("client initialized", {
  persistSession: true,
  autoRefreshToken: true,
  detectSessionInUrl: true,
})

if (typeof window !== "undefined") {
  navDebug("initial URL", {
    pathname: window.location.pathname,
    hasCode: new URLSearchParams(window.location.search).has("code"),
    hasState: new URLSearchParams(window.location.search).has("state"),
    hasHash: Boolean(window.location.hash),
    hashHasAccessToken: /(?:^|[&#])access_token=/.test(window.location.hash),
    authStorageKeys: Object.keys(window.localStorage).filter((key) => key.includes("auth-token")),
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
