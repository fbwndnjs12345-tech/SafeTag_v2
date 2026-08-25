import { supabase } from "@/lib/supabase"

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase()
}

export function isValidEmail(email: string) {
  return EMAIL_PATTERN.test(normalizeEmail(email))
}

export async function isDisposableEmail(email: string) {
  const normalizedEmail = normalizeEmail(email)
  if (!isValidEmail(normalizedEmail)) return false

  const { data, error } = await supabase.rpc("is_disposable_email_domain", {
    input_email: normalizedEmail,
  })

  if (error) {
    console.error("Failed to validate disposable email domain", error)
    return false
  }

  return data === true
}
