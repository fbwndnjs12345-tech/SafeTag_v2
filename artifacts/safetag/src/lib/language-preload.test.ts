import { describe, expect, it } from "vitest"
import { resolveStoredLanguage, shouldHoldForLanguageDictionary } from "./language-preload"

describe("language preload", () => {
  it("prefers the current storage key and falls back to the legacy key", () => {
    expect(resolveStoredLanguage("en", "ko")).toBe("en")
    expect(resolveStoredLanguage(null, "en")).toBe("en")
    expect(resolveStoredLanguage("ko", "en")).toBe("ko")
    expect(resolveStoredLanguage(null, null)).toBe("ko")
  })

  it("holds the initial English view until its dictionary is ready", () => {
    expect(shouldHoldForLanguageDictionary("en", false)).toBe(true)
    expect(shouldHoldForLanguageDictionary("en", true)).toBe(false)
    expect(shouldHoldForLanguageDictionary("ko", false)).toBe(false)
  })
})
