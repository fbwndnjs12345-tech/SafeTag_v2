import { createContext, useContext } from "react"

export type FinderFeatureMode = "ON" | "READ_ONLY" | "OFF"
export type FinderFeatureState = { mode?: FinderFeatureMode; maintenance_message?: string | null }
export type FinderRoute = "landing" | "chat" | "organization" | "legal"
export type FinderGateDecision = { blocked: string | null; readOnly: boolean; message: string }

export function getFinderGateDecision(input: {
  route: FinderRoute
  features: Record<string, FinderFeatureState | null | undefined>
  maintenance: boolean
  allowReportsDuringMaintenance: boolean
  maintenanceMessage?: string | null
}): FinderGateDecision {
  if (input.maintenance && !input.allowReportsDuringMaintenance && input.route !== "legal") {
    return { blocked: input.maintenanceMessage || "현재 SafeTag 서비스를 점검하고 있습니다. 잠시 후 다시 이용해 주세요.", readOnly: false, message: "" }
  }
  const required = input.route === "chat" ? ["qr_scan", "contact_report", "messages"]
    : input.route === "organization" ? ["qr_scan", "contact_report"]
    : input.route === "landing" ? ["qr_scan"] : []
  const offKeys = input.route === "landing" ? ["qr_scan", "contact_report", "messages"] : required
  const off = offKeys.map(key => input.features[key]).find(feature => feature?.mode === "OFF")
  if (off) return { blocked: off.maintenance_message || "현재 이 기능을 점검하고 있습니다. 잠시 후 다시 이용해 주세요.", readOnly: false, message: "" }
  const readOnlyKeys = input.route === "landing" ? ["qr_scan", "contact_report", "messages"] : required
  const readOnlyFeature = readOnlyKeys.map(key => input.features[key]).find(feature => feature?.mode === "READ_ONLY")
  return { blocked: null, readOnly: !!readOnlyFeature, message: readOnlyFeature?.maintenance_message || "현재 제보 전송 기능을 읽기 전용으로 운영하고 있습니다." }
}

export const FinderFeatureGateContext = createContext({ readOnly: false, message: "" })
export function useFinderFeatureGate() { return useContext(FinderFeatureGateContext) }
