import { describe, expect, it } from "vitest"
import { createInFlightGate, extractFinderQrTokenFromLink, FINDER_SESSION_TTL_MS, getAvailableFinderQuickMessages, getChatViewState, getFinderLocationFallbackState, selectFinderSession } from "./finder-session"

const first = "123e4567-e89b-12d3-a456-426614174000"
const second = "223e4567-e89b-12d3-a456-426614174001"

describe("finder session utilities", () => {
  it("prefers sessionStorage over localStorage", () => {
    const result = selectFinderSession(JSON.stringify({ token: first, expiresAt: 5000 }), JSON.stringify({ token: second, expiresAt: 5000 }), 1000)
    expect(result).toMatchObject({ token: first, source: "session" })
  })
  it("falls back to localStorage when sessionStorage is empty or expired", () => {
    const result = selectFinderSession(JSON.stringify({ token: first, expiresAt: 900 }), JSON.stringify({ token: second, expiresAt: 5000 }), 1000)
    expect(result).toMatchObject({ token: second, source: "local" })
  })
  it("starts a new session after the 24-hour expiry", () => {
    const result = selectFinderSession(JSON.stringify({ token: first, expiresAt: 1000 + FINDER_SESSION_TTL_MS }), null, 1000 + FINDER_SESSION_TTL_MS)
    expect(result).toMatchObject({ token: null, source: "none" })
  })
  it("extracts a UUID only from a complete QR link", () => {
    expect(extractFinderQrTokenFromLink("https://safetag.example/scan/" + first)).toBe(first)
    expect(extractFinderQrTokenFromLink("https://safetag.example/?qr=" + first)).toBe(first)
    expect(extractFinderQrTokenFromLink(first)).toBeNull()
    expect(extractFinderQrTokenFromLink("https://safetag.example/scan/not-a-token")).toBeNull()
  })
  it("hides quick replies that have already been sent", () => {
    expect(getAvailableFinderQuickMessages(["a", "b", "c"], new Set(["b"]))).toEqual(["a", "c"])
  })
  it("maps geolocation denial, timeout and unsupported states separately", () => {
    expect(getFinderLocationFallbackState(1)).toBe("denied")
    expect(getFinderLocationFallbackState(3)).toBe("timeout")
    expect(getFinderLocationFallbackState(2)).toBe("unsupported")
    expect(getFinderLocationFallbackState(undefined)).toBe("error")
  })
  it("blocks repeated chip taps while a report is in flight", () => {
    const gate = createInFlightGate()
    expect(gate.enter()).toBe(true)
    expect(gate.enter()).toBe(false)
    gate.leave()
    expect(gate.enter()).toBe(true)
  })
})


describe("finder chat view state", () => {
  it("restores an existing conversation before asking for explicit start", () => expect(getChatViewState({ hasToken: true, requiresExplicitStart: true })).toBe("chat"))
  it("shows explicit start when no saved token exists", () => expect(getChatViewState({ requiresExplicitStart: true })).toBe("start-required"))
  it("keeps normal chat when a token exists alongside a stale start error", () => expect(getChatViewState({ hasToken: true, startError: true })).toBe("chat"))
  it("shows progress while the user starts a conversation", () => expect(getChatViewState({ isStarting: true })).toBe("start-loading"))
  it("keeps retry visible after a start error", () => expect(getChatViewState({ requiresExplicitStart: true, startError: true })).toBe("start-error"))
  it("prioritizes storage restrictions and read-only states over start", () => {
    expect(getChatViewState({ storageBlocked: true, requiresExplicitStart: true })).toBe("storage-blocked")
    expect(getChatViewState({ returned: true, requiresExplicitStart: true })).toBe("returned")
    expect(getChatViewState({ ended: true, requiresExplicitStart: true })).toBe("ended")
    expect(getChatViewState({ ownerPreview: true, requiresExplicitStart: true })).toBe("owner-preview")
  })
})
