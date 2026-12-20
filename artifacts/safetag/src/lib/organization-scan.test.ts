import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"

const page = readFileSync(new URL("../pages/organization-scan.tsx", import.meta.url), "utf8")
const shared = readFileSync(new URL("../components/finder/finder-shared.tsx", import.meta.url), "utf8")

describe("organization QR intake contracts", () => {
  it("presents both intake choices and disables the action unsupported by QR type", () => {
    expect(page).toContain("물건을 주웠어요")
    expect(page).toContain("제 물건을 찾아요")
    expect(page).toContain('disabled={supportedMode !== "found"}')
    expect(page).toContain('disabled={supportedMode !== "claim"}')
  })
  it("uses only the existing public RPC contracts and displays returned request IDs", () => {
    expect(page).toContain('supabase.rpc("organization_scan_qr"')
    expect(page).toContain('supabase.rpc("organization_submit_found_item"')
    expect(page).toContain('supabase.rpc("organization_submit_return_request"')
    expect(page).toContain("접수 번호")
  })
  it("does not pretend optional photo upload or optional reporter fields are supported by the current RPC", () => {
    expect(page).toContain("사진 첨부는 현재 조직 접수 API에서 저장을 지원하지 않습니다.")
    expect(page).toContain('required minLength={4} maxLength={120}')
  })
  it("shares finder language and footer components with the public QR flow", () => {
    expect(page).toContain("FinderLanguageToggle")
    expect(page).toContain("FinderFooter")
    expect(page).toContain("FinderActionChip")
    expect(shared).toContain("FinderStatusCard")
  })
})
