import { describe, expect, it } from "vitest"
import { getFinderGateDecision } from "./finder-feature-gate"
const on = { mode: "ON" as const }, readOnly = { mode: "READ_ONLY" as const, maintenance_message: "읽기 전용 안내" }, off = { mode: "OFF" as const, maintenance_message: "기능 중단 안내" }
describe("Finder feature gate decisions", () => {
  it("checks scan on landing and disables reports when sending is read-only", () => {
    expect(getFinderGateDecision({ route: "landing", features: { qr_scan: on, contact_report: readOnly, messages: on }, maintenance: false, allowReportsDuringMaintenance: false })).toMatchObject({ blocked: null, readOnly: true })
    expect(getFinderGateDecision({ route: "landing", features: { qr_scan: off }, maintenance: false, allowReportsDuringMaintenance: false }).blocked).toBe("기능 중단 안내")
    expect(getFinderGateDecision({ route: "landing", features: { qr_scan: on, contact_report: off }, maintenance: false, allowReportsDuringMaintenance: false }).blocked).toBe("기능 중단 안내")
  })
  it("requires qr_scan, contact_report and messages for chat", () => {
    expect(getFinderGateDecision({ route: "chat", features: { qr_scan: on, contact_report: on, messages: readOnly }, maintenance: false, allowReportsDuringMaintenance: false }).readOnly).toBe(true)
    expect(getFinderGateDecision({ route: "chat", features: { qr_scan: on, contact_report: off, messages: on }, maintenance: false, allowReportsDuringMaintenance: false }).blocked).toBe("기능 중단 안내")
  })
  it("applies the same policy to organization QR", () => {
    expect(getFinderGateDecision({ route: "organization", features: { qr_scan: on, contact_report: readOnly }, maintenance: false, allowReportsDuringMaintenance: false }).readOnly).toBe(true)
    expect(getFinderGateDecision({ route: "organization", features: { qr_scan: on, contact_report: off }, maintenance: false, allowReportsDuringMaintenance: false }).blocked).toBe("기능 중단 안내")
  })
  it("blocks maintenance unless explicitly allowed", () => expect(getFinderGateDecision({ route: "chat", features: {}, maintenance: true, allowReportsDuringMaintenance: false }).blocked).toContain("점검"))
})
