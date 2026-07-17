import { createClient } from "@supabase/supabase-js"

// --- Supabase client (browser-safe) ---
// URL and anon key are sourced from Replit Secrets:
//   SUPABASE_URL          -> exposed as import.meta.env.VITE_SUPABASE_URL
//   SUPABASE_ANON_KEY      -> exposed as import.meta.env.VITE_SUPABASE_ANON_KEY
// (see vite.config.ts `define` block for how these are wired through)
//
// Developers: add/update these values in the Replit Secrets pane — never hardcode
// real credentials in this file. Only the ANON (public) key belongs here; the
// service_role key must never be used in client-side code.
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseAnonKey) {
  // Fail loudly in development instead of silently running with a broken client.
  console.error(
    "Missing Supabase configuration. Set SUPABASE_URL and SUPABASE_ANON_KEY in Replit Secrets."
  )
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
})
