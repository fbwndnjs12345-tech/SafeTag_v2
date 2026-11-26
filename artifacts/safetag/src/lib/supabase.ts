import { createClient } from "@supabase/supabase-js"

// --- Supabase client (browser-safe) ---
const configuredUrl = import.meta.env.VITE_SUPABASE_URL?.trim()
const configuredAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim()

/**
 * Keep the public landing page bootable when deployment configuration is
 * incomplete. Auth/data requests will fail against this inert fallback, but
 * importing the app must never crash the entire React entry point.
 */
export const isSupabaseConfigured = Boolean(configuredUrl && configuredAnonKey)
const supabaseUrl = configuredUrl || "https://configuration-missing.supabase.co"
const supabaseAnonKey = configuredAnonKey || "missing-public-anon-key"

if (!isSupabaseConfigured) {
  console.error(
    "[SafeTag] Supabase environment variables are missing. Configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in the deployment environment."
  )
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
})
