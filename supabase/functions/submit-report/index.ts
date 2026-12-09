import "jsr:@supabase/functions-js/edge-runtime.d.ts"

const REPORT_TYPES = [
  "QR 코드/물품 신고",
  "부적절한 콘텐츠",
  "개인정보 노출",
  "사기/악용 의심",
  "기타",
] as const

const MAX_BODY_BYTES = 16_384
const MIN_MESSAGE_LENGTH = 10
const MAX_MESSAGE_LENGTH = 2_000
const MAX_EMAIL_LENGTH = 254
const MAX_URL_LENGTH = 2_048
const RATE_LIMIT_COUNT = 5
const RATE_LIMIT_WINDOW_SECONDS = 60 * 60
const ALLOWED_ORIGINS = new Set([
  "https://safetag.kr",
  "https://www.safetag.kr",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
])


function json(data: unknown, status = 200, headers: HeadersInit = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      "referrer-policy": "no-referrer",
      ...headers,
    },
  })
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;")
}

function isValidEmail(value: string) {
  if (!value || value.length > MAX_EMAIL_LENGTH) return false
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

function getClientIp(req: Request) {
  return (
    req.headers.get("cf-connecting-ip")?.trim() ||
    req.headers.get("x-real-ip")?.trim() ||
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown"
  )
}


function createReportId() {
  const date = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date()).replaceAll("-", "")
  const random = crypto.randomUUID().replaceAll("-", "").slice(0, 6).toUpperCase()
  return `ST-${date}-${random}`
}

function formatKoreaTime() {
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    dateStyle: "medium",
    timeStyle: "medium",
  }).format(new Date())
}

function corsHeaders(origin: string | null): HeadersInit {
  const headers: HeadersInit = {
    "access-control-allow-headers": "authorization, x-client-info, apikey, content-type",
    "access-control-allow-methods": "POST, OPTIONS",
    "vary": "Origin",
  }
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    headers["access-control-allow-origin"] = origin
  }
  return headers
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin")
  const cors = corsHeaders(origin)

  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors })
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405, cors)

  if (origin && !ALLOWED_ORIGINS.has(origin)) {
    return json({ error: "origin_not_allowed" }, 403, cors)
  }

  const contentLength = Number(req.headers.get("content-length") ?? "0")
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    return json({ error: "request_too_large" }, 413, cors)
  }

  let body: Record<string, unknown>
  try {
    const raw = await req.text()
    if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) {
      return json({ error: "request_too_large" }, 413, cors)
    }
    body = JSON.parse(raw) as Record<string, unknown>
  } catch {
    return json({ error: "invalid_json" }, 400, cors)
  }

  const type = typeof body.type === "string" ? body.type.trim() : ""
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : ""
  const message = typeof body.message === "string" ? body.message.trim() : ""
  const pageUrl = typeof body.pageUrl === "string" ? body.pageUrl.trim() : ""

  if (!REPORT_TYPES.includes(type as (typeof REPORT_TYPES)[number])) return json({ error: "invalid_report_type" }, 400, cors)
  if (!isValidEmail(email)) return json({ error: "invalid_email" }, 400, cors)
  if (message.length < MIN_MESSAGE_LENGTH || message.length > MAX_MESSAGE_LENGTH) return json({ error: "invalid_message" }, 400, cors)

  if (pageUrl) {
    if (pageUrl.length > MAX_URL_LENGTH) return json({ error: "invalid_url" }, 400, cors)
    try {
      const url = new URL(pageUrl)
      if (!["http:", "https:"].includes(url.protocol)) return json({ error: "invalid_url" }, 400, cors)
    } catch {
      return json({ error: "invalid_url" }, 400, cors)
    }
  }

  const authorization = req.headers.get("authorization")
  if (authorization) {
    const match = authorization.match(/^Bearer\s+(.+)$/i)
    if (!match) return json({ error: "invalid_authorization" }, 401, cors)

    const token = match[1]
    try {
      const supabaseUrl = Deno.env.get("SUPABASE_URL")
      const publishableKeysRaw = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS")
      const anonKey = Deno.env.get("SUPABASE_ANON_KEY")
      const publishableKeys = publishableKeysRaw ? JSON.parse(publishableKeysRaw) as Record<string, string> : {}
      const projectApiKeys = new Set<string>([
        ...(anonKey ? [anonKey] : []),
        ...Object.values(publishableKeys),
      ])

      if (!projectApiKeys.has(token) && supabaseUrl && projectApiKeys.size > 0) {
        const { createClient } = await import("npm:@supabase/supabase-js@2")
        const supabase = createClient(supabaseUrl, projectApiKeys.values().next().value as string, {
          auth: { persistSession: false, autoRefreshToken: false },
        })
        const { data, error } = await supabase.auth.getUser(token)
        if (error || !data.user) return json({ error: "invalid_authorization" }, 401, cors)
        if (data.user.email && data.user.email.toLowerCase() !== email) return json({ error: "email_mismatch" }, 400, cors)
      }
    } catch (error) {
      console.error("report auth validation failed", error)
      return json({ error: "authorization_validation_failed" }, 401, cors)
    }
  }

  const ip = getClientIp(req)
  const secretKeysForRateLimit = Deno.env.get("SUPABASE_SECRET_KEYS")
  let rateLimitClient: any = null
  try {
    const parsed = secretKeysForRateLimit ? JSON.parse(secretKeysForRateLimit) as Record<string, string> : {}
    const key = parsed.default || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")
    const url = Deno.env.get("SUPABASE_URL")
    if (key && url) {
      const { createClient } = await import("npm:@supabase/supabase-js@2")
      rateLimitClient = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
    }
  } catch (error) { console.error("report rate-limit client init failed", error) }
  if (!rateLimitClient) return json({ error: "service_unavailable" }, 503, cors)
  const { data: allowed, error: rateLimitError } = await rateLimitClient.rpc("consume_edge_rate_limit", { p_rate_key: `submit-report:${ip}`, p_limit: RATE_LIMIT_COUNT, p_window_seconds: RATE_LIMIT_WINDOW_SECONDS })
  if (rateLimitError || allowed !== true) {
    return json({ error: "rate_limited", message: "잠시 후 다시 시도해주세요." }, 429, {
      ...cors,
      "retry-after": "3600",
    })
  }

  const resendApiKey = Deno.env.get("RESEND_API_KEY")
  const from = Deno.env.get("RESEND_FROM_EMAIL")
  const to = Deno.env.get("RESEND_REPORT_TO") ?? "report@safetag.kr"
  if (!resendApiKey || !from) {
    console.error("report email configuration is missing")
    return json({ error: "service_unavailable" }, 503, cors)
  }

  const reportId = createReportId()
  const receivedAt = formatKoreaTime()

  const secretKeysRaw = Deno.env.get("SUPABASE_SECRET_KEYS")
  let supabaseAdmin: any = null
  try {
    const secretKeys = secretKeysRaw ? JSON.parse(secretKeysRaw) as Record<string, string> : {}
    const secretKey = secretKeys.default || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")
    const supabaseUrl = Deno.env.get("SUPABASE_URL")
    if (secretKey && supabaseUrl) {
      const { createClient } = await import("npm:@supabase/supabase-js@2")
      supabaseAdmin = createClient(supabaseUrl, secretKey, { auth: { persistSession: false, autoRefreshToken: false } })
    }
  } catch (error) {
    console.error("report admin client init failed", error)
  }
  if (supabaseAdmin) {
    const { error: reportInsertError } = await supabaseAdmin.from("admin_reports").insert({ id: reportId, report_type: type, email, message, page_url: pageUrl || null })
    if (reportInsertError) {
      console.error("report persistence failed", reportInsertError)
      return json({ error: "service_unavailable" }, 503, cors)
    }
  } else {
    console.error("report persistence client is unavailable")
    return json({ error: "service_unavailable" }, 503, cors)
  }
  const safeType = escapeHtml(type)
  const safeEmail = escapeHtml(email)
  const safeMessage = escapeHtml(message).replaceAll("\n", "<br />")
  const safeUrl = pageUrl ? escapeHtml(pageUrl) : "(없음)"

  const subject = `[SafeTag 신고] ${type}`
  const html = `<!doctype html><html lang="ko"><body style="font-family:Arial,sans-serif;line-height:1.7;color:#111827"><h2>SafeTag 신고 접수</h2><p><strong>신고 ID</strong><br>${escapeHtml(reportId)}</p><p><strong>신고 유형</strong><br>${safeType}</p><p><strong>신고자 이메일</strong><br>${safeEmail}</p><p><strong>신고 대상 URL</strong><br>${safeUrl}</p><p><strong>신고 내용</strong><br>${safeMessage}</p><p><strong>접수 시간</strong><br>${escapeHtml(receivedAt)}</p></body></html>`
  const text = [
    "SafeTag 신고 접수", "",
    `신고 ID: ${reportId}`,
    `신고 유형: ${type}`,
    `신고자 이메일: ${email}`,
    `신고 대상 URL: ${pageUrl || "(없음)"}`,
    "", "신고 내용", message, "", `접수 시간: ${receivedAt}`,
  ].join("\n")

  try {
    const resendResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${resendApiKey}`, "content-type": "application/json" },
      body: JSON.stringify({
        from,
        to: [to],
        reply_to: [email],
        subject,
        html,
        text,
        headers: { "X-SafeTag-Report-ID": reportId },
      }),
    })

    if (!resendResponse.ok) {
      const errorText = await resendResponse.text()
      console.error("Resend report send failed", resendResponse.status, errorText.slice(0, 500))
      return json({ error: "email_send_failed" }, 502, cors)
    }
  } catch (error) {
    console.error("Resend request failed", error)
    return json({ error: "email_send_failed" }, 502, cors)
  }

  return json({ ok: true, reportId }, 200, cors)
})
