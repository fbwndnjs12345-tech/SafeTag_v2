import "jsr:@supabase/functions-js/edge-runtime.d.ts"
import { createClient } from "jsr:@supabase/supabase-js@2"

const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? ""
const publishableKey = Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY") ?? ""
const secretKeys = Deno.env.get("SUPABASE_SECRET_KEYS")
let secretKey = ""
try { secretKey = secretKeys ? JSON.parse(secretKeys).default ?? "" : "" } catch { secretKey = "" }
secretKey ||= Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""

const allowedOrigins = new Set(["https://safetag.kr", "https://www.safetag.kr", "http://localhost:5173", "http://127.0.0.1:5173"])
const RATE_LIMIT_WINDOW_SECONDS = 60 * 60
const RATE_LIMIT_MAX_ATTEMPTS = 5
const MAX_BODY_BYTES = 8_192

function json(body: unknown, status = 200, origin?: string) {
  const headers = new Headers({ "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", "referrer-policy": "no-referrer" })
  if (origin && allowedOrigins.has(origin)) { headers.set("access-control-allow-origin", origin); headers.set("vary", "Origin") }
  return new Response(JSON.stringify(body), { status, headers })
}
function getClientKey(req: Request) {
  // Supabase's Cloudflare edge populates this header. Do not trust caller-controlled
  // X-Forwarded-For: attackers can rotate that value to bypass per-IP limits.
  const trusted = req.headers.get("cf-connecting-ip")?.trim()
  return trusted && trusted.length <= 64 ? trusted : null
}
async function readBoundedBody(req: Request): Promise<string | null> {
  const declared = req.headers.get("content-length")
  if (declared !== null && (!/^\d+$/.test(declared) || Number(declared) > MAX_BODY_BYTES)) return null
  const reader = req.body?.getReader()
  if (!reader) return ""
  const chunks: Uint8Array[] = []
  let total = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      total += value.byteLength
      if (total > MAX_BODY_BYTES) { await reader.cancel(); return null }
      chunks.push(value)
    }
  } finally { reader.releaseLock() }
  const bytes = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength }
  try { return new TextDecoder("utf-8", { fatal: true }).decode(bytes) } catch { return null }
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin") ?? undefined
  if (req.method === "OPTIONS") {
    if (origin && !allowedOrigins.has(origin)) return json({ error: "forbidden" }, 403)
    const response = json({}, 204, origin)
    response.headers.set("access-control-allow-methods", "POST, OPTIONS")
    response.headers.set("access-control-allow-headers", "content-type, apikey, authorization")
    return response
  }
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405, origin)
  if (!origin || !allowedOrigins.has(origin)) return json({ error: "forbidden" }, 403)
  if (!supabaseUrl || !publishableKey || !secretKey) return json({ error: "service_unavailable" }, 503, origin)

  const clientIp = getClientKey(req)
  if (!clientIp) return json({ error: "service_unavailable" }, 503, origin)
  const rateLimitClient = createClient(supabaseUrl, secretKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data: allowed, error: rateLimitError } = await rateLimitClient.rpc("consume_edge_rate_limit", {
    p_rate_key: `password-reset:ip:${clientIp}`, p_limit: RATE_LIMIT_MAX_ATTEMPTS, p_window_seconds: RATE_LIMIT_WINDOW_SECONDS,
  })
  if (rateLimitError || allowed !== true) return json({ error: "rate_limited" }, 429, origin)

  const raw = await readBoundedBody(req)
  if (raw === null) return json({ error: "payload_too_large" }, 413, origin)
  let body: unknown
  try { body = JSON.parse(raw) } catch { return json({ error: "invalid_json" }, 400, origin) }
  const email = body && typeof body === "object" && "email" in body && typeof body.email === "string" ? body.email.trim().toLowerCase() : ""
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "invalid_email" }, 400, origin)

  const emailDigest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(email))
  const emailKey = Array.from(new Uint8Array(emailDigest), byte => byte.toString(16).padStart(2, "0")).join("")
  const { data: emailAllowed, error: emailLimitError } = await rateLimitClient.rpc("consume_edge_rate_limit", {
    p_rate_key: `password-reset:email:${emailKey}`, p_limit: 3, p_window_seconds: RATE_LIMIT_WINDOW_SECONDS,
  })
  if (emailLimitError || emailAllowed !== true) return json({ error: "rate_limited" }, 429, origin)

  const publicClient = createClient(supabaseUrl, publishableKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const { error } = await publicClient.auth.resetPasswordForEmail(email, { redirectTo: "https://safetag.kr/update-password" })
  if (error) console.error("password reset request failed", error)
  // Keep identical responses for registered and unknown addresses.
  return json({ ok: true, message: "해당 이메일로 계정이 존재한다면 비밀번호 재설정 안내를 보내드립니다." }, 200, origin)
})
