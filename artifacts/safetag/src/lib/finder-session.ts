export const FINDER_SESSION_TTL_MS = 24 * 60 * 60 * 1000
export const FINDER_SHORT_CODE_ENABLED = false

export type FinderSessionRecord = { token: string; expiresAt: number }
export type FinderSessionSource = "session" | "local" | "none"

export function isFinderUuid(value: string | null | undefined): value is string {
  return !!value && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)
}

export function parseFinderSessionRecord(raw: string | null, now = Date.now()): FinderSessionRecord | null {
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as Partial<FinderSessionRecord>
    if (isFinderUuid(parsed.token) && typeof parsed.expiresAt === "number" && parsed.expiresAt > now) {
      return { token: parsed.token, expiresAt: parsed.expiresAt }
    }
  } catch {
    if (isFinderUuid(raw)) return { token: raw, expiresAt: now + FINDER_SESSION_TTL_MS }
  }
  return null
}

export function selectFinderSession(sessionRaw: string | null, localRaw: string | null, now = Date.now()): {
  token: string | null; source: FinderSessionSource; record: FinderSessionRecord | null
} {
  const session = parseFinderSessionRecord(sessionRaw, now)
  if (session) return { token: session.token, source: "session", record: session }
  const local = parseFinderSessionRecord(localRaw, now)
  if (local) return { token: local.token, source: "local", record: local }
  return { token: null, source: "none", record: null }
}

export function extractFinderQrTokenFromLink(value: string): string | null {
  try {
    const url = new URL(value.trim())
    if (url.protocol !== "https:" && url.protocol !== "http:") return null
    const pathToken = url.pathname.match(/\/scan\/([0-9a-f-]{36})(?:\/|$)/i)?.[1]
    const token = pathToken ?? url.searchParams.get("qr")
    return isFinderUuid(token) ? token : null
  } catch {
    return null
  }
}

export function createInFlightGate() {
  let active = false
  return {
    enter() { if (active) return false; active = true; return true },
    leave() { active = false },
    get active() { return active },
  }
}

export function getAvailableFinderQuickMessages(quickMessages: string[], sentMessages: Set<string>): string[] {
  return quickMessages.filter(message => !sentMessages.has(message))
}

export function getFinderLocationFallbackState(code: number | undefined): "denied" | "timeout" | "unsupported" | "error" {
  if (code === 1) return "denied"
  if (code === 3) return "timeout"
  if (code === 2) return "unsupported"
  return "error"
}


export type FinderChatViewState = "returned" | "ended" | "owner-preview" | "storage-blocked" | "start-loading" | "start-error" | "start-required" | "chat"

export function getChatViewState(input: {
  returned?: boolean; ended?: boolean; ownerPreview?: boolean; storageBlocked?: boolean;
  hasToken?: boolean; requiresExplicitStart?: boolean; isStarting?: boolean; startError?: boolean
}): FinderChatViewState {
  if (input.returned) return "returned"
  if (input.ended) return "ended"
  if (input.ownerPreview) return "owner-preview"
  if (input.storageBlocked) return "storage-blocked"
  if (input.isStarting && !input.hasToken) return "start-loading"
  if (input.startError && !input.hasToken) return "start-error"
  if (input.requiresExplicitStart && !input.hasToken) return "start-required"
  return "chat"
}
