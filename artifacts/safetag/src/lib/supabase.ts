import { createClient } from "@supabase/supabase-js"

// --- Supabase client (browser-safe) ---
// These values are public browser configuration. Never put a service-role key
// in VITE_* variables; privileged keys belong only in trusted server functions.
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    "SafeTag cannot start: VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY must be configured in the deployment environment or .env.local."
  )
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
})
