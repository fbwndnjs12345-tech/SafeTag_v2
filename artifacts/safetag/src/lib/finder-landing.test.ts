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
  it("keeps chat recovery, keyboard and accessibility contracts in the chat route", () => {
    expect(chat).toContain('role="log" aria-live="polite"')
    expect(chat).toContain("getAvailableFinderQuickMessages")
    expect(chat).toContain("visualViewport")
    expect(chat).toContain("FINDER_ALIMTALK_ENABLED = false")
    expect(chat).toContain("hasFinderMessage && <section")
    expect(chat).toContain('trackFinderEvent("reply_seen")')
  })
  it("requires an explicit CTA for a new direct chat and renders read-only completion states", () => {
    expect(landing).toContain("/chat?start=1")
    expect(landing).toContain('stickerStatus === null')
    expect(landing).toContain("잘못된 QR 코드예요")
    expect(chat).toContain("explicitStartRequested")
    expect(chat).toContain("conversation.requiresExplicitStart")
    expect(chat).toContain("도와주셔서 고맙습니다. 주인이 대화를 마무리했어요.")
    expect(chat).toContain("기존 대화 보기")
    expect(chat).toContain("나도 내 소지품 지키기")
  })
  it("keeps dedicated finder exception states distinct", () => {
    expect(landing).toContain("아직 주인이 등록하지 않은 태그예요")
    expect(landing).toContain('stickerStatus) === "retired"')
    expect(landing).toContain("이미 주인에게 돌아갔어요. 고맙습니다.")
    expect(landing).toContain("물품 정보를 불러오지 못했어요")
    expect(landing).toContain("다시 시도")
    expect(chat).toContain("이미 주인에게 돌아갔어요. 고맙습니다.")
  })
  it("keeps the requested finder analytics events wired to their route actions", () => {
    for (const event of ["finder_land", "chip_tap", "report_sent", "location_prompted", "location_granted", "location_denied"]) {
      expect(landing).toContain('trackFinderEvent("' + event + '"')
    }
    expect(chat).toContain('trackFinderEvent("reply_seen")')
    expect(chat).toContain('trackFinderEvent("exit_after_send")')
  })
})
