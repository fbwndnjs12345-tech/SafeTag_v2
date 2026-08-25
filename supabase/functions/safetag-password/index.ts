import "jsr:@supabase/functions-js/edge-runtime.d.ts"
import { createClient } from "npm:@supabase/supabase-js@2"

const MIN_PASSWORD_LENGTH = 8
const VERIFICATION_TTL_SECONDS = 30 * 60
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1_000
const RATE_LIMIT_MAX_ATTEMPTS = 8
const attempts = new Map<string, number[]>()

function json(data: unknown, status = 200, headers: HeadersInit = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...headers,
    },
  })
}

function corsHeaders(origin: string | null): HeadersInit {
  return {
    "access-control-allow-origin": origin || "*",
    "access-control-allow-headers": "authorization, x-client-info, apikey, content-type",
    "access-control-allow-methods": "POST, OPTIONS",
    "vary": "Origin",
  }
}

function getBearerToken(req: Request) {
  const header = req.headers.get("authorization")
  const match = header?.match(/^Bearer\s+(.+)$/i)
  return match?.[1] ?? null
}

function decodeJwtPayload(token: string) {
  const segment = token.split(".")[1]
  if (!segment) throw new Error("invalid_jwt")
  const normalized = segment.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(segment.length / 4) * 4, "=")
  return JSON.parse(atob(normalized)) as { session_id?: string }
}

function isPasswordValid(password: unknown): password is string {
  return typeof password === "string" && password.length >= MIN_PASSWORD_LENGTH && password.length <= 128
}

function isRateLimited(key: string) {
  const now = Date.now()
  const recent = (attempts.get(key) ?? []).filter((time) => now - time < RATE_LIMIT_WINDOW_MS)
  if (recent.length >= RATE_LIMIT_MAX_ATTEMPTS) {
    attempts.set(key, recent)
    return true
  }
  recent.push(now)
  attempts.set(key, recent)
  return false
}

function hasSocialIdentity(user: { identities?: Array<{ provider?: string | null }> | null }) {
  const providers = new Set((user.identities ?? []).map((identity) => identity.provider).filter(Boolean))
  return providers.has("google") || providers.has("kakao") || providers.has("custom:naver") || providers.has("naver")
}

function hasEmailIdentity(user: { identities?: Array<{ provider?: string | null }> | null }) {
  return (user.identities ?? []).some((identity) => identity.provider === "email")
}

function getAppMetadata(user: { app_metadata?: Record<string, unknown> | null }) {
  return { ...(user.app_metadata ?? {}) }
}

function isConfigured(user: { app_metadata?: Record<string, unknown> | null; identities?: Array<{ provider?: string | null }> | null }) {
  if (user.app_metadata?.safetag_password_configured === true) return true
  return hasEmailIdentity(user) && !hasSocialIdentity(user)
}

function verificationMetadata(sessionId: string) {
  return {
    safetag_password_verified_session_id: sessionId,
    safetag_password_verified_until: Math.floor(Date.now() / 1000) + VERIFICATION_TTL_SECONDS,
  }
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin")
  const cors = corsHeaders(origin)
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors })
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405, cors)

  const token = getBearerToken(req)
  if (!token) return json({ error: "authentication_required" }, 401, cors)

  const supabaseUrl = Deno.env.get("SUPABASE_URL")
  const publishableKeys = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS")
  const secretKeys = Deno.env.get("SUPABASE_SECRET_KEYS")
  const publishableKey = publishableKeys ? JSON.parse(publishableKeys).default : Deno.env.get("SUPABASE_ANON_KEY")
  const secretKey = secretKeys ? JSON.parse(secretKeys).default : Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")

  if (!supabaseUrl || !publishableKey || !secretKey) {
    console.error("SafeTag password function is missing Supabase server configuration")
    return json({ error: "service_unavailable" }, 503, cors)
  }

  const userClient = createClient(supabaseUrl, publishableKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const adminClient = createClient(supabaseUrl, secretKey, { auth: { persistSession: false, autoRefreshToken: false } })

  const { data: userData, error: userError } = await userClient.auth.getUser(token)
  if (userError || !userData.user) return json({ error: "invalid_authorization" }, 401, cors)

  const user = userData.user
  let currentSessionId: string | undefined
  try {
    currentSessionId = decodeJwtPayload(token).session_id
  } catch {
    return json({ error: "invalid_authorization" }, 401, cors)
  }
  if (!currentSessionId) return json({ error: "session_id_missing" }, 401, cors)

  let body: Record<string, unknown> = {}
  try {
    body = await req.json() as Record<string, unknown>
  } catch {
    return json({ error: "invalid_json" }, 400, cors)
  }

  const action = typeof body.action === "string" ? body.action : "status"
  const metadata = getAppMetadata(user)
  const configured = isConfigured(user)

  if (action === "status") {
    const verifiedUntil = Number(metadata.safetag_password_verified_until ?? 0)
    const verifiedSessionId = metadata.safetag_password_verified_session_id
    const verified = verifiedSessionId === currentSessionId && Number.isFinite(verifiedUntil) && verifiedUntil > Math.floor(Date.now() / 1000)
    return json({ configured, verified }, 200, cors)
  }

  if (action === "reset") {
    if (!configured || !user.email) return json({ error: "password_not_configured" }, 400, cors)

    const password = body.password
    if (!isPasswordValid(password)) return json({ error: "password_too_short" }, 400, cors)

    const nextMetadata = {
      ...metadata,
      safetag_password_configured: hasSocialIdentity(user) ? true : metadata.safetag_password_configured,
      safetag_password_verified_session_id: null,
      safetag_password_verified_until: null,
    }

    const { error: resetError } = await adminClient.auth.admin.updateUserById(user.id, {
      password,
      app_metadata: nextMetadata,
    })

    if (resetError) {
      console.error("SafeTag password reset failed", resetError)
      return json({ error: "password_reset_failed" }, 400, cors)
    }

    return json({ configured: true, verified: false }, 200, cors)
  }

  if (!hasSocialIdentity(user)) return json({ error: "social_auth_required" }, 403, cors)

  if (action === "set") {
    const password = body.password
    if (!isPasswordValid(password)) return json({ error: "password_too_short" }, 400, cors)

    const { error: passwordError } = await adminClient.auth.admin.updateUserById(user.id, { password })
    if (passwordError) {
      console.error("SafeTag password setup failed", passwordError)
      return json({ error: "password_setup_failed" }, 400, cors)
    }

    const nextMetadata = { ...metadata, safetag_password_configured: true, ...verificationMetadata(currentSessionId) }
    const { error: metadataError } = await adminClient.auth.admin.updateUserById(user.id, { app_metadata: nextMetadata })
    if (metadataError) {
      console.error("SafeTag password metadata update failed", metadataError)
      return json({ error: "password_setup_failed" }, 500, cors)
    }
    return json({ configured: true, verified: true }, 200, cors)
  }

  if (action === "verify") {
    if (!configured || !user.email) return json({ error: "password_not_configured" }, 400, cors)
    const password = body.password
    if (!isPasswordValid(password)) return json({ error: "invalid_password" }, 400, cors)

    const key = `${user.id}:${req.headers.get("cf-connecting-ip") ?? "unknown"}`
    if (isRateLimited(key)) return json({ error: "rate_limited", message: "잠시 후 다시 시도해주세요." }, 429, { ...cors, "retry-after": "900" })

    const verifier = createClient(supabaseUrl, publishableKey, { auth: { persistSession: false, autoRefreshToken: false } })
    const { error: verifyError } = await verifier.auth.signInWithPassword({ email: user.email, password })
    if (verifyError) return json({ error: "invalid_password" }, 401, cors)

    const nextMetadata = { ...metadata, safetag_password_configured: true, ...verificationMetadata(currentSessionId) }
    const { error: metadataError } = await adminClient.auth.admin.updateUserById(user.id, { app_metadata: nextMetadata })
    if (metadataError) {
      console.error("SafeTag password verification metadata update failed", metadataError)
      return json({ error: "verification_failed" }, 500, cors)
    }
    return json({ configured: true, verified: true }, 200, cors)
  }

  return json({ error: "unknown_action" }, 400, cors)
})
