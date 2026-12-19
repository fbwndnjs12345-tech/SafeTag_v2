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

/** Normalize route input before applying the single mobile navigation policy. */
export function normalizeNavPathname(input: string): string {
  const withoutQueryOrHash = (input || "/").split(/[?#]/, 1)[0] || "/"
  let path = withoutQueryOrHash.replace(/\\/g, "/").replace(/\\/+$/, "") || "/"
  path = path.replace(/^\/(?:ko|en|ko-[a-z]{2}|en-[a-z]{2})(?=\/|$)/i, "") || "/"
  return path.replace(/\\/+$/, "") || "/"
}

export function getNavPolicy(pathname: string): NavPolicy {
  const raw = pathname || "/"
  const path = normalizeNavPathname(raw)
  const queryString = raw.includes("?")
    ? raw.slice(raw.indexOf("?") + 1).split("#", 1)[0]
    : ""
  const params = new URLSearchParams(queryString)
  const isDetail = DETAIL_QUERY_KEYS.some((key) => params.has(key))
  const isKnownRoot = new Set([
    "/",
    "/home",
    "/dashboard",
    "/items",
    "/messages",
    "/settings",
  ]).has(path)
  const isForm = HIDDEN_EXACT_PATHS.has(path)
  const showNav = isKnownRoot && !isForm && !isDetail
  return { showNav, reserveSpace: showNav }
}
