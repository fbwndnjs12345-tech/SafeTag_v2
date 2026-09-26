import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const NAVER_USERINFO_URL = "https://openapi.naver.com/v1/nid/me";
const MAX_RESPONSE_BYTES = 64 * 1024;
const REQUEST_TIMEOUT_MS = 5_000;
const MAX_BEARER_LENGTH = 4096;

const jsonHeaders = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer",
};

function jsonResponse(body: Record<string, unknown>, status: number) {
  return new Response(JSON.stringify(body), {
    status,
    headers: jsonHeaders,
  });
}

async function readLimitedBody(response: Response): Promise<string | null> {
  const contentLength = response.headers.get("content-length");
  if (contentLength) {
    const length = Number(contentLength);
    if (!Number.isFinite(length) || length < 0 || length > MAX_RESPONSE_BYTES) {
      return null;
    }
  }

  if (!response.body) {
    const text = await response.text();
    return new TextEncoder().encode(text).byteLength <= MAX_RESPONSE_BYTES
      ? text
      : null;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let total = 0;
  let result = "";

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      total += value.byteLength;
      if (total > MAX_RESPONSE_BYTES) {
        await reader.cancel();
        return null;
      }

      result += decoder.decode(value, { stream: true });
    }

    result += decoder.decode();
    return result;
  } finally {
    reader.releaseLock();
  }
}

Deno.serve(async (req: Request) => {
  if (req.method !== "GET" && req.method !== "POST") {
    return jsonResponse({ error: "method_not_allowed" }, 405);
  }

  const authorization = req.headers.get("authorization");
  const bearerMatch = authorization?.match(/^Bearer\s+(\S+)$/i);
  if (!bearerMatch || bearerMatch[1].length > MAX_BEARER_LENGTH) {
    return jsonResponse({ error: "missing_authorization" }, 401);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(NAVER_USERINFO_URL, {
      method: "GET",
      headers: {
        authorization: `Bearer ${bearerMatch[1]}`,
        accept: "application/json",
      },
      signal: controller.signal,
    });
  } catch (error) {
    const isTimeout = error instanceof DOMException && error.name === "AbortError";
    return jsonResponse(
      { error: isTimeout ? "naver_userinfo_timeout" : "naver_userinfo_unavailable" },
      504,
    );
  } finally {
    clearTimeout(timeout);
  }

  const bodyText = await readLimitedBody(response);
  if (bodyText === null) {
    return jsonResponse({ error: "naver_response_too_large" }, 502);
  }

  let body: unknown;
  try {
    body = JSON.parse(bodyText);
  } catch {
    return jsonResponse({ error: "invalid_naver_response" }, 502);
  }

  if (!response.ok) {
    return jsonResponse({ error: "naver_userinfo_failed" }, response.status);
  }

  if (!body || typeof body !== "object") {
    return jsonResponse({ error: "invalid_naver_response" }, 502);
  }

  const naver = body as { response?: Record<string, unknown> };
  const profile =
    naver.response && typeof naver.response === "object" ? naver.response : {};

  const id = typeof profile.id === "string" ? profile.id.slice(0, 512) : null;
  const email = typeof profile.email === "string" ? profile.email.slice(0, 254) : null;

  if (!id) {
    return jsonResponse({ error: "naver_user_id_missing" }, 502);
  }

  const name = typeof profile.name === "string" ? profile.name.slice(0, 200) : null;
  const nickname =
    typeof profile.nickname === "string" ? profile.nickname.slice(0, 200) : null;
  const picture =
    typeof profile.profile_image === "string"
      ? profile.profile_image.slice(0, 2048)
      : null;

  return jsonResponse(
    {
      sub: id,
      id,
      email,
      name,
      nickname,
      picture,
      profile_image: picture,
    },
    200,
  );
});
