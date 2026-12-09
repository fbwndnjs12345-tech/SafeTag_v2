import "jsr:@supabase/functions-js/edge-runtime.d.ts"
import { createClient } from "jsr:@supabase/supabase-js@2"

const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? ""
const publishableKey =
  Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ??
  Deno.env.get("SUPABASE_ANON_KEY") ??
  ""
const secretKeys = Deno.env.get("SUPABASE_SECRET_KEYS")
let secretKey = ""
try {
  secretKey = secretKeys ? JSON.parse(secretKeys).default ?? "" : ""
} catch {
  secretKey = ""
}
secretKey ||= Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""

const allowedOrigins = new Set([
  "https://safetag.kr",
  "https://www.safetag.kr",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
])

const RATE_LIMIT_WINDOW_SECONDS = 60 * 60
const RATE_LIMIT_MAX_ATTEMPTS = 5
const EMAIL_RATE_LIMIT_MAX_ATTEMPTS = 3

function json(body: unknown, status = 200, origin?: string) {
  const headers = new Headers({
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
    "referrer-policy": "no-referrer",
  })
  if (origin && allowedOrigins.has(origin)) {
    headers.set("access-control-allow-origin", origin)
    headers.set("vary", "Origin")
  }
  return new Response(JSON.stringify(body), { status, headers })
}

function maskEmail(email: string) {
  const [local, domain] = email.split("@")
  if (!local || !domain) return email
  const maskedLocal =
    local.length <= 2
      ? `${local[0] ?? ""}***`
      : `${local.slice(0, 2)}***${local.slice(-1)}`
  return `${maskedLocal}@${domain}`
}

function getClientKey(req: Request) {
  return (
    req.headers.get("cf-connecting-ip")?.trim() ||
    req.headers.get("x-real-ip")?.trim() ||
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown"
  )
}

async function hashEmail(email: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(email))
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("")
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

  const rateLimitClient = createClient(supabaseUrl, secretKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data: allowed, error: rateLimitError } = await rateLimitClient.rpc("consume_edge_rate_limit", { p_rate_key: `password-reset:${getClientKey(req)}`, p_limit: RATE_LIMIT_MAX_ATTEMPTS, p_window_seconds: RATE_LIMIT_WINDOW_SECONDS })
  if (rateLimitError || allowed !== true) return json({ error: "rate_limited" }, 429, origin)

  const contentLength = Number(req.headers.get("content-length") ?? "0")
  if (Number.isFinite(contentLength) && contentLength > 8_192) return json({ error: "payload_too_large" }, 413, origin)

  let body: unknown
  try {
    const raw = await req.text()
    if (new TextEncoder().encode(raw).byteLength > 8_192) return json({ error: "payload_too_large" }, 413, origin)
    body = JSON.parse(raw)
  } catch {
    return json({ error: "invalid_json" }, 400, origin)
  }

  const email =
    body &&
    typeof body === "object" &&
    "email" in body &&
    typeof body.email === "string"
      ? body.email.trim().toLowerCase()
      : ""

  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return json({ error: "invalid_email" }, 400, origin)
  }

  const emailRateKey = await hashEmail(email)
  const { data: emailAllowed, error: emailRateError } = await rateLimitClient.rpc("consume_edge_rate_limit", {
    p_rate_key: `password-reset-email:${emailRateKey}`,
    p_limit: EMAIL_RATE_LIMIT_MAX_ATTEMPTS,
    p_window_seconds: RATE_LIMIT_WINDOW_SECONDS,
  })
  if (emailRateError || emailAllowed !== true) return json({ error: "rate_limited" }, 429, origin)

  if (!supabaseUrl || !publishableKey || !secretKey) {
    return json({ error: "service_unavailable" }, 503, origin)
  }

  const adminClient = createClient(supabaseUrl, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const publicClient = createClient(supabaseUrl, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const { data: matches, error: lookupError } = await adminClient.rpc(
    "lookup_auth_user_email",
    { p_email: email },
  )

  if (lookupError) {
    console.error("password reset lookup failed", lookupError.code ?? "LOOKUP_ERROR")
    return json({ error: "service_unavailable" }, 503, origin)
  }

  const registeredEmail =
    Array.isArray(matches) && matches[0]?.email
      ? String(matches[0].email).trim().toLowerCase()
      : ""

  // Do not reveal whether an email is registered. This endpoint is intentionally
  // enumeration-resistant: unknown addresses receive the same successful response.
  if (!registeredEmail) {
    return json({ ok: true, maskedEmail: maskEmail(email) }, 200, origin)
  }

  const { error: resetError } = await publicClient.auth.resetPasswordForEmail(
    registeredEmail,
    { redirectTo: "https://safetag.kr/update-password" },
  )

  if (resetError) {
    console.error("password reset request failed", resetError.code ?? "RESET_ERROR")
    return json({ error: "reset_failed" }, 400, origin)
  }

  return json(
    {
      ok: true,
      maskedEmail: maskEmail(registeredEmail),
    },
    200,
    origin,
  )
})
