const HIDDEN_EXACT_PATHS = new Set([
  "/register",
  "/items/claim",
  "/settings/profile",
])

const DETAIL_QUERY_KEYS = [
  "item",
  "edit",
  "view",
  "conversation",
  "conversationId",
  "conversation_id",
  "scan",
  "scanId",
]

export interface NavPolicy {
  showNav: boolean
  reserveSpace: boolean
}

/** Normalize query, hash, trailing slash and supported language prefixes. */
export function normalizeNavPathname(input: string): string {
  const raw = input || "/"
  const pathOnly = raw.split(/[?#]/, 1)[0] || "/"
  const normalized = pathOnly.replace(/\/+$/, "") || "/"
  const withoutLocale =
    normalized.replace(/^\/(?:ko|en|ko-[a-z]{2}|en-[a-z]{2})(?=\/|$)/i, "") || "/"
  return withoutLocale.replace(/\/+$/, "") || "/"
}

export function getNavPolicy(pathname: string): NavPolicy {
  const raw = pathname || "/"
  const path = normalizeNavPathname(raw)
  const queryString = raw.includes("?")
    ? raw.slice(raw.indexOf("?") + 1).split("#", 1)[0]
    : ""
  const params = new URLSearchParams(queryString)
  const isDetail = DETAIL_QUERY_KEYS.some((key) => params.has(key))
  const knownRootPaths = new Set([
    "/",
    "/home",
    "/dashboard",
    "/items",
    "/messages",
    "/settings",
  ])
  const showNav = knownRootPaths.has(path) &&
    !HIDDEN_EXACT_PATHS.has(path) &&
    !isDetail
  return { showNav, reserveSpace: showNav }
}
