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

const attempts = new Map<string, { count: number; resetAt: number }>()
const MAX_KEYS = 10_000
const WINDOW_MS = 60 * 60 * 1000
const MAX_ATTEMPTS = 5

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
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
  return forwarded || req.headers.get("cf-connecting-ip") || "unknown"
}

function rateLimit(key: string) {
  const now = Date.now()
  const current = attempts.get(key)
  if (!current || current.resetAt <= now) {
    if (attempts.size >= MAX_KEYS) attempts.clear()
    attempts.set(key, { count: 1, resetAt: now + WINDOW_MS })
    return true
  }
  if (current.count >= MAX_ATTEMPTS) return false
  current.count += 1
  return true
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

  if (!rateLimit(getClientKey(req))) {
    return json({ error: "rate_limited" }, 429, origin)
  }

  const contentLength = Number(req.headers.get("content-length") ?? "0")
  if (contentLength > 8_192) return json({ error: "payload_too_large" }, 413, origin)

  let body: unknown
  try {
    body = await req.json()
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
    console.error("password reset lookup failed", lookupError)
    return json({ error: "service_unavailable" }, 503, origin)
  }

  const registeredEmail =
    Array.isArray(matches) && matches[0]?.email
      ? String(matches[0].email).trim().toLowerCase()
      : ""

  if (!registeredEmail) {
    return json(
      {
        error: "email_not_registered",
        message: "가입된 이메일이 아닙니다. SafeTag에 가입한 이메일을 입력해주세요.",
      },
      404,
      origin,
    )
  }

  const { error: resetError } = await publicClient.auth.resetPasswordForEmail(
    registeredEmail,
    { redirectTo: "https://safetag.kr/update-password" },
  )

  if (resetError) {
    console.error("password reset request failed", resetError)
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
