import { createClient } from "@supabase/supabase-js"

// --- Supabase client (browser-safe) ---
// URL and anon key are sourced from standard Vite environment variables:
//   VITE_SUPABASE_URL
//   VITE_SUPABASE_ANON_KEY
//
// Put local development values in .env.local; never hardcode
// real credentials in this file. Only the ANON (public) key belongs here; the
// service_role key must never be used in client-side code.
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseAnonKey) {
  // Fail loudly in development instead of silently running with a broken client.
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
