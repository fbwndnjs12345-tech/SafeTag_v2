import { useRef, useState } from "react"
import { Link, useLocation, useParams } from "wouter"
import {
  Check,
  Loader2,
  MessageCircle,
  Package,
  RefreshCw,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { ITEM_CATEGORIES } from "@/constants"
import { useItems, usePublicItem, useQrStickerStatus } from "@/hooks/use-items"
import { useAuth } from "@/hooks/use-auth"
import { SafeTagLogo } from "@/components/ui/safetag-logo"
import { getOrStartFinderConversation, sendFinderMessage } from "@/lib/messages"

const categoryLabel = (category: string) =>
  ITEM_CATEGORIES.find((entry) => entry.value === category)?.label ?? category


function LocationOnlyAction({ onShare }: { onShare: () => void }) {
  return (
    <button type="button" onClick={onShare} className="flex min-h-[44px] w-full items-center justify-center rounded-xl px-3 text-[14px] font-semibold text-[#596579] hover:bg-[#F7F8FA]">
      위치 공유
    </button>
  )
}

function ScanHeader() {
  return (
    <header style={{ height: 52, flexShrink: 0, display: "flex", flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderBottom: "1px solid #F2F4F6", padding: "0 20px", boxSizing: "border-box", maxWidth: "100%" }}>
      <div style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: 8, minWidth: 0 }}>
        <SafeTagLogo className="h-6 w-6" />
        <span className="text-[16px] font-bold tracking-[-0.04em] text-[#191F28]">SafeTag</span>
      </div>
      <span className="text-xs font-medium text-[#596579]">도움말</span>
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


/** Public item landing page opened after scanning a SafeTag QR code. */
export default function ScanPage() {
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
  const [imageFailed, setImageFailed] = useState(false)
  const [reporting, setReporting] = useState(false)
  const [reportError, setReportError] = useState("")
  const reportLock = useRef(false)
  const reportChoices = ["제가 물건을 보관하고 있어요", "안내데스크·경비실에 맡겼어요", "경찰서에 맡길게요"]
  const handleQuickReport = async (message: string) => {
    if (reportLock.current || !qrToken || isReturned || isOwnerPreview) return
    reportLock.current = true
    setReporting(true)
    setReportError("")
    try {
      const token = await getOrStartFinderConversation(qrToken)
      await sendFinderMessage(qrToken, token, message)
      navigate("/scan/" + qrToken + "/contact")
    } catch (error) {
      setReportError(error instanceof Error ? error.message : "제보를 전송하지 못했습니다. 다시 시도해 주세요.")
    } finally {
      reportLock.current = false
      setReporting(false)
    }
  }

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
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EFF6FF] text-[#1769E8]">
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
              className="flex min-h-[56px] w-full items-center justify-center rounded-[14px] bg-[#1769E8] px-5 text-[15px] font-semibold text-white"
            >
              이 QR을 내 물건에 등록하기
            </Link>
          ) : (
            <Link
              href={`/login?redirect=${encodeURIComponent("/register?qr=" + qrToken)}`}
              className="flex min-h-[56px] w-full items-center justify-center rounded-[14px] bg-[#1769E8] px-5 text-[15px] font-semibold text-white"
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
            className="h-[56px] w-full rounded-[14px] bg-[#1769E8] px-5 text-[15px] font-semibold text-white hover:bg-[#1457C5]"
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
        <h1 className="mb-2 text-[24px] font-bold leading-tight">이 물건의 주인에게 알려주세요</h1>
        <p className="mb-3 text-sm text-[#596579]">가입 없이 30초 · 연락처는 공개되지 않아요</p>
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
              {isLost && <span className="inline-flex min-h-6 items-center rounded-full bg-[#FFF0F1] px-2.5 text-[13px] font-bold text-[#D93645]">주인이 지금 찾고 있어요</span>}
            </div>
            <h2 className="mt-1 break-words text-[26px] font-bold leading-[1.3] tracking-[-0.045em] text-[#191F28]">
              {item.name}
            </h2>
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
                <Check className="mt-0.5 h-[17px] w-[17px] shrink-0 text-[#1769E8]" strokeWidth={2.5} />
                <span className="text-[13px] leading-[1.45] text-[#333D4B]">
                  별도 앱 설치나 회원가입이 필요 없어요
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="mt-0.5 h-[17px] w-[17px] shrink-0 text-[#1769E8]" strokeWidth={2.5} />
                <span className="text-[14px] leading-[1.55] text-[#333D4B]">
                  대화 화면에 서로의 전화번호가 표시되지 않아요
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="mt-0.5 h-[17px] w-[17px] shrink-0 text-[#1769E8]" strokeWidth={2.5} />
                <span className="text-[14px] leading-[1.55] text-[#333D4B]">
                  메시지를 보내면 주인에게 알림이 전달돼요
                </span>
              </li>
            </ul>
          </section>

        </section>

      </main>

      <div style={{ position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 40, borderTop: "1px solid #F2F4F6", backgroundColor: "rgba(255,255,255,.95)", padding: "12px 20px max(env(safe-area-inset-bottom), 12px)", backdropFilter: "blur(12px)", boxSizing: "border-box", width: "100%", maxWidth: "100%" }}>
        <div style={{ width: "100%", maxWidth: 448, margin: "0 auto", boxSizing: "border-box" }}>
          {!isOwnerPreview && !isReturned && <Button
            type="button"
            onClick={() => void handleQuickReport(reportChoices[0])}
            disabled={reporting}
            className="flex h-[56px] w-full items-center justify-center gap-2 rounded-[14px] bg-[#1769E8] px-5 text-[15px] font-bold text-white shadow-[0_2px_5px_rgba(49,130,246,0.18)] transition-colors hover:bg-[#1457C5] active:bg-[#155FC4] disabled:opacity-60"
          >
            <MessageCircle className="h-[19px] w-[19px]" />
            {reporting ? "제보 전송 중…" : reportChoices[0]}
          </Button>}
          {!isOwnerPreview && !isReturned && <div className="mt-2 grid grid-cols-2 gap-2">{reportChoices.slice(1).map(choice => <button key={choice} type="button" disabled={reporting} onClick={() => void handleQuickReport(choice)} className="min-h-11 rounded-xl border border-[#DCE3EB] bg-white px-2 text-xs font-semibold text-[#344054] disabled:opacity-50">{choice}</button>)}</div>}
          {!isOwnerPreview && !isReturned && <button type="button" onClick={() => navigate(`/scan/${qrToken}/contact`)} className="mt-2 min-h-11 w-full text-sm font-semibold text-[#1769E8]">직접 쓰기</button>}
          {reportError && <p role="alert" className="mt-2 text-xs text-[#D93645]">{reportError}</p>}

          {!isOwnerPreview && !isReturned && <LocationOnlyAction onShare={() => navigate(`/scan/${qrToken}/contact`)} />}

          <div style={{marginTop:12,textAlign:"center",fontSize:12,lineHeight:1.6,color:"#596579"}}>
            <p style={{margin:0}}>위치는 소유자에게만 전달돼요.</p>
            <div style={{display:"flex",justifyContent:"center",gap:14,marginTop:6}}>
              <Link href="/privacy" className="underline">개인정보처리방침</Link>
              <Link href="/terms" className="underline">이용약관</Link>
              <Link href="/support" className="underline">도움말·신고</Link>
            </div>
          </div>
        </div>
      </div>
    </ScanShell>
  )
}
