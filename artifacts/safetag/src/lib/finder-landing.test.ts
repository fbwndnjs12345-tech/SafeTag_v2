import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"

const landing = readFileSync(new URL("../pages/scan.tsx", import.meta.url), "utf8")
const chat = readFileSync(new URL("../pages/scan-contact.tsx", import.meta.url), "utf8")

describe("finder route side-effect and analytics contracts", () => {
  it("does not start a conversation or create a scan on landing render", () => {
    expect(landing).not.toContain("startFinderConversation(")
    expect(landing).not.toContain("createScan(")
    expect(landing).not.toContain("insertScan(")
    expect(landing).toContain("const handleQuickReport")
    expect(landing).toContain("getOrStartFinderConversation(qrToken)")
  })
  it("keeps the requested finder analytics events wired to their route actions", () => {
    for (const event of ["finder_land", "chip_tap", "report_sent", "location_prompted", "location_granted", "location_denied"]) {
      expect(landing).toContain('trackFinderEvent("' + event + '"')
    }
    expect(chat).toContain('trackFinderEvent("reply_seen")')
    expect(chat).toContain('trackFinderEvent("exit_after_send")')
  })
})
