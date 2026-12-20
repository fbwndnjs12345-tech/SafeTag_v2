import { type FormEvent, useEffect, useMemo, useState } from "react"
import { useLocation } from "wouter"
import { CircleHelp, ArrowLeft } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { useLanguage } from "@/lib/language"
import { ITEM_CATEGORIES } from "@/constants"
import { SafeTagLogo } from "@/components/ui/safetag-logo"
import { FinderActionChip, FinderFooter, FinderLanguageToggle, FinderStatusCard } from "@/components/finder/finder-shared"
import { getAccessibleForeground } from "@/lib/color-contrast"
import { useFinderFeatureGate } from "@/lib/finder-feature-gate"
import { getOrganizationIntakeGateState } from "@/lib/organization-intake-gate"

type OrganizationScanData = {
  organization_id: string
  organization_name: string
  organization_type: string
  qr_type: "location" | "item"
  location?: { id: string; name: string; location_type: string; address: string | null; description: string | null }
  item?: { id: string; title: string; category: string | null; description: string | null; color: string | null; status: string; created_at: string }
  branding?: { primary_color?: string }
}

type IntakeMode = "choose" | "found" | "claim"
type IntakeDone = { kind: "found" | "claim"; id: string }

function explainOrganizationError(value: unknown, t: (key: string) => string): string {
  const raw = value instanceof Error ? value.message : String(value ?? "")
  if (raw.includes("QR_NOT_FOUND") || raw.includes("LOCATION_QR_NOT_FOUND") || raw.includes("ITEM_QR_NOT_FOUND")) return t("QR이 만료됐어요. 담당자에게 알려 주세요.")
  if (raw.includes("ORGANIZATION_NOT_AVAILABLE")) return t("조직 정보를 사용할 수 없어요. 조직 담당자에게 확인해 주세요.")
  if (raw.includes("LOCATION_NOT_FOUND")) return t("접수 장소가 비활성화됐어요. 담당자에게 알려 주세요.")
  if (raw.includes("ITEM_NOT_FOUND")) return t("물품 정보를 찾을 수 없어요. 담당자에게 확인해 주세요.")
  if (raw.includes("ITEM_NOT_CLAIMABLE")) return t("이미 반환 또는 처리된 물품이에요.")
  if (raw.includes("QR_SUBMISSION_RATE_LIMITED")) return t("요청이 잠시 많아요. 10분 후 다시 시도해 주세요.")
  if (raw.includes("INVALID_ITEM_TITLE")) return t("물품명은 2~120자로 입력해 주세요.")
  if (raw.includes("INVALID_REPORTER_NAME") || raw.includes("INVALID_CLAIMANT_NAME")) return t("이름을 1~80자로 입력해 주세요.")
  if (raw.includes("INVALID_REPORTER_CONTACT") || raw.includes("INVALID_CLAIMANT_CONTACT")) return t("연락처를 4~120자로 입력해 주세요.")
  if (raw.includes("INVALID_INVITE") || raw.includes("INVALID")) return t("입력 내용을 확인한 뒤 다시 시도해 주세요.")
  return raw || t("요청을 처리하지 못했습니다. 네트워크를 확인한 뒤 다시 시도해 주세요.")
}

export default function OrganizationScanPage() {
  const [path] = useLocation()
  const pathParts = path.split("/").filter(Boolean)
  const token = pathParts[pathParts.length - 1] || ""
  const { language, setLanguage, t } = useLanguage()
  const finderGate = useFinderFeatureGate()
  const intakeGate = getOrganizationIntakeGateState(finderGate.readOnly)
  const [data, setData] = useState<OrganizationScanData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<IntakeDone | null>(null)
  const [mode, setMode] = useState<IntakeMode>("choose")
  const [retryKey, setRetryKey] = useState(0)
  const [found, setFound] = useState({ title: "", category: "", description: "", name: "", contact: "" })
  const [claim, setClaim] = useState({ name: "", contact: "", message: "" })

  useEffect(() => {
    let live = true
    setLoading(true)
    setError("")
    void (async () => {
      try {
        const result = await supabase.rpc("organization_scan_qr", { p_token: token })
        if (!live) return
        if (result.error || !result.data) throw result.error ?? new Error("QR_NOT_FOUND")
        setData(result.data as OrganizationScanData)
      } catch (loadError) {
        if (live) setError(explainOrganizationError(loadError, t))
      } finally {
        if (live) setLoading(false)
      }
    })()
    return () => { live = false }
  }, [token, retryKey, t])

  const brandColor = useMemo(() => {
    const candidate = data?.branding?.primary_color
    return typeof candidate === "string" && /^#[0-9a-f]{6}$/i.test(candidate) ? candidate : "#1769E8"
  }, [data])
  const brandTextColor = getAccessibleForeground(brandColor) ?? getAccessibleForeground("#1769E8") ?? "#FFFFFF"
  const actionBackground = getAccessibleForeground(brandColor) ? brandColor : "#1769E8"

  const submitFound = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busy || finderGate.readOnly || !token) return
    setBusy(true)
    setError("")
    try {
      const result = await supabase.rpc("organization_submit_found_item", {
        p_token: token,
        p_title: found.title.trim(),
        p_description: found.description.trim(),
        p_category: found.category,
        p_reporter_name: found.name.trim(),
        p_reporter_contact: found.contact.trim(),
      })
      if (result.error) throw result.error
      setDone({ kind: "found", id: String(result.data ?? "") })
    } catch (submitError) {
      setError(explainOrganizationError(submitError, t))
    } finally {
      setBusy(false)
    }
  }

  const submitClaim = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busy || finderGate.readOnly || !token) return
    setBusy(true)
    setError("")
    try {
      const result = await supabase.rpc("organization_submit_return_request", {
        p_token: token,
        p_claimant_name: claim.name.trim(),
        p_claimant_contact: claim.contact.trim(),
        p_claim_message: claim.message.trim(),
      })
      if (result.error) throw result.error
      setDone({ kind: "claim", id: String(result.data ?? "") })
    } catch (submitError) {
      setError(explainOrganizationError(submitError, t))
    } finally {
      setBusy(false)
    }
  }

  const supportedMode = data?.qr_type === "location" ? "found" : data?.qr_type === "item" ? "claim" : null

  return (
    <main className="min-h-[100dvh] bg-white px-4 pb-[max(env(safe-area-inset-bottom),20px)] pt-[env(safe-area-inset-top,0px)] text-[#191F28]">
      <div className="mx-auto flex min-h-[calc(100dvh-20px)] w-full max-w-md flex-col">
        <header className="flex min-h-[60px] items-center justify-between gap-3 border-b border-[#EAECF0]">
          <div className="flex min-w-0 items-center gap-2.5">
            <SafeTagLogo className="h-7 w-7 shrink-0" />
            <div className="min-w-0">
              <p className="truncate text-[12px] font-semibold text-[#475467]">{t("조직 QR 접수")}</p>
              <h1 className="truncate text-[16px] font-bold">{data?.organization_name || t("조직 QR")}</h1>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <FinderLanguageToggle language={language} onChange={value => { void setLanguage(value) }} />
            <a href="/support" aria-label={t("도움말")} className="flex h-11 w-11 items-center justify-center rounded-lg text-[#344054]"><CircleHelp className="h-5 w-5" /></a>
          </div>
        </header>

        {loading ? (
          <section aria-label={t("QR 정보 불러오는 중")} className="flex-1 space-y-4 py-6">
            <div className="h-5 w-2/3 animate-pulse rounded bg-[#EAECF0]" />
            <div className="h-24 animate-pulse rounded-2xl bg-[#F2F4F7]" />
            <div className="h-12 animate-pulse rounded-xl bg-[#F2F4F7]" />
            <div className="h-12 animate-pulse rounded-xl bg-[#F2F4F7]" />
          </section>
        ) : error ? (
          <section className="flex flex-1 flex-col justify-center py-8">
            <FinderStatusCard title={t("QR 정보를 확인하지 못했어요")} description={error}>
              <button type="button" onClick={() => setRetryKey(value => value + 1)} className="min-h-12 w-full rounded-xl bg-[#1769E8] px-4 text-[14px] font-bold text-white">{t("다시 시도")}</button>
            </FinderStatusCard>
          </section>
        ) : done ? (
          <section className="flex flex-1 flex-col justify-center gap-4 py-8">
            <FinderStatusCard title={done.kind === "found" ? t("습득물 접수가 완료됐어요") : t("반환 요청이 접수됐어요")} description={done.kind === "found" ? t("담당자가 접수 내용을 확인한 뒤 처리합니다.") : t("조직 담당자가 소유 확인 후 연락드립니다.")}>
              {done.id && <p className="rounded-lg bg-[#F8FAFC] px-3 py-2 text-[13px] text-[#344054]">{t("접수 번호")}: <span className="font-semibold tabular-nums">{done.id}</span></p>}
            </FinderStatusCard>
            <FinderFooter t={t} trustText={t("접수 내용은 조직 담당자에게 전달돼요")} />
          </section>
        ) : mode === "choose" ? (
          <section className="flex flex-1 flex-col justify-center gap-4 py-8">
            <div>
              <p className="text-[13px] font-semibold text-[#475467]">{t("조직 분실물 안내")}</p>
              <h2 className="mt-1 text-[24px] font-bold leading-8">{t("어떤 도움이 필요하신가요?")}</h2>
              <p className="mt-2 text-[14px] leading-6 text-[#475467]">{data?.location?.name || data?.item?.title || data?.organization_name}</p>
            </div>
            <div className="space-y-3">
              <FinderActionChip disabled={supportedMode !== "found"} onClick={() => setMode("found")}>{t("물건을 주웠어요")}</FinderActionChip>
              <FinderActionChip disabled={supportedMode !== "claim"} onClick={() => setMode("claim")}>{t("제 물건을 찾아요")}</FinderActionChip>
            </div>
            <p className="rounded-xl bg-[#F8FAFC] px-3 py-3 text-[13px] leading-5 text-[#475467]">{supportedMode === "found" ? t("이 QR은 습득물 접수용입니다. 반환 요청은 물품 QR에서 진행해 주세요.") : t("이 QR은 반환 요청용입니다. 습득물 접수는 장소 QR에서 진행해 주세요.")}</p>
            <FinderFooter t={t} trustCopy={false} />
          </section>
        ) : mode === "found" ? (
          <section className="flex-1 space-y-4 py-6">
            <button type="button" onClick={() => setMode("choose")} className="inline-flex min-h-11 items-center gap-2 text-[13px] font-semibold text-[#174EA6]"><ArrowLeft className="h-4 w-4" />{t("선택으로 돌아가기")}</button>
            <div>
              <p className="text-[13px] font-semibold text-[#475467]">{t("물건을 주웠어요")}</p>
              <h2 className="mt-1 text-[23px] font-bold">{data?.location?.name || t("습득물 접수")}</h2>
              <p className="mt-1 text-[14px] leading-6 text-[#475467]">{t("물품 정보를 남기면 조직 담당자가 확인합니다.")}</p>
            </div>
            <form onSubmit={submitFound} className="space-y-3"><p className="rounded-xl bg-[#F8FAFC] p-3 text-[12px] leading-5 text-[#475467]">{t("현재 접수 API는 이름과 연락처를 필수로 요구합니다. 이름은 접수 내용 확인, 연락처는 담당자의 반환 안내에 사용됩니다. 보관 기간은 조직의 개인정보 처리 기준 확인이 필요합니다.")}</p>
              <label className="block text-[14px] font-semibold">{t("물품명")} *
                <input required minLength={2} maxLength={120} disabled={intakeGate.disabled} value={found.title} onChange={event => setFound(value => ({ ...value, title: event.target.value }))} className="mt-1 h-12 w-full rounded-xl border border-[#98A2B3] px-3 text-base font-normal" />
              </label>
              <label className="block text-[14px] font-semibold">{t("분류")} *
                <select required disabled={intakeGate.disabled} value={found.category} onChange={event => setFound(value => ({ ...value, category: event.target.value }))} className="mt-1 h-12 w-full rounded-xl border border-[#98A2B3] bg-white px-3 text-base font-normal">
                  <option value="">{t("분류 선택")}</option>
                  {ITEM_CATEGORIES.map(category => <option key={category.value} value={category.value}>{t(category.label)}</option>)}
                </select>
              </label>
              <label className="block text-[14px] font-semibold">{t("설명")}
                <textarea maxLength={1000} rows={3} disabled={intakeGate.disabled} value={found.description} onChange={event => setFound(value => ({ ...value, description: event.target.value }))} className="mt-1 w-full rounded-xl border border-[#98A2B3] p-3 text-base font-normal" />
              </label>
              <label className="block text-[14px] font-semibold">{t("이름")} *
                <input required minLength={1} maxLength={80} disabled={intakeGate.disabled} value={found.name} onChange={event => setFound(value => ({ ...value, name: event.target.value }))} className="mt-1 h-12 w-full rounded-xl border border-[#98A2B3] px-3 text-base font-normal" />
              </label>
              <label className="block text-[14px] font-semibold">{t("연락처")} *
                <span className="mt-1 block text-[12px] font-normal leading-5 text-[#475467]">{t("이름은 접수 내용 확인, 연락처는 담당자가 접수 확인과 반환 안내를 위해 사용합니다. 보관 기간은 조직의 개인정보 처리 기준 확인이 필요합니다.")}</span>
                <input required minLength={4} maxLength={120} disabled={intakeGate.disabled} value={found.contact} onChange={event => setFound(value => ({ ...value, contact: event.target.value }))} className="mt-1 h-12 w-full rounded-xl border border-[#98A2B3] px-3 text-base font-normal" />
              </label>
              {intakeGate.showNotice && <p role="status" className="rounded-xl bg-amber-50 p-3 text-[13px] leading-5 text-amber-900">{finderGate.message}</p>}
              <div className="rounded-xl bg-[#F8FAFC] p-3 text-[12px] leading-5 text-[#475467]">{t("수집 목적: 습득물 접수, 담당자 연락, 반환 확인. 수집 항목: 물품명, 분류, 설명, 이름, 연락처. 보관 기간: 조직의 개인정보 처리 기준 확인 필요.")}</div>
              {error && <p role="alert" className="rounded-lg bg-[#FEF3F2] p-3 text-[13px] leading-5 text-[#B42318]">{error}</p>}
              <button type="submit" disabled={busy || finderGate.readOnly} style={{ backgroundColor: actionBackground, color: brandTextColor }} className="min-h-12 w-full rounded-xl px-4 text-[15px] font-bold disabled:bg-[#D0D5DD] disabled:text-[#344054]">{busy ? t("접수 중…") : t("습득물 접수")}</button>
            </form>
            <FinderFooter t={t} trustCopy={false} />
          </section>
        ) : (
          <section className="flex-1 space-y-4 py-6">
            <button type="button" onClick={() => setMode("choose")} className="inline-flex min-h-11 items-center gap-2 text-[13px] font-semibold text-[#174EA6]"><ArrowLeft className="h-4 w-4" />{t("선택으로 돌아가기")}</button>
            <div>
              <p className="text-[13px] font-semibold text-[#475467]">{t("제 물건을 찾아요")}</p>
              <h2 className="mt-1 text-[23px] font-bold">{data?.item?.title || t("반환 요청")}</h2>
              <p className="mt-1 text-[14px] leading-6 text-[#475467]">{data?.item?.description || t("소유 확인에 필요한 내용을 남겨 주세요.")}</p>
            </div>
            <form onSubmit={submitClaim} className="space-y-3">
              <label className="block text-[14px] font-semibold">{t("이름")} *
                <input required minLength={1} maxLength={80} disabled={intakeGate.disabled} value={claim.name} onChange={event => setClaim(value => ({ ...value, name: event.target.value }))} className="mt-1 h-12 w-full rounded-xl border border-[#98A2B3] px-3 text-base font-normal" />
              </label>
              <label className="block text-[14px] font-semibold">{t("연락처")} *
                <span className="mt-1 block text-[12px] font-normal leading-5 text-[#475467]">{t("이름은 소유 확인, 연락처는 담당자가 반환 일정 안내를 위해 사용합니다. 보관 기간은 조직의 개인정보 처리 기준 확인이 필요합니다.")}</span>
                <input required minLength={4} maxLength={120} disabled={intakeGate.disabled} value={claim.contact} onChange={event => setClaim(value => ({ ...value, contact: event.target.value }))} className="mt-1 h-12 w-full rounded-xl border border-[#98A2B3] px-3 text-base font-normal" />
              </label>
              <label className="block text-[14px] font-semibold">{t("소유 확인에 도움이 되는 설명")}
                <textarea maxLength={1000} rows={3} disabled={intakeGate.disabled} value={claim.message} onChange={event => setClaim(value => ({ ...value, message: event.target.value }))} className="mt-1 w-full rounded-xl border border-[#98A2B3] p-3 text-base font-normal" />
              </label>
              {intakeGate.showNotice && <p role="status" className="rounded-xl bg-amber-50 p-3 text-[13px] leading-5 text-amber-900">{finderGate.message}</p>}
              <div className="rounded-xl bg-[#F8FAFC] p-3 text-[12px] leading-5 text-[#475467]">{t("수집 목적: 반환 요청 확인과 담당자 연락. 수집 항목: 이름, 연락처, 소유 확인 설명. 보관 기간: 조직의 개인정보 처리 기준 확인 필요.")}</div>
              {error && <p role="alert" className="rounded-lg bg-[#FEF3F2] p-3 text-[13px] leading-5 text-[#B42318]">{error}</p>}
              <button type="submit" disabled={busy || finderGate.readOnly} style={{ backgroundColor: actionBackground, color: brandTextColor }} className="min-h-12 w-full rounded-xl px-4 text-[15px] font-bold disabled:bg-[#D0D5DD] disabled:text-[#344054]">{busy ? t("접수 중…") : t("반환 요청")}</button>
            </form>
            <FinderFooter t={t} trustCopy={false} />
          </section>
        )}
      </div>
    </main>
  )
}
