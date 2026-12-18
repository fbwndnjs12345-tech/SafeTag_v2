import { useCallback, useEffect, useRef, useState } from "react"
import { Link, useLocation, useParams } from "wouter"
import {
  Check,
  Loader2,
  MapPin,
  MessageCircle,
  Package,
  RefreshCw,
  ShieldCheck,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { ITEM_CATEGORIES } from "@/constants"
import { useItems, usePublicItem, useQrStickerStatus, useFinderConversationToken } from "@/hooks/use-items"
import { useAuth } from "@/hooks/use-auth"
import {
  getFinderCurrentLocation,
  markFinderScanLocationUnavailable,
  updateFinderScanLocation,
  sendFinderMessage,
} from "@/lib/messages"
import { SafeTagLogo } from "@/components/ui/safetag-logo"
import { useLanguage } from "@/lib/language"

const categoryLabel = (category: string) =>
  ITEM_CATEGORIES.find((entry) => entry.value === category)?.label ?? category


type LocationStatus = "idle" | "requesting" | "saved" | "denied" | "error"

function ScanHeader() {
  const { language, setLanguage } = useLanguage()
  return (
    <header style={{ height: 52, flexShrink: 0, display: "flex", flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderBottom: "1px solid #F2F4F6", padding: "0 20px", boxSizing: "border-box", maxWidth: "100%" }}>
      <div style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: 8, minWidth: 0 }}>
        <SafeTagLogo className="h-6 w-6" />
        <span className="text-[16px] font-bold tracking-[-0.04em] text-[#191F28]">SafeTag</span>
      </div>
      <div style={{ display:"flex",alignItems:"center",gap:8,flexShrink:0 }}>
        <button data-language-option type="button" onClick={() => setLanguage(language === "ko" ? "en" : "ko")} aria-label={language === "ko" ? "Switch to English" : "한국어로 전환"} style={{height:30,minWidth:40,padding:"0 8px",border:"1px solid #DCE8F8",borderRadius:9999,background:"#FFFFFF",color:"#245EA8",fontSize:11,fontWeight:750}}>{language === "ko" ? "EN" : "한국어"}</button>
        <div style={{ display: "inline-flex", height: 28, alignItems: "center", gap: 6, borderRadius: 9999, backgroundColor: "#EFF6FF", padding: "0 10px", color: "#3182F6", fontSize: 12, fontWeight: 600 }}>
          <ShieldCheck className="h-3.5 w-3.5" />
          보안 연결됨
        </div>
      </div>
    </header>
  )
}

function ScanShell({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", minHeight: "100dvh", width: "100%", maxWidth: "100%", overflowX: "hidden", boxSizing: "border-box", backgroundColor: "#FFFFFF", color: "#191F28", paddingTop: "env(safe-area-inset-top, 0px)" }}>
      <ScanHeader />
      {children}
    </div>
  )
}

function LoadingState() {
  return (
    <ScanShell>
      <main aria-label="물건 정보 불러오는 중" style={{ width: "100%", maxWidth: 448, margin: "0 auto", padding: "20px 20px 192px", boxSizing: "border-box" }}>
        <div className="h-[220px] animate-pulse rounded-2xl bg-[#F2F4F6]" />
        <div className="mt-6 h-4 w-24 animate-pulse rounded bg-[#F2F4F6]" />
        <div className="mt-3 h-8 w-2/3 animate-pulse rounded bg-[#F2F4F6]" />
        <div className="mt-8 h-16 animate-pulse rounded-xl bg-[#F2F4F6]" />
      </main>
      <div className="fixed inset-x-0 bottom-0 border-t border-[#F2F4F6] bg-white/95 px-5 pt-4 backdrop-blur">
        <div className="mx-auto h-14 max-w-md animate-pulse rounded-[14px] bg-[#F2F4F6]" />
        <div style={{ height: "max(env(safe-area-inset-bottom), 12px)" }} />
      </div>
    </ScanShell>
  )
}

function MessageState({
  title,
  description,
  action,
}: {
  title: string
  description: string
  action?: React.ReactNode
}) {
  return (
    <ScanShell>
      <main className="mx-auto flex min-h-[calc(100svh-52px)] w-full max-w-md flex-col items-center justify-center px-6 pb-12 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#F2F4F6]">
          <Package className="h-7 w-7 text-[#596579]" />
        </div>
        <h1 className="mt-6 text-[22px] font-bold leading-[1.35] tracking-[-0.04em]">{title}</h1>
        <p className="mt-2 max-w-[280px] text-[15px] leading-6 text-[#596579]">{description}</p>
        {action && <div className="mt-7 w-full">{action}</div>}
      </main>
    </ScanShell>
  )
}

function LocationOnlyAction({
  disabled,
  status,
  message,
  onShare,
}: {
  disabled: boolean
  status: LocationStatus
  message: string
  onShare: () => void
}) {
  return (
    <div className="mt-1">
      <button
        type="button"
        onClick={onShare}
        disabled={disabled || status === "requesting" || status === "saved"}
        className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-3 text-[14px] font-semibold text-[#596579] transition-colors hover:bg-[#F7F8FA] hover:text-[#3182F6] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {status === "requesting" ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : status === "saved" ? (
          <Check className="h-4 w-4 text-[#3182F6]" />
        ) : (
          <MapPin className="h-4 w-4" />
        )}
        {status === "requesting"
          ? "발견 위치 공유 중"
          : status === "saved"
            ? "발견 위치를 공유했습니다"
            : "현재 발견 위치만 빠르게 공유하기"}
      </button>
      {message && (
        <p className="px-2 pb-1 text-center text-[13px] leading-5 text-[#596579]" role="status" aria-live="polite">
          {message}
        </p>
      )}
    </div>
  )
}

/** Public item landing page opened after scanning a SafeTag QR code. */
export default function ScanPage() {
  const { language } = useLanguage()
  const { qrToken: routeQrToken } = useParams<{ qrToken: string }>()
  const qrToken =
    routeQrToken || new URLSearchParams(window.location.search).get("qr")?.trim() || ""
  const [, navigate] = useLocation()
  const { data: item, isLoading, isError, refetch } = usePublicItem(qrToken)
  const { data: stickerStatus, isLoading: stickerStatusLoading } = useQrStickerStatus(qrToken)
  const { user } = useAuth()
  const { data: ownedItems = [] } = useItems()
  const isOwnerPreview = !!user && !!item && ownedItems.some(owned => owned.id === item.id)
  const isReturned = item?.status === "recovered"
  const finderConversation = useFinderConversationToken(qrToken, !!qrToken && !!item && !isLoading && !isError && !isOwnerPreview && item.status !== "recovered")
  const scanToken = finderConversation.conversationToken
  const sessionError = !!finderConversation.startError
  const [manualLocation, setManualLocation] = useState("")
  const [imageFailed, setImageFailed] = useState(false)
  const [manualLocationSaving, setManualLocationSaving] = useState(false)
  const [quickReportSending, setQuickReportSending] = useState(false)
  const [quickReportSent, setQuickReportSent] = useState("")
  const [quickReportError, setQuickReportError] = useState("")

  const [locationStatus, setLocationStatus] = useState<LocationStatus>("idle")
  const [locationMessage, setLocationMessage] = useState("")
  const locationAttemptedForToken = useRef<string | null>(null)

  const sendQuickReport = async (message: string) => {
    if (!scanToken || quickReportSending || isOwnerPreview || isReturned) return
    setQuickReportSending(true)
    setQuickReportError("")
    try {
      await sendFinderMessage(qrToken, scanToken, message)
      setQuickReportSent(message)
    } catch (error) {
      setQuickReportError(error instanceof Error ? error.message : "제보를 전송하지 못했습니다. 다시 시도해 주세요.")
    } finally {
      setQuickReportSending(false)
    }
  }

  const requestLocation = useCallback(async () => {
    if (!qrToken || !scanToken || item?.status === "recovered" || locationStatus === "requesting" || locationStatus === "saved") return
    setLocationStatus("requesting")
    setLocationMessage("기기의 현재 위치를 확인하고 있습니다.")
    try {
      const location = await getFinderCurrentLocation()
      await updateFinderScanLocation(qrToken, scanToken, location)
      setLocationStatus("saved")
      setLocationMessage("발견 위치를 물건 주인에게 안전하게 전달했습니다.")
    } catch (error) {
      const denied = (error as { code?: number })?.code === 1
      setLocationStatus(denied ? "denied" : "error")
      setLocationMessage(
        denied
          ? "위치 권한이 꺼져 있습니다. 기기 설정에서 허용하거나 발견 장소를 직접 입력해 주세요."
          : error instanceof Error ? error.message : "현재 위치를 확인하지 못했습니다. 다시 시도해 주세요.",
      )
      void markFinderScanLocationUnavailable(qrToken, scanToken).catch(() => undefined)
    }
  }, [qrToken, scanToken, locationStatus])

  useEffect(() => {
    if (!scanToken || item?.status === "recovered" || locationAttemptedForToken.current === scanToken) return
    locationAttemptedForToken.current = scanToken
    setLocationStatus("idle")
    setLocationMessage("")
  }, [scanToken])

  if (!qrToken) {
    return (
      <MessageState
        title="QR 정보를 확인할 수 없습니다."
        description="물건의 QR 코드를 다시 스캔해 주세요."
      />
    )
  }

  if (isLoading || stickerStatusLoading) return <LoadingState />

  if (!item && !isError && stickerStatus === "delivered") {
    return (
      <ScanShell>
        <main className="mx-auto flex min-h-[calc(100svh-52px)] w-full max-w-md flex-col px-5 pb-8 pt-8">
          <div className="flex flex-1 flex-col justify-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EFF6FF] text-[#3182F6]">
              <Package className="h-7 w-7" />
            </div>
            <p className="mt-7 text-[13px] font-semibold tracking-[0.08em] text-[#596579]">SAFETAG QR</p>
            <h1 className="mt-2 text-[24px] font-bold leading-[1.35] tracking-[-0.04em]">
              아직 물건에 연결되지 않은 QR입니다.
            </h1>
            <p className="mt-3 text-[15px] leading-6 text-[#596579]">
              QR을 물건에 등록하면 발견한 사람이 주인에게 연락할 수 있습니다.
            </p>
          </div>
          {user ? (
            <Link
              href={`/register?qr=${encodeURIComponent(qrToken)}`}
              className="flex min-h-[56px] w-full items-center justify-center rounded-[14px] bg-[#3182F6] px-5 text-[15px] font-semibold text-white"
            >
              이 QR을 내 물건에 등록하기
            </Link>
          ) : (
            <Link
              href={`/login?redirect=${encodeURIComponent("/register?qr=" + qrToken)}`}
              className="flex min-h-[56px] w-full items-center justify-center rounded-[14px] bg-[#3182F6] px-5 text-[15px] font-semibold text-white"
            >
              로그인하고 QR 등록하기
            </Link>
          )}
        </main>
      </ScanShell>
    )
  }

  if (String(stickerStatus) === "retired" || (!item && stickerStatus === "registered")) {
    return <MessageState title="등록 해제된 SafeTag QR 코드입니다" description="이 QR 코드는 현재 물건과 연결되어 있지 않습니다. 물건 주인에게 새 QR 코드를 요청해 주세요." />
  }

  if (isError || !item) {
    return (
      <MessageState
        title="물건 정보를 불러오지 못했습니다."
        description="네트워크를 확인한 뒤 다시 시도해 주세요."
        action={
          <Button
            type="button"
            onClick={() => void refetch()}
            className="h-[56px] w-full rounded-[14px] bg-[#3182F6] px-5 text-[15px] font-semibold text-white hover:bg-[#1B6FE5]"
          >
            <RefreshCw className="mr-2 h-4 w-4" />
            다시 불러오기
          </Button>
        }
      />
    )
  }

  const isLost = item.status === "lost"

  return (
    <ScanShell>
      <main style={{ width: "100%", maxWidth: 448, margin: "0 auto", padding: "12px 20px 220px", boxSizing: "border-box", overflowX: "hidden" }}>
        {isOwnerPreview && <div role="status" style={{marginBottom:14,padding:"12px 14px",borderRadius:12,backgroundColor:"#EFF6FF",color:"#245EA8",fontSize:13,fontWeight:650,lineHeight:1.5}}>내 소지품 미리보기 화면입니다 (스캔 기록이 남지 않습니다)</div>}
        {isReturned && <div role="status" style={{marginBottom:10,padding:"12px 14px",borderRadius:12,backgroundColor:"#EFFAF3",border:"1px solid #B8E8C8",color:"#18794E",fontSize:13,fontWeight:700,lineHeight:1.55}}>반환 완료된 물품입니다. 습득자 메시지 및 위치 공유가 종료되었습니다.</div>}
         {isLost && <div role="alert" style={{marginBottom:10,padding:"9px 12px",borderRadius:11,backgroundColor:"#FFF0F1",border:"1px solid #FFC9CE",color:"#E03131",fontSize:14,fontWeight:750,lineHeight:1.55}}>🚨 분실 신고된 물건입니다 · 발견 시 즉시 연락해 주세요</div>}
        <section aria-label="분실물 정보">
          {item.imageUrl && !imageFailed ? (
            <div className="h-[220px] w-full overflow-hidden rounded-2xl border border-[#F2F4F6] bg-[#F8FAFC] p-4">
              <img
                src={item.imageUrl}
                alt={item.name}
                className="h-full w-full object-contain"
                loading="eager"
                decoding="async"
                onError={() => setImageFailed(true)}
              />
            </div>
          ) : (
            <div aria-hidden="true" className="flex h-24 w-full items-center justify-center rounded-2xl bg-[#F2F4F6] text-[#98A2B3]"><Package className="h-10 w-10" /></div>
          )}

          <div className={item.imageUrl ? "mt-3" : "mt-2"}>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[13px] font-semibold text-[#596579]">{categoryLabel(item.category)}</span>
              <span className={`inline-flex min-h-6 items-center rounded-full px-2.5 text-[13px] font-bold ${isLost ? "bg-[#FFF0F1] text-[#D93645]" : "bg-[#EAF7EF] text-[#16834A]"}`}>{isLost ? "분실 중" : "등록됨"}</span>
            </div>
            <h1 className="mt-1 break-words text-[26px] font-bold leading-[1.3] tracking-[-0.045em] text-[#191F28]">
              {item.name}
            </h1>
          </div>

          {item.description?.trim() && item.description.trim() !== item.name?.trim() && (
            <section
              style={isLost?{marginTop:12,borderRadius:16,border:"1px solid #FFC9CE",backgroundColor:"#FFF7F7",padding:16,boxSizing:"border-box"}:undefined}
              className="mt-3 rounded-2xl border border-[#F2F4F6] bg-white px-4 py-3.5"
              aria-label="주인의 메모"
            >
              <p className="text-[13px] font-semibold text-[#596579]">주인의 메모</p>
              <p className="mt-1.5 whitespace-pre-line break-words text-[14px] leading-[1.6] text-[#4E5968]">
                {item.description}
              </p>
            </section>
          )}

          <section
            className="mt-3 rounded-2xl bg-[#F8FAFC] p-3.5"
            aria-label="습득자 안내 요약"
          >
            <ul className="space-y-2">
              <li className="flex items-start gap-2.5">
                <Check className="mt-0.5 h-[17px] w-[17px] shrink-0 text-[#3182F6]" strokeWidth={2.5} />
                <span className="text-[13px] leading-[1.45] text-[#333D4B]">
                  별도 앱 설치나 회원가입이 필요 없어요
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="mt-0.5 h-[17px] w-[17px] shrink-0 text-[#3182F6]" strokeWidth={2.5} />
                <span className="text-[14px] leading-[1.55] text-[#333D4B]">
                  주인과 습득자 서로의 전화번호·개인정보는 절대 공개되지 않아요
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="mt-0.5 h-[17px] w-[17px] shrink-0 text-[#3182F6]" strokeWidth={2.5} />
                <span className="text-[14px] leading-[1.55] text-[#333D4B]">
                  메시지를 남기면 주인에게 즉시 알림이 전송돼요
                </span>
              </li>
            </ul>
          </section>

        </section>

        {!isOwnerPreview && !isReturned && <section aria-label="빠른 습득 제보" className="mt-4 rounded-2xl border border-[#E2E8F0] bg-white p-4">
          <h2 className="text-[14px] font-bold text-[#191F28]">발견 상황을 빠르게 알려주세요</h2>
          <p className="mt-1 text-[12px] leading-5 text-[#596579]">선택한 내용은 SafeTag 메시지로 물건 주인에게 전달됩니다.</p>
          {quickReportSent ? <p role="status" aria-live="polite" className="mt-3 rounded-xl bg-[#EFF8F2] px-3 py-3 text-[13px] font-semibold text-[#18794E]">제보를 전송했습니다: {quickReportSent}</p> : <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {["안내데스크나 분실물 보관소에 맡겼어요.","안전한 장소에 보관하고 있어요.","발견 장소를 메시지로 알려드릴게요."].map(message => <button key={message} type="button" disabled={!scanToken || quickReportSending} onClick={() => void sendQuickReport(message)} className="min-h-11 rounded-xl border border-[#DCE8F8] bg-[#F7FAFF] px-3 py-2 text-left text-[12px] font-semibold leading-5 text-[#245EA8] disabled:opacity-50">{quickReportSending ? "전송 중…" : message}</button>)}
          </div>}
          {quickReportError && <p role="alert" className="mt-2 text-[12px] leading-5 text-[#D93645]">{quickReportError}</p>}
        </section>}

        {(locationStatus === "denied" || locationStatus === "error") && !isOwnerPreview && !isReturned && <section style={{marginTop:14,padding:14,borderRadius:14,backgroundColor:"#FFF7E8",border:"1px solid #F5D99B"}}><p style={{margin:0,fontSize:13,lineHeight:1.55,color:"#8A5A00"}}>위치 정보를 공유할 수 없습니다. 발견 장소를 직접 입력해 주시면 소유자에게 전달됩니다</p><input value={manualLocation} onChange={event=>setManualLocation(event.target.value.slice(0,200))} maxLength={200} placeholder={language === "en" ? "e.g. Information desk, Seoul Station 2F" : "예: 서울역 2층 대합실 안내데스크"} style={{width:"100%",marginTop:10,height:46,padding:"0 12px",border:"1px solid #E5C77A",borderRadius:10,boxSizing:"border-box",fontSize:16,color:"#191F28",backgroundColor:"#FFFFFF"}}/><Button type="button" disabled={!manualLocation.trim()||manualLocationSaving||!scanToken} onClick={()=>{if(!scanToken)return;setManualLocationSaving(true);void sendFinderMessage(qrToken,scanToken,"발견 장소: "+manualLocation.trim()).then(()=>{setLocationMessage("입력한 발견 장소를 소유자에게 전달했습니다.");setManualLocation("");setLocationStatus("saved")}).catch(()=>setLocationMessage("발견 장소를 전달하지 못했습니다. 메시지로 다시 시도해 주세요.")).finally(()=>setManualLocationSaving(false))}} className="mt-2 h-11 w-full rounded-xl bg-[#3182F6] text-white">{manualLocationSaving?"전달 중...":"발견 장소 전달하기"}</Button></section>}
        {sessionError && (
          <p className="mt-4 rounded-xl bg-[#FFF0F1] px-3 py-2.5 text-[13px] leading-5 text-[#D93645]" role="status">
            연결을 준비하지 못했습니다. 메시지 화면에서 다시 연결할 수 있습니다.
          </p>
        )}
      </main>

      <div style={{ position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 40, borderTop: "1px solid #F2F4F6", backgroundColor: "rgba(255,255,255,.95)", padding: "12px 20px max(env(safe-area-inset-bottom), 12px)", backdropFilter: "blur(12px)", boxSizing: "border-box", width: "100%", maxWidth: "100%" }}>
        <div style={{ width: "100%", maxWidth: 448, margin: "0 auto", boxSizing: "border-box" }}>
          {!isOwnerPreview && !isReturned && <Button
            type="button"
            onClick={() => navigate(`/scan/${qrToken}/contact`)}
            className="flex h-[56px] w-full items-center justify-center gap-2 rounded-[14px] bg-[#3182F6] px-5 text-[15px] font-bold text-white shadow-[0_2px_5px_rgba(49,130,246,0.18)] transition-colors hover:bg-[#1B6FE5] active:bg-[#155FC4]"
          >
            <MessageCircle className="h-[19px] w-[19px]" />
            주인에게 발견 알리고 메시지 보내기
          </Button>}

          {!isOwnerPreview && !isReturned && <LocationOnlyAction
            disabled={!scanToken}
            status={locationStatus}
            message={locationMessage || (sessionError ? "연결이 준비되면 위치를 공유할 수 있습니다." : "")}
            onShare={requestLocation}
          />}
          {!isOwnerPreview && !isReturned && <p style={{margin:"4px 0 0",textAlign:"center",fontSize:12,color:"#596579"}}>위치 정보는 분실물 회수 목적으로만 소유자에게 전달됩니다</p>}
          <div style={{marginTop:12,textAlign:"center",fontSize:12,lineHeight:1.6,color:"#596579"}}><p style={{margin:0}}>SafeTag 공식 분실물 보호 태그 · 습득자의 개인정보는 수집하지 않습니다</p><Link href="/register" style={{display:"inline-block",marginTop:5,color:"#3182F6",fontWeight:700,textDecoration:"none"}}>내 소지품도 SafeTag로 무료로 보호해 보세요 &gt;</Link></div>
        </div>
      </div>
    </ScanShell>
  )
}
