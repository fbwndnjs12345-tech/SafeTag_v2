import { useEffect, useRef, useState } from "react"
import { Link, useLocation, useParams } from "wouter"
import { CircleHelp, Loader2, MapPin, Package, RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { ITEM_CATEGORIES } from "@/constants"
import { useItems, usePublicItem, useQrStickerStatus } from "@/hooks/use-items"
import { useAuth } from "@/hooks/use-auth"
import { SafeTagLogo } from "@/components/ui/safetag-logo"
import { getOrStartFinderConversation, sendFinderMessage, sendFinderLocationTextReport, getFinderCurrentLocation, updateFinderScanLocation } from "@/lib/messages"
import { useLanguage } from "@/lib/language"
import { createInFlightGate, extractFinderQrTokenFromLink, FINDER_SHORT_CODE_ENABLED } from "@/lib/finder-session"
import { trackFinderEvent } from "@/lib/finder-analytics"

const categoryLabel = (category: string) => ITEM_CATEGORIES.find((entry) => entry.value === category)?.label ?? category

function ScanHeader({ language, onLanguageChange, helpLabel }: { language: "ko" | "en"; onLanguageChange: (value: "ko" | "en") => void; helpLabel: string }) {
  return (
    <header className="flex h-[52px] shrink-0 items-center justify-between border-b border-[#E4E7EC] bg-white px-5">
      <Link href="/landing" aria-label="SafeTag" className="flex min-h-11 items-center gap-2">
        <SafeTagLogo className="h-6 w-6" />
        <span className="text-base font-bold tracking-[-0.04em] text-[#191F28]">SafeTag</span>
      </Link>
      <div className="flex items-center gap-2">
        <div className="flex h-11 items-center rounded-lg border border-[#D0D5DD] p-0.5" aria-label="Language">
          <button type="button" onClick={() => onLanguageChange("ko")} aria-pressed={language === "ko"} className={`min-h-10 rounded-md px-2 text-xs font-semibold ${language === "ko" ? "bg-[#EAF2FF] text-[#174EA6]" : "text-[#344054]"}`}>한국어</button>
          <button type="button" onClick={() => onLanguageChange("en")} aria-pressed={language === "en"} className={`min-h-10 rounded-md px-2 text-xs font-semibold ${language === "en" ? "bg-[#EAF2FF] text-[#174EA6]" : "text-[#344054]"}`}>English</button>
        </div>
        <a href="/support" aria-label={helpLabel} className="flex h-11 w-11 items-center justify-center rounded-lg text-[#344054] hover:bg-[#F2F4F7]"><CircleHelp className="h-5 w-5" /></a>
      </div>
    </header>
  )
}

function ScanShell({ children, language, onLanguageChange, helpLabel }: { children: React.ReactNode; language: "ko" | "en"; onLanguageChange: (value: "ko" | "en") => void; helpLabel: string }) {
  return <div className="flex min-h-[100dvh] w-full flex-col overflow-x-hidden bg-white pb-[env(safe-area-inset-bottom)] text-[#191F28]" style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}><ScanHeader language={language} onLanguageChange={onLanguageChange} helpLabel={helpLabel} />{children}</div>
}

function LoadingState({ language, onLanguageChange, t }: { language: "ko" | "en"; onLanguageChange: (value: "ko" | "en") => void; t: (key: string) => string }) {
  return <ScanShell language={language} onLanguageChange={onLanguageChange} helpLabel={t("도움말")}><main aria-label={t("물건 정보 불러오는 중")} className="mx-auto w-full max-w-md flex-1 space-y-4 px-5 py-5"><div className="flex items-center gap-3 rounded-2xl border border-[#EAECF0] p-3"><div className="h-14 w-14 shrink-0 animate-pulse rounded-xl bg-[#EAECF0]" /><div className="flex-1 space-y-2"><div className="h-4 w-1/3 animate-pulse rounded bg-[#EAECF0]" /><div className="h-5 w-2/3 animate-pulse rounded bg-[#EAECF0]" /></div></div><div className="h-12 animate-pulse rounded-xl bg-[#EAECF0]" /><div className="h-12 animate-pulse rounded-xl bg-[#EAECF0]" /><div className="h-12 animate-pulse rounded-xl bg-[#EAECF0]" /></main></ScanShell>
}

function MessageState({ title, description, action, language, onLanguageChange, t }: { title: string; description: string; action?: React.ReactNode; language: "ko" | "en"; onLanguageChange: (value: "ko" | "en") => void; t: (key: string) => string }) {
  return <ScanShell language={language} onLanguageChange={onLanguageChange} helpLabel={t("도움말")}><main className="mx-auto flex min-h-[calc(100svh-52px)] w-full max-w-md flex-col items-center justify-center px-6 pb-12 text-center"><div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F2F4F6]"><Package className="h-7 w-7 text-[#596579]" /></div><h1 className="mt-5 text-[22px] font-bold leading-[1.35]">{title}</h1><p className="mt-2 max-w-[290px] text-[15px] leading-6 text-[#475467]">{description}</p>{action && <div className="mt-6 w-full">{action}</div>}<ManualCodeForm t={t} /></main></ScanShell>
}


function ManualCodeForm({ t }: { t: (key: string) => string }) {
  const [, navigate] = useLocation()
  const [link, setLink] = useState("")
  const token = extractFinderQrTokenFromLink(link)
  return <form className="mt-6 w-full border-t border-[#EAECF0] pt-4" onSubmit={(event) => { event.preventDefault(); if (token) navigate("/scan/" + encodeURIComponent(token)) }}>
    <label htmlFor="manual-qr-link" className="mb-2 block text-left text-sm font-semibold text-[#344054]">{t("QR 링크 전체 붙여넣기")}</label>
    <div className="flex gap-2"><input id="manual-qr-link" type="url" inputMode="url" value={link} onChange={(event) => setLink(event.target.value)} placeholder="https://…" className="h-12 min-w-0 flex-1 rounded-xl border border-[#98A2B3] px-3 text-base outline-none focus:border-[#1769E8] focus:ring-2 focus:ring-[#1769E8]/20" autoCapitalize="none" autoCorrect="off" /><Button type="submit" disabled={!token} className="h-12 bg-[#1769E8] px-4 text-white hover:bg-[#1457C5]">{t("계속")}</Button></div>
    {link && !token && <p className="mt-2 text-left text-[13px] text-[#475467]" role="status">{t("QR 코드가 포함된 전체 링크를 붙여넣어 주세요.")}</p>}
    {FINDER_SHORT_CODE_ENABLED && <p className="sr-only">TODO: short finder code support</p>}
  </form>
}

/** Public finder landing. No conversation or scan is created until an explicit report action. */
export default function ScanPage() {
  const { qrToken: routeQrToken } = useParams<{ qrToken: string }>()
  const qrToken = routeQrToken || new URLSearchParams(window.location.search).get("qr")?.trim() || ""
  const [, navigate] = useLocation()
  const { language, setLanguage, t } = useLanguage()
  const { data: item, isLoading, isError, refetch } = usePublicItem(qrToken)
  const { data: stickerStatus, isLoading: stickerStatusLoading } = useQrStickerStatus(qrToken)
  const { user } = useAuth()
  const { data: ownedItems = [] } = useItems()
  const isOwnerPreview = !!user && !!item && ownedItems.some((owned) => owned.id === item.id)
  const isReturned = item?.status === "recovered"
  const isLost = item?.status === "lost"
  const [imageFailed, setImageFailed] = useState(false)
  const [reporting, setReporting] = useState(false)
  const [reportError, setReportError] = useState("")
  const [memoExpanded, setMemoExpanded] = useState(false)
  const [locationSheetOpen, setLocationSheetOpen] = useState(false)
  const [locationBusy, setLocationBusy] = useState(false)
  const [locationError, setLocationError] = useState("")
  const [manualLocation, setManualLocation] = useState("")
  const reportLock = useRef(createInFlightGate())
  const memo = item?.description?.trim() ?? ""
  const showMemo = !!memo && memo.toLowerCase() !== "safetag" && memo !== item?.name?.trim()
  const hasRewardPromise = /사례|보답/.test(memo)
  useEffect(() => { trackFinderEvent("finder_land", { hasToken: Boolean(qrToken) }) }, [qrToken])

  const reportChoices = [
    { value: "제가 갖고 있어요", message: "제가 갖고 있어요" },
    { value: "안내데스크·경비실에 맡겼어요", message: "안내데스크·경비실에 맡겼어요" },
    { value: "경찰서에 맡길게요", message: "경찰서에 맡겼어요" },
  ]

  const handleQuickReport = async (message: string) => {
    if (!qrToken || isReturned || isOwnerPreview || !reportLock.current.enter()) return
    trackFinderEvent("chip_tap", { choice: message })
    setReporting(true)
    setReportError("")
    try {
      const token = await getOrStartFinderConversation(qrToken)
      await sendFinderMessage(qrToken, token, message)
      trackFinderEvent("report_sent", { source: "landing_chip" })
      navigate("/scan/" + encodeURIComponent(qrToken) + "/chat")
    } catch (error) {
      setReportError(error instanceof Error ? error.message : t("제보를 전송하지 못했습니다. 다시 시도해 주세요."))
    } finally {
      reportLock.current.leave()
      setReporting(false)
    }
  }

  const handleLocationShare = async () => {
    if (locationBusy || !qrToken || isReturned || isOwnerPreview) return
    setLocationBusy(true)
    setLocationError("")
    try {
      const location = await getFinderCurrentLocation()
      trackFinderEvent("location_granted")
      const token = await getOrStartFinderConversation(qrToken)
      await updateFinderScanLocation(qrToken, token, location)
      await sendFinderMessage(qrToken, token, "현재 위치를 공유했어요.")
      setLocationSheetOpen(false)
      navigate("/scan/" + encodeURIComponent(qrToken) + "/chat")
    } catch (error) {
      trackFinderEvent("location_denied", { code: (error as { code?: number })?.code ?? 0 })
      const code = (error as { code?: number })?.code
      setLocationError(code === 1 ? t("위치 권한이 거부됐어요. 위치 없이 제보하거나 장소를 글로 적어 보낼 수 있어요.") : code === 3 ? t("위치 확인 시간이 초과됐어요. 장소를 글로 적어 보낼 수 있어요.") : code === 2 ? t("이 브라우저에서는 위치를 사용할 수 없어요. 장소를 글로 적어 보낼 수 있어요.") : error instanceof Error ? error.message : t("위치를 공유하지 못했습니다."))
    } finally {
      setLocationBusy(false)
    }
  }

  const shellProps = { language, onLanguageChange: (value: "ko" | "en") => { void setLanguage(value) }, helpLabel: t("도움말") }
  if (!qrToken) return <MessageState title={t("QR 정보를 확인할 수 없습니다.")} description={t("QR 링크 전체를 붙여넣어 주세요.")} language={language} onLanguageChange={shellProps.onLanguageChange} t={t} />
  if (isLoading || stickerStatusLoading) return <LoadingState language={language} onLanguageChange={shellProps.onLanguageChange} t={t} />

  if (!item && !isError && stickerStatus === "delivered") {
    return <ScanShell {...shellProps}><main className="mx-auto flex min-h-[calc(100svh-52px)] w-full max-w-md flex-col justify-center px-5 py-8"><div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EFF6FF] text-[#1769E8]"><Package className="h-7 w-7" /></div><h1 className="mt-6 text-[24px] font-bold leading-[1.35]">{t("아직 주인이 등록하지 않은 태그예요")}</h1><p className="mt-3 text-[15px] leading-6 text-[#475467]">{t("이 QR은 아직 물품에 연결되지 않았어요. 소유자가 등록하면 제보를 받을 수 있어요.")}</p><Link href={user ? "/items/claim" : "/login?redirect=%2Fitems%2Fclaim"} className="mt-6 flex min-h-12 items-center justify-center rounded-xl bg-[#1769E8] px-4 text-[15px] font-bold text-white">{t("내 스티커라면 등록하기")}</Link></main></ScanShell>
  }
  if (!item && !isError && stickerStatus === null) return <MessageState title={t("잘못된 QR 코드예요")} description={t("QR 링크를 다시 확인하거나 전체 링크를 붙여넣어 주세요.")} language={language} onLanguageChange={shellProps.onLanguageChange} t={t} />
  if (String(stickerStatus) === "retired" || (!item && stickerStatus === "registered")) return <MessageState title={t("사용할 수 없는 QR 태그예요")} description={t("QR 태그가 비활성화되었거나 만료됐어요. 담당자에게 확인해 주세요.")} language={language} onLanguageChange={shellProps.onLanguageChange} t={t} />
  if (isError || !item) return <MessageState title={t("물품 정보를 불러오지 못했어요")} description={t("네트워크 연결을 확인한 뒤 다시 시도해 주세요.")} action={<Button type="button" onClick={() => void refetch()} className="h-12 w-full bg-[#1769E8] text-white hover:bg-[#1457C5]"><RefreshCw className="mr-2 h-4 w-4" />{t("다시 시도")}</Button>} language={language} onLanguageChange={shellProps.onLanguageChange} t={t} />

  return <ScanShell {...shellProps}>
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-3 px-5 pb-5 pt-4">
      <div>
        <h1 className="text-[24px] font-bold leading-[1.3] tracking-[-0.04em]">{t("이 물건의 주인에게 알려주세요")}</h1>
        <p className="mt-1 text-[14px] leading-5 text-[#475467]">{t("가입 없이 30초 · 연락처는 공개되지 않아요")}</p>
      </div>
      {isOwnerPreview && <p role="status" className="rounded-lg bg-[#EFF6FF] px-3 py-2 text-[13px] text-[#174EA6]">{t("내 소지품 미리보기입니다. 제보는 전송되지 않아요.")}</p>}
      {isReturned && <p role="status" className="rounded-lg bg-[#ECFDF3] px-3 py-2 text-[13px] font-semibold text-[#067647]">{t("이미 주인에게 돌아갔어요. 고맙습니다.")}</p>}
      <section aria-label={t("물품 정보")} className="flex items-center gap-3 rounded-2xl border border-[#EAECF0] bg-white p-3">
        {item.imageUrl && !imageFailed ? <img src={item.imageUrl} alt="" loading="eager" decoding="async" className="h-14 w-14 shrink-0 rounded-xl bg-[#F2F4F7] object-cover" onError={() => setImageFailed(true)} /> : <div aria-hidden="true" className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#F2F4F7] text-[#667085]"><Package className="h-6 w-6" /></div>}
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-medium text-[#475467]">{t(categoryLabel(item.category))}</p>
          <h2 className="truncate text-[17px] font-bold text-[#191F28]">{item.name}</h2>
          {isLost && <p className="mt-1 text-[13px] font-semibold text-[#B54708]">{t("주인이 지금 찾고 있어요")}</p>}
          {hasRewardPromise && <p className="mt-1 text-[13px] font-semibold text-[#475467]">{t("감사 사례 약속")}</p>}
        </div>
      </section>
      {showMemo && <section className="rounded-xl bg-[#F8FAFC] px-3 py-2.5" aria-label={t("주인의 메모")}><p className="text-[12px] font-semibold text-[#475467]">{t("주인의 메모")}</p><p className={`mt-1 whitespace-pre-line break-words text-[14px] leading-5 text-[#344054] ${memoExpanded ? "" : "line-clamp-3"}`}>{memo}</p>{memo.length > 120 && <button type="button" aria-expanded={memoExpanded} onClick={() => setMemoExpanded((value) => !value)} className="mt-1 min-h-8 text-[13px] font-semibold text-[#174EA6]">{memoExpanded ? t("접기") : t("더 보기")}</button>}</section>}
      {!isOwnerPreview && !isReturned && <section className="mt-auto space-y-2" aria-label={t("빠른 제보")}>
        {reportChoices.map((choice) => <button key={choice.value} type="button" disabled={reporting} onClick={() => void handleQuickReport(choice.message)} className="flex min-h-12 w-full items-center justify-center rounded-xl bg-[#1769E8] px-4 text-[15px] font-bold text-white shadow-sm transition-colors hover:bg-[#1457C5] active:bg-[#1457C5] disabled:bg-[#D0D5DD] disabled:text-[#344054] disabled:opacity-100">{reporting ? <Loader2 className="h-5 w-5 animate-spin text-[#344054]" /> : t(choice.value)}</button>)}
        <button type="button" onClick={() => navigate("/scan/" + encodeURIComponent(qrToken) + "/chat?start=1")} className="min-h-11 w-full text-[14px] font-semibold text-[#174EA6]">{t("직접 쓰기")}</button>
        <button type="button" onClick={() => { trackFinderEvent("location_prompted"); setLocationSheetOpen(true) }} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#98A2B3] bg-white text-[14px] font-semibold text-[#344054]"><MapPin className="h-4 w-4" />{t("위치 공유")}</button>
        {reportError && <p role="alert" className="rounded-lg bg-[#FEF3F2] px-3 py-2 text-[13px] text-[#B42318]">{reportError}</p>}
      </section>}
      <footer className="mt-1 border-t border-[#EAECF0] pt-2 text-center text-[12px] leading-5 text-[#475467]">
        <p>{t("위치는 주인에게만 전달돼요")}</p>
        <nav aria-label={t("관련 안내")} className="mt-1 flex flex-wrap justify-center gap-x-3 gap-y-1"><Link href="/privacy" className="min-h-8 underline underline-offset-2">{t("개인정보처리방침")}</Link><Link href="/terms" className="min-h-8 underline underline-offset-2">{t("이용약관")}</Link><Link href="/support" className="min-h-8 underline underline-offset-2">{t("신고하기")}</Link></nav>
      </footer>
    </main>
    {locationSheetOpen && <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setLocationSheetOpen(false) }}><section role="dialog" aria-modal="true" aria-labelledby="location-share-title" className="w-full max-w-md rounded-t-2xl bg-white p-5 pb-[max(env(safe-area-inset-bottom),20px)]"><h2 id="location-share-title" className="text-[18px] font-bold">{t("위치를 공유할까요?")}</h2><p className="mt-2 text-[14px] leading-6 text-[#475467]">{t("지금 위치를 한 번만, 대략적으로 주인에게 보내요")}</p>{locationError && <div role="alert" className="mt-2 space-y-2 text-[13px] text-[#B42318]"><p>{locationError}</p><label className="block text-left text-sm font-semibold text-[#344054]">{t("발견 장소를 글로 적기")}<input value={manualLocation} onChange={event => setManualLocation(event.target.value.slice(0,200))} maxLength={200} placeholder={t("예: 서울역 2층 안내데스크")} className="mt-1 h-12 w-full rounded-xl border border-[#98A2B3] px-3 text-base text-[#191F28]" /></label><button type="button" disabled={!manualLocation.trim() || locationBusy} onClick={() => void (async () => { setLocationBusy(true); try { const token = await getOrStartFinderConversation(qrToken); await sendFinderLocationTextReport(qrToken, token, manualLocation.trim()); setLocationSheetOpen(false); navigate("/scan/" + encodeURIComponent(qrToken) + "/chat") } catch (sendError) { setLocationError(sendError instanceof Error ? sendError.message : t("제보를 전송하지 못했습니다.")) } finally { setLocationBusy(false) } })()} className="min-h-11 w-full rounded-xl bg-[#1769E8] font-semibold text-white disabled:bg-[#D0D5DD] disabled:text-[#344054]">{t("글로 위치 보내기")}</button></div>}<div className="mt-4 grid grid-cols-2 gap-2"><button type="button" disabled={locationBusy} onClick={() => setLocationSheetOpen(false)} className="min-h-12 rounded-xl border border-[#98A2B3] text-[14px] font-semibold text-[#344054]">{t("나중에")}</button><button type="button" disabled={locationBusy} onClick={() => void handleLocationShare()} className="min-h-12 rounded-xl bg-[#1769E8] text-[14px] font-bold text-white disabled:bg-[#D0D5DD] disabled:text-[#344054] disabled:opacity-100">{locationBusy ? t("전송 중…") : t("허용하고 보내기")}</button></div></section></div>}
  </ScanShell>
}
