import { Fragment, lazy, Suspense, useCallback, useEffect, useRef, useState } from "react"
import { useTheme } from "next-themes"
import { useQueryClient } from "@tanstack/react-query"
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Loader2,
  MapPin,
  Send,
  ShieldCheck,
  MoreHorizontal,
} from "lucide-react"
import { Link, useParams } from "wouter"
import { useFinderIdentity, usePublicItem, usePublicMessages, useFinderConversationToken, useSendFinderMessage, useQrStickerStatus } from "@/hooks/use-finder-data"
import { MAX_MESSAGE_LENGTH, clearFinderConversationToken, getFinderCurrentLocation, sendFinderLocationTextReport, markFinderScanLocationUnavailable, updateFinderScanLocation } from "@/lib/messages"
import { supabase } from "@/lib/supabase"
import type { Message } from "@/types"
import { SafeTagLogo } from "@/components/ui/safetag-logo"
import { formatDateTime } from "@/lib/format-date"
import { trackFinderEvent } from "@/lib/finder-analytics"
import { getAvailableFinderQuickMessages, getChatViewState, getFinderLocationFallbackState } from "@/lib/finder-session"
import { activateFinderSendCooldown } from "@/lib/finder-send-cooldown"
import { useFinderFeatureGate } from "@/lib/finder-feature-gate"

const FINDER_ALIMTALK_ENABLED = false

const FinderReadOnlyAudit = lazy(() => import("@/components/finder/finder-audit-panels").then(module => ({ default: module.FinderReadOnlyAudit })))
const FinderReportCompletion = lazy(() => import("@/components/finder/finder-audit-panels").then(module => ({ default: module.FinderReportCompletion })))

const QUICK_MESSAGES = [
  "제가 갖고 있어요",
  "안내데스크·경비실에 맡겼어요",
  "경찰서에 맡겼어요",
  "직접 돌려드릴 수 있어요",
  "어디에 두었는지 알려드릴게요",
]

type LocationState = "idle" | "requesting" | "saved" | "error" | "denied" | "timeout" | "unsupported"

function formatMessageDate(dateString: string) {
  return formatDateTime(dateString)
}
function FinderMessageBubble({ message }: { message: Message }) {
  const isOwner = message.senderType === "owner"
  const { resolvedTheme } = useTheme()
  const isDark = resolvedTheme === "dark"

  return (
    <div className={`flex w-full ${isOwner ? "justify-start" : "justify-end"}`}>
      <div className={`flex max-w-[78%] flex-col gap-1 ${isOwner ? "items-start" : "items-end"}`}>
        <p style={{maxWidth:"100%",margin:0,borderRadius:isOwner?"18px 18px 18px 4px":"18px 18px 4px 4px",backgroundColor:isOwner?(isDark?"#26262E":"#FFFFFF"):"#1769E8",color:isOwner?(isDark?"#F4F4F6":"#1E293B"):"#FFFFFF",padding:"11px 15px",fontSize:14.5,lineHeight:1.5,textAlign:"left",whiteSpace:"pre-wrap",overflowWrap:"anywhere",boxShadow:isOwner?"0 1px 2px rgba(15,23,42,.06)":"none"}}>{message.message}</p>
        <span className="text-[12px] text-[#475467]">{formatMessageDate(message.createdAt)}</span>
      </div>
    </div>
  )
}

function PageFrame({
  children,
  itemName,
  qrToken,
}: {
  children: React.ReactNode
  itemName?: string
  qrToken?: string
}) {
  const { resolvedTheme } = useTheme()
  const isDark = resolvedTheme === "dark"
  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: "var(--finder-visual-height, 100dvh)", width: "100%", maxWidth: "100%", overflowX: "hidden", boxSizing: "border-box", backgroundColor: isDark ? "#101013" : "#FFFFFF", color: isDark ? "#F4F4F6" : "#191F28", paddingTop: "env(safe-area-inset-top, 0px)" }}>
      <header style={{ height: 56, flexShrink: 0, display: "flex", flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderBottom: `1px solid ${isDark ? "#2C2C35" : "#F2F4F6"}`, backgroundColor: isDark ? "#101013" : "#FFFFFF", padding: "0 16px", boxSizing: "border-box", maxWidth: "100%" }}>
        <div className="flex min-w-0 items-center gap-2.5">
          {qrToken ? (
            <Link
              href={`/scan/${qrToken}`}
              aria-label="물건 정보로 돌아가기"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#191F28] transition-colors hover:bg-[#F8FAFC]"
            >
              <ArrowLeft className="h-5 w-5" />
            </Link>
          ) : (
            <SafeTagLogo className="ml-1 h-7 w-7 shrink-0" />
          )}
          <h1 className="truncate text-[17px] font-bold tracking-[-0.03em] text-[#191F28]">
            {itemName || "SafeTag"}
          </h1>
        </div>
        <span className="inline-flex h-7 shrink-0 items-center rounded-full bg-[#F2F4F6] px-2.5 text-[13px] font-semibold text-[#475467]">
          익명
        </span>
        <details className="relative"><summary aria-label="신고 및 도움말 메뉴" className="flex h-11 w-11 cursor-pointer list-none items-center justify-center rounded-lg text-[#344054]"><MoreHorizontal className="h-5 w-5" /></summary><div className="absolute right-0 top-12 z-30 min-w-40 rounded-xl border border-[#D0D5DD] bg-white p-2 text-sm text-[#344054] shadow-lg"><a href="/support" className="flex min-h-11 items-center px-3 underline">신고·차단</a><a href="/support" className="flex min-h-11 items-center px-3 underline">도움말</a></div></details>
      </header>
      {children}
    </div>
  )
}

function InvalidQrState() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#F8FAFC]">
        <SafeTagLogo className="h-10 w-10" />
      </div>
      <h2 className="mt-5 text-[20px] font-bold leading-[1.4] tracking-[-0.04em]">
        등록 해제된 SafeTag QR 코드입니다
      </h2>
      <p className="mt-2 text-[14px] leading-6 text-[#596579]">
        QR 코드를 다시 확인하거나 물건 주인에게 문의해 주세요.
      </p>
      <Link
        href="/landing"
        className="mt-6 inline-flex min-h-[48px] items-center justify-center rounded-xl bg-[#3182F6] px-5 text-[14px] font-semibold text-white"
      >
        SafeTag 알아보기
      </Link>
    </div>
  )
}

export default function ScanContactPage() {
  const { qrToken } = useParams<{ qrToken: string }>()
  const queryClient = useQueryClient()
  const { resolvedTheme } = useTheme()
  const finderGate = useFinderFeatureGate()
  const isDark = resolvedTheme === "dark"
  const { data: item, isLoading: itemLoading, isError: itemError } = usePublicItem(qrToken)
  const { data: stickerStatus } = useQrStickerStatus(qrToken)
  const { user, ownedItems, loading: identityLoading, error: identityError } = useFinderIdentity()
  const isOwnerPreview = !!user && !!item && ownedItems.some(owned => owned.id === item.id)
  const [conversationBlocked, setConversationBlocked] = useState(false)
  const isReturned = item?.status === "recovered"
  const isConversationEnded = conversationBlocked && !isReturned
  const isReadOnly = isReturned || isConversationEnded
  const conversationLocked = conversationBlocked || isReturned || finderGate.readOnly
  const explicitStartRequested = new URLSearchParams(window.location.search).get("start") === "1"
  const conversation = useFinderConversationToken(qrToken, !!qrToken && !!item && !itemLoading && !itemError && !identityLoading && !identityError && !isOwnerPreview, explicitStartRequested && !isReturned)
  const {
    data: publicMessages,
    isLoading: messagesLoading,
    isError: messagesError,
  } = usePublicMessages(qrToken, conversation.conversationToken)
  const messages = publicMessages ?? []
  const hasFinderMessage = messages.some(message => message.senderType !== "owner")
  const sentQuickMessages = new Set(messages.filter(message => message.senderType !== "owner").map(message => message.message))
  const ownerContactWarning = messages.some(message => message.senderType === "owner" && /(?:01[016789][- ]?\d{3,4}[- ]?\d{4}|\d{2,4}-\d{3,4}-\d{4}|계좌|송금|입금|카카오뱅크|토스뱅크)/i.test(message.message))
  const sendMutation = useSendFinderMessage(qrToken, conversation.conversationToken)
  const [draft, setDraft] = useState("")
  const draftContactWarning = /(?:01[016789][- ]?\d{3,4}[- ]?\d{4}|\d{2,4}-\d{3,4}-\d{4}|계좌|송금|입금|카카오뱅크|토스뱅크)/i.test(draft)
  const [manualLocation, setManualLocation] = useState("")
  const [manualLocationSending, setManualLocationSending] = useState(false)
  const [sent, setSent] = useState(false)
  const [locationState, setLocationState] = useState<LocationState>("idle")
  const [locationMessage, setLocationMessage] = useState("")
  const [sharedLocation, setSharedLocation] = useState<{latitude:number;longitude:number;accuracy:number|null}|null>(null)
  const [noticeExpanded, setNoticeExpanded] = useState(false)
  const [linkCopied, setLinkCopied] = useState(false)
  const [pwaHelpOpen, setPwaHelpOpen] = useState(false)
  const [keyboardOpen, setKeyboardOpen] = useState(false)
  const messageListRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const stickToBottomRef = useRef(true)
  const hasLoadedMessagesRef = useRef(false)
  const sendLockRef = useRef(false)
  const sendCooldownRef = useRef(false)
  const sendCooldownTimerRef = useRef<number | null>(null)
  const [sendCooldown, setSendCooldown] = useState(false)
  const trackedReplyIdsRef = useRef(new Set<string>())

  useEffect(() => () => {
    if (sendCooldownTimerRef.current !== null) window.clearTimeout(sendCooldownTimerRef.current)
  }, [])

  useEffect(() => {
    if (!qrToken || !conversation.conversationToken || isOwnerPreview || conversationLocked) return
    let active = true
    const checkStatus = async () => {
      const { data, error } = await supabase.rpc("get_public_conversation_status", {
        p_qr_token: qrToken,
        p_conversation_token: conversation.conversationToken,
      })
      if (active && !error && data === true) setConversationBlocked(true)
    }
    void checkStatus()
    const timer = window.setInterval(() => void checkStatus(), 5000)
    return () => { active = false; window.clearInterval(timer) }
  }, [qrToken, conversation.conversationToken, isOwnerPreview, conversationLocked])

  const handleMessageScroll = () => {
    const element = messageListRef.current
    if (!element) return
    stickToBottomRef.current = element.scrollHeight - element.scrollTop - element.clientHeight < 80
  }

  useEffect(() => {
    if (isReadOnly || hasFinderMessage || sent) void import("@/components/finder/finder-audit-panels").catch(() => undefined)
  }, [isReadOnly, hasFinderMessage, sent])

  useEffect(() => {
    hasLoadedMessagesRef.current = false
    stickToBottomRef.current = true
  }, [conversation.conversationToken])

  useEffect(() => {
    for (const message of messages) {
      if (message.senderType === "owner" && !trackedReplyIdsRef.current.has(message.id)) {
        trackedReplyIdsRef.current.add(message.id)
        trackFinderEvent("reply_seen")
      }
    }
  }, [messages])

  useEffect(() => {
    if (!sent) return
    const onPageHide = () => trackFinderEvent("exit_after_send")
    window.addEventListener("pagehide", onPageHide)
    return () => window.removeEventListener("pagehide", onPageHide)
  }, [sent])

  useEffect(() => {
    const viewport = window.visualViewport
    if (!viewport) return
    const update = () => { const open = window.innerHeight - viewport.height > 120; setKeyboardOpen(open); document.documentElement.style.setProperty("--finder-visual-height", viewport.height + "px") }
    update(); viewport.addEventListener("resize", update); viewport.addEventListener("scroll", update)
    return () => { viewport.removeEventListener("resize", update); viewport.removeEventListener("scroll", update); document.documentElement.style.removeProperty("--finder-visual-height") }
  }, [])

  useEffect(() => {
    const textarea = textareaRef.current
    if (!textarea) return
    textarea.style.height = "auto"
    textarea.style.height = `${Math.min(textarea.scrollHeight, 120)}px`
  }, [draft])

  useEffect(() => {
    const element = messageListRef.current
    if (!element || messagesLoading || !messages.length) return
    const shouldScroll = !hasLoadedMessagesRef.current || stickToBottomRef.current
    hasLoadedMessagesRef.current = true
    if (!shouldScroll) return
    requestAnimationFrame(() => {
      element.scrollTop = element.scrollHeight
    })
  }, [messages, messagesLoading])

  // Realtime events trigger a refresh; the existing public query remains the
  // source of truth and its polling fallback is retained.
  useEffect(() => {
    if (!qrToken || !conversation.conversationToken) return
    const channel = supabase
      .channel(`finder-messages-${conversation.conversationToken}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "messages" }, () => {
        void queryClient.invalidateQueries({
          queryKey: ["public-messages", qrToken, conversation.conversationToken],
        })
      })
      .subscribe()
    return () => {
      void supabase.removeChannel(channel)
    }
  }, [qrToken, conversation.conversationToken, queryClient])

  const handleSend = useCallback(async (message = draft) => {
    const trimmed = message.trim()
    if (!trimmed || conversationLocked || sendLockRef.current || sendCooldownRef.current || sendMutation.isPending || !conversation.conversationToken) return
    sendLockRef.current = true
    try {
      await sendMutation.mutateAsync(trimmed)
      setDraft("")
      setSent(true)
      setLocationMessage("")
      if (sendCooldownTimerRef.current !== null) window.clearTimeout(sendCooldownTimerRef.current)
      sendCooldownTimerRef.current = activateFinderSendCooldown(active => {
        sendCooldownRef.current = active
        setSendCooldown(active)
        if (!active) sendCooldownTimerRef.current = null
      }, (callback, delay) => window.setTimeout(callback, delay))
    } catch (error) {
      const messageText = error instanceof Error ? error.message : String(error)
      if (messageText.includes("CONVERSATION_BLOCKED")) {
        setConversationBlocked(true)
        setDraft("")
        setLocationMessage("")
        return
      }
      // Keep even a quick-chip message in the input so retry always has a payload.
      setDraft(trimmed)
    } finally {
      sendLockRef.current = false
    }
  }, [draft, sendMutation, conversation.conversationToken, conversationBlocked])

  const shareLocation = useCallback(async () => {
    const token = conversation.conversationToken
    if (!qrToken || !token || conversationLocked || locationState === "requesting" || locationState === "saved") return
    setLocationState("requesting")
    setLocationMessage("기기의 현재 위치를 확인하고 있습니다.")
    try {
      const location = await getFinderCurrentLocation()
      trackFinderEvent("location_granted")
      await updateFinderScanLocation(qrToken, token, location)
      setSharedLocation(location)
      setLocationState("saved")
      setLocationMessage("현재 위치를 주인에게 전달했습니다.")
    } catch (error) {
      const code = (error as { code?: number })?.code
      const denied = code === 1
      setLocationState(getFinderLocationFallbackState(code))
      trackFinderEvent("location_denied", { code: code ?? 0 })
      setLocationMessage(denied ? "위치 권한이 허용되지 않았어요. 위치 없이도 제보할 수 있어요." : code === 3 ? "위치 확인 시간이 초과됐어요. 장소를 글로 적어 보낼 수 있어요." : code === 2 ? "이 브라우저에서는 위치를 사용할 수 없어요. 장소를 글로 적어 보낼 수 있어요." : error instanceof Error ? error.message : "현재 위치를 확인하지 못했습니다. 다시 시도해 주세요.")
      void markFinderScanLocationUnavailable(qrToken, token).catch(() => undefined)
    }
  }, [qrToken, conversation.conversationToken, locationState, conversationLocked])

  if (itemLoading) {
    return (
      <PageFrame itemName="대화를 불러오는 중">
        <div className="flex flex-1 flex-col gap-4 px-5 py-6">
          <div className="h-24 animate-pulse rounded-2xl bg-[#F8FAFC]" />
          <div className="h-14 w-3/4 animate-pulse rounded-[18px] bg-[#F2F4F6]" />
          <div className="ml-auto h-14 w-2/3 animate-pulse rounded-[18px] bg-[#EFF6FF]" />
        </div>
      </PageFrame>
    )
  }

  if (String(stickerStatus) === "retired" || (!item && stickerStatus === "registered")) return <PageFrame><InvalidQrState /></PageFrame>

  const chatViewState = getChatViewState({
    returned: isReturned, ended: isConversationEnded, ownerPreview: isOwnerPreview,
    storageBlocked: conversation.storageBlocked, hasToken: !!conversation.conversationToken,
    requiresExplicitStart: conversation.requiresExplicitStart, isStarting: conversation.isStarting,
    startError: !!conversation.startError,
  })

  if (itemError || !item) {
    return (
      <PageFrame>
        <InvalidQrState />
      </PageFrame>
    )
  }

  if (chatViewState === "start-required" || chatViewState === "start-loading" || chatViewState === "start-error") {
    const starting = chatViewState === "start-loading"
    return (
      <PageFrame itemName={item.name} qrToken={qrToken}>
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-4 px-6 py-8">
          <section className="rounded-2xl border border-[#EAECF0] bg-white p-5 text-center shadow-sm">
            <h2 className="text-[21px] font-bold leading-8 text-[#191F28]">이 물건의 주인에게 알려드릴까요?</h2>
            <p className="mt-2 text-[14px] leading-6 text-[#475467]">대화를 시작하면 발견 사실을 주인에게 전달하고 이 화면에서 답장을 확인할 수 있어요.</p>
            {finderGate.readOnly && <p role="status" className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-left text-[13px] leading-5 text-amber-900">{finderGate.message}</p>}
            {chatViewState === "start-error" && <p role="alert" className="mt-3 rounded-lg bg-[#FEF3F2] px-3 py-2 text-left text-[13px] leading-5 text-[#B42318]">{conversation.startError?.message || "대화를 시작하지 못했습니다. 네트워크를 확인한 뒤 다시 시도해 주세요."}</p>}
            <button type="button" disabled={starting || finderGate.readOnly} onClick={() => { if (!finderGate.readOnly) void conversation.startConversation() }} className="mt-5 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#1769E8] px-4 text-[15px] font-bold text-white disabled:opacity-60">
              {starting && <Loader2 className="h-4 w-4 animate-spin" />}
              {starting ? "대화 시작 중…" : chatViewState === "start-error" ? "다시 시도" : "대화 시작하기"}
            </button>
            <a href={`/scan/${encodeURIComponent(qrToken)}`} className="mt-3 inline-flex min-h-11 items-center justify-center px-4 text-[14px] font-semibold text-[#475467] underline underline-offset-2">취소</a>
          </section>
        </main>
      </PageFrame>
    )
  }

  return (
    <PageFrame itemName={item.name} qrToken={qrToken}>

      {item.description?.trim() && <section style={{flexShrink:0,backgroundColor:isDark?"#172A40":"#F3F8FF",borderBottom:"1px solid "+(isDark?"#2C2C35":"#DCE8F8")}}>
        <button type="button" aria-expanded={noticeExpanded} onClick={()=>setNoticeExpanded(value=>!value)} style={{width:"100%",minHeight:44,padding:"8px 16px",display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,border:0,background:"transparent",color:isDark?"#C8DFFF":"#245EA8",fontSize:13,fontWeight:750,textAlign:"left"}}>
          <span style={{overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>주인의 메모 · {item.description.trim().slice(0,48)}{item.description.trim().length>48?"…":""}</span><span>{noticeExpanded?"접기 −":"보기 +"}</span>
        </button>
        {noticeExpanded && <p style={{margin:0,padding:"0 16px 12px",fontSize:13,lineHeight:1.55,color:isDark?"#D4D4D8":"#4E5968",whiteSpace:"pre-line"}}>{item.description}</p>}
      </section>}
      {identityError && <div role="alert" className="mx-4 mt-2 rounded-xl bg-[#FEF3F2] px-3 py-2 text-[13px] text-[#B42318]">소유자 미리보기 여부를 확인하지 못했습니다. 네트워크를 확인한 뒤 다시 열어 주세요.</div>}
      {finderGate.readOnly && <div role="status" className="mx-4 mt-2 rounded-xl bg-amber-50 px-3 py-2 text-[13px] leading-5 text-amber-900">{finderGate.message}</div>}
      {isOwnerPreview && <div role="status" style={{margin:"12px 16px 0",padding:"12px 14px",borderRadius:12,backgroundColor:"#EFF6FF",color:"#245EA8",fontSize:13,fontWeight:650,lineHeight:1.5}}>내 소지품 미리보기 화면입니다 (스캔 기록이 남지 않습니다)</div>}

      {item.status === "lost" && <div role="alert" style={{margin:"8px 16px 0",padding:"8px 12px",borderRadius:10,backgroundColor:"#FFF0F1",border:"1px solid #FFC9CE",color:"#E03131",fontSize:14,fontWeight:750,lineHeight:1.55}}>🚨 분실 신고된 물건입니다 · 발견 시 즉시 연락해 주세요</div>}
      {conversation.restored && <div role="status" className="mx-4 mt-2 flex items-center justify-between gap-3 rounded-xl bg-[#EFF6FF] px-3 py-2 text-[13px] text-[#174EA6]"><span>이전 대화가 이어졌어요</span><button type="button" className="min-h-11 shrink-0 font-semibold underline" onClick={() => { clearFinderConversationToken(qrToken); window.location.href = `/scan/${encodeURIComponent(qrToken)}/chat?start=1` }}>새로 시작</button></div>}
      {isReadOnly && <Suspense fallback={<section role="status" className="grid min-h-48 place-items-center px-6 text-sm text-[#475467]">감사 화면을 불러오지 못했습니다. 네트워크를 확인한 뒤 새로고침해 주세요.</section>}>
        <FinderReadOnlyAudit title={isReturned ? "이미 주인에게 돌아갔어요. 고맙습니다." : "도와주셔서 고맙습니다. 주인이 대화를 마무리했어요."} growthHref={user ? "/items" : "/login?redirect=%2Fitems"}>
          <details className="w-full rounded-xl border border-[#D0D5DD] bg-white p-3 text-left">
            <summary className="min-h-11 cursor-pointer py-2 text-[14px] font-semibold text-[#344054]">기존 대화 보기</summary>
            <div role="log" aria-live="polite" className="mt-2 max-h-64 space-y-3 overflow-y-auto border-t border-[#EAECF0] pt-3">
              {messages.map(message => <FinderMessageBubble key={message.id} message={message} />)}
            </div>
          </details>
        </FinderReadOnlyAudit>
      </Suspense>}
      <main role="log" aria-live="polite" aria-relevant="additions text" ref={messageListRef} onScroll={handleMessageScroll} style={{ width: "100%", maxWidth: 448, minWidth: 0, margin: "0 auto", flex: "1 1 auto", display: isReadOnly ? "none" : "flex", flexDirection: "column", gap: 16, overflowY: "auto", overflowX: "hidden", overscrollBehavior: "contain", padding: "12px 20px 16px", boxSizing: "border-box", touchAction: "pan-y" }}> 
        {!isOwnerPreview && <section style={{alignSelf:"center",maxWidth:"100%",display:"flex",alignItems:"center",gap:8,padding:"8px 11px",borderRadius:12,backgroundColor:isDark?"#1C1C22":"#F8FAFC",color:isDark?"#A1A1AA":"#596579",fontSize:12,lineHeight:1.45}}>
          <ShieldCheck size={15} style={{flexShrink:0,color:"#3182F6"}}/><span>익명 대화 · 대화 링크를 저장해 다시 이어갈 수 있어요.</span>
          <button type="button" onClick={()=>{void navigator.clipboard.writeText(window.location.origin+"/scan/"+encodeURIComponent(qrToken)+"/chat").then(()=>setLinkCopied(true)).catch(()=>setLinkCopied(false))}} style={{border:0,borderRadius:8,padding:"6px 8px",backgroundColor:isDark?"#24456A":"#E8F3FF",color:isDark?"#A9CEFF":"#1B64DA",fontSize:12,fontWeight:750,whiteSpace:"nowrap"}}>{linkCopied?"복사됨":"링크 복사"}</button>
        </section>}
        {conversation.storageBlocked ? <section role="alert" className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm leading-6 text-amber-950">브라우저 저장소를 사용할 수 없어 이전 대화를 복원하지 못했어요. 브라우저 설정에서 사이트 데이터 저장을 허용한 뒤 다시 열어 주세요.</section> : isOwnerPreview ? <section style={{padding:16,borderRadius:14,backgroundColor:isDark?"#1C1C22":"#F8FAFC",color:isDark?"#F4F4F6":"#4E5968",fontSize:13,lineHeight:1.6}}>소유자 미리보기에서는 습득자 대화가 시작되거나 스캔 기록이 생성되지 않습니다.</section> : conversation.isStarting || messagesLoading ? (
          <div className="space-y-3">
            <div className="h-24 animate-pulse rounded-2xl bg-[#F8FAFC]" />
            <div className="h-14 w-3/4 animate-pulse rounded-[18px] bg-[#F2F4F6]" />
            <div className="ml-auto h-14 w-2/3 animate-pulse rounded-[18px] bg-[#EFF6FF]" />
          </div>
        ) : conversation.startError || messagesError ? (
          <div className="rounded-2xl bg-[#FFF0F1] p-4 text-[14px] leading-6 text-[#D93645]" role="alert">
            대화를 불러오지 못했습니다. 네트워크를 확인한 뒤 다시 시도해 주세요.
            <button
              type="button"
              onClick={() => void queryClient.invalidateQueries({ queryKey: ["public-messages", qrToken, conversation.conversationToken] })}
              className="mt-2 block min-h-10 font-semibold underline underline-offset-2"
            >
              다시 불러오기
            </button>
          </div>
        ) : (
          <>
            {messages.length === 0 && (
              <section className="rounded-2xl bg-[#F8FAFC] p-[18px]">
                <p className="text-[14px] font-semibold leading-[1.6] text-[#191F28]">
                  주인에게 발견 알림이 전달되었습니다. 아래 문구를 눌러 현재 상황을 바로 알려주세요
                </p>
                
              </section>
            )}
            {ownerContactWarning && <div role="alert" className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900">연락처나 금융정보가 포함된 메시지가 있어요. SafeTag 안에서 대화를 이어가고 외부 송금·거래 요청은 주의해 주세요.</div>}
            {messages.map((message, index) => {
              const previous = messages[index - 1]
              const day = new Date(message.createdAt).toLocaleDateString("ko-KR")
              const previousDay = previous ? new Date(previous.createdAt).toLocaleDateString("ko-KR") : ""
              return <Fragment key={message.id}>
                {day !== previousDay && <div className="my-1 self-center rounded-full bg-[#F2F4F6] px-3 py-1 text-[12px] text-[#475467]">{day}</div>}
                <FinderMessageBubble message={message} />
              </Fragment>
            })}
            {hasFinderMessage && <Suspense fallback={<p role="status" className="text-[13px] text-[#475467]">제보 완료 안내를 불러오지 못했습니다. 제보 상태는 유지됩니다.</p>}><FinderReportCompletion /></Suspense>}
            {hasFinderMessage && <section className="self-stretch rounded-2xl border border-[#D0D5DD] bg-[#F8FAFC] p-3" aria-label="답장 받기 안내"><p className="text-[15px] font-bold text-[#191F28]">답장은 이 화면에 표시돼요</p><ol className="mt-2 space-y-2 text-[13px] leading-5 text-[#344054]"><li>① 이 화면을 열어두기</li><li>② 링크 저장·공유 <button type="button" className="font-semibold underline" onClick={async()=>{const url=window.location.href;try{if(navigator.share)await navigator.share({title:item.name+" SafeTag 대화",url});else{await navigator.clipboard.writeText(url);setLinkCopied(true)}}catch{try{await navigator.clipboard.writeText(url);setLinkCopied(true)}catch{setLinkCopied(false)}}}}>{linkCopied?"복사됨":"공유 또는 복사"}</button></li><li>③ 홈 화면에 추가 <button type="button" className="font-semibold underline" onClick={()=>setPwaHelpOpen(value=>!value)}>안내 보기</button></li></ol>{pwaHelpOpen && <p className="mt-2 text-[13px] leading-5 text-[#344054]">브라우저 메뉴에서 홈 화면에 추가 또는 앱 설치를 선택하세요.</p>}<p className="mt-2 rounded-lg bg-white px-3 py-2 text-[12px] text-[#475467]">{FINDER_ALIMTALK_ENABLED ? "알림톡 안내" : "알림톡 안내는 아직 제공되지 않아요."} <span className="sr-only">TODO: 알림톡 기능 플래그 OFF</span></p></section>}
            {hasFinderMessage && <Link href={user ? "/items" : "/login?redirect=%2Fitems"} className="self-center min-h-11 px-3 text-[13px] font-semibold text-[#174EA6] underline">나도 내 소지품 지키기</Link>}
            {sharedLocation && <div style={{alignSelf:"flex-end",width:260,maxWidth:"88%",borderRadius:16,border:"1px solid "+(isDark?"#2C2C35":"#DCE8F8"),backgroundColor:isDark?"#1C1C22":"#F4F8FF",padding:14,boxSizing:"border-box"}}>
              <div style={{display:"flex",alignItems:"center",gap:9}}>
                <div style={{width:38,height:38,flexShrink:0,borderRadius:12,display:"grid",placeItems:"center",backgroundColor:isDark?"#203B5B":"#E1EEFF",color:"#3182F6"}}><MapPin size={19}/></div>
                <div style={{minWidth:0}}>
                  <div style={{fontSize:14,fontWeight:750,color:isDark?"#F4F4F6":"#191F28"}}>발견 위치를 공유했어요</div>
                  <div style={{marginTop:3,fontSize:12,color:isDark?"#A1A1AA":"#596579"}}>현재 좌표 · 정확도 약 {sharedLocation.accuracy!==null?Math.round(sharedLocation.accuracy)+"m":"확인 불가"}</div>
                </div>
              </div>
              <div style={{marginTop:10,fontSize:12,color:isDark?"#A1A1AA":"#596579",fontVariantNumeric:"tabular-nums"}}>{sharedLocation.latitude.toFixed(5)}, {sharedLocation.longitude.toFixed(5)}</div>
              <a href={"https://www.google.com/maps?q="+sharedLocation.latitude+","+sharedLocation.longitude} target="_blank" rel="noopener noreferrer" style={{display:"flex",alignItems:"center",justifyContent:"center",minHeight:40,marginTop:10,borderRadius:10,backgroundColor:"#3182F6",fontSize:13,fontWeight:750,color:"#FFFFFF",textDecoration:"none"}}>실제 지도에서 위치 열기</a>
            </div>}
          </>
        )}
      </main>

      <footer style={{ display: isReadOnly ? "none" : undefined, position: "sticky", bottom: 0, zIndex: 20, flexShrink: 0, borderTop: "1px solid #F2F4F6", backgroundColor: isDark ? "#101013" : "#FFFFFF", borderTopColor: isDark ? "#2C2C35" : "#F2F4F6", padding: "12px 16px max(env(safe-area-inset-bottom), 12px)", boxSizing: "border-box", width: "100%", maxWidth: "100%" }}>
        <div style={{ width: "100%", maxWidth: 448, margin: "0 auto", boxSizing: "border-box" }}>
          {!keyboardOpen && <p className="mb-1 px-1 text-[12px] font-medium text-[#475467]">눌러서 바로 보내요</p>}
          <div style={{display:keyboardOpen || isOwnerPreview?"none":undefined,maskImage:"linear-gradient(to right, #000 0%, #000 92%, transparent 100%)"}} className="mb-2 flex flex-nowrap gap-2 overflow-x-auto whitespace-nowrap pr-3 [scrollbar-width:none]">
            {getAvailableFinderQuickMessages(QUICK_MESSAGES, sentQuickMessages).map((message) => (
              <button
                key={message}
                type="button"
                onClick={() => void handleSend(message)}
                disabled={conversationLocked || sendMutation.isPending || sendCooldown || !conversation.conversationToken}
                className="flex min-h-11 shrink-0 items-center rounded-full border border-[#E2E8F0] bg-white px-3.5 py-1.5 text-[13px] font-medium leading-4 text-[#334155] transition-colors hover:bg-[#F8FAFC] disabled:opacity-50"
              >
                {message}
              </button>
            ))}
          </div>

          <div style={{display:isOwnerPreview?"none":undefined}} className="flex items-end gap-2">
            <button
              type="button"
              onClick={()=>{trackFinderEvent("location_prompted");void shareLocation()}}
              disabled={conversationLocked || !conversation.conversationToken || locationState === "requesting" || locationState === "saved"}
              aria-label="위치" title="현재 발견 위치 공유"
              className="flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#F2F4F6] px-3 text-[#344054] transition-colors hover:bg-[#E9EDF2] disabled:bg-[#D0D5DD] disabled:text-[#344054]"
            >
              {locationState === "requesting" ? (
                <Loader2 className="h-[18px] w-[18px] animate-spin" />
              ) : locationState === "saved" ? (
                <Check className="h-[18px] w-[18px] text-[#3182F6]" />
              ) : (
                <> <MapPin className="h-[18px] w-[18px]" /><span className="text-[13px] font-semibold">위치</span></>
              )}
            </button>

            <div className="flex min-h-11 min-w-0 flex-1 items-end rounded-full border border-[#E2E8F0] bg-[#F1F5F9] px-4 py-1.5 transition-colors focus-within:border-[#3182F6]">
              <textarea
                onFocus={event=>event.currentTarget.scrollIntoView({block:"center",behavior:"smooth"})} ref={textareaRef}
                value={draft}
                maxLength={MAX_MESSAGE_LENGTH}
                onChange={(event) => {
                  setDraft(event.target.value)
                  setSent(false)
                  sendMutation.reset()
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                    event.preventDefault()
                    void handleSend()
                  }
                }}
                placeholder="메시지를 입력하세요"
                aria-label="주인에게 보낼 메시지"
                disabled={conversationLocked || sendMutation.isPending || sendCooldown}
                rows={1}
                style={{ width: "100%", maxWidth: "100%", minWidth: 0, minHeight: 30, maxHeight: 120, resize: "none", border: 0, background: "transparent", padding: "6px 0", fontSize: 16, lineHeight: "22px", color: isDark ? "#F4F4F6" : "#191F28", outline: "none", boxSizing: "border-box" }}
              />
            </div>

            <button
              type="button"
              aria-label="메시지 보내기"
              onClick={() => void handleSend()}
              disabled={conversationLocked || sendMutation.isPending || sendCooldown || !draft.trim() || !conversation.conversationToken}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#1769E8] text-white transition-colors hover:bg-[#1457C5] disabled:cursor-not-allowed disabled:bg-[#D0D5DD] disabled:text-[#344054]"
            >
              {sendMutation.isPending ? <Loader2 className="h-[18px] w-[18px] animate-spin" /> : <Send className="h-[18px] w-[18px]" />}
            </button>
          </div>

          {!conversationLocked && locationMessage && (
            <p className="mt-2 px-1 text-[13px] leading-5 text-[#596579]" role="status">
              {locationMessage}
            </p>
          )}
          {!conversationLocked && !isOwnerPreview && ["denied","timeout","unsupported","error"].includes(locationState) && <div style={{marginTop:10,padding:12,borderRadius:14,backgroundColor:isDark?"#302819":"#FFF7E8",border:"1px solid #E8D29C"}}><p style={{margin:0,fontSize:13,lineHeight:1.55,color:isDark?"#F2D89A":"#8A5A00"}}>위치를 공유하지 못했어요. 위치 없이도 제보할 수 있고, 장소를 글로 적어 보낼 수도 있어요.</p><input value={manualLocation} onChange={event=>setManualLocation(event.target.value.slice(0,200))} maxLength={200} placeholder="예: 서울역 2층 대합실 안내데스크" style={{width:"100%",height:44,marginTop:9,padding:"0 12px",border:"1px solid #D9C58D",borderRadius:10,boxSizing:"border-box",fontSize:16,color:isDark?"#F4F4F6":"#191F28",backgroundColor:isDark?"#1C1C22":"#FFFFFF"}}/><button type="button" disabled={conversationLocked || !manualLocation.trim()||manualLocationSending} onClick={()=>{const place=manualLocation.trim();if(!place)return;setManualLocationSending(true);void sendFinderLocationTextReport(qrToken, conversation.conversationToken!, place).then(()=>{setManualLocation("");setSent(true);trackFinderEvent("report_sent",{source:"text_location"});void queryClient.invalidateQueries({queryKey:["public-messages",qrToken,conversation.conversationToken]})}).catch(()=>setDraft("발견 장소: "+place)).finally(()=>setManualLocationSending(false))}} style={{width:"100%",height:42,marginTop:8,border:0,borderRadius:10,backgroundColor:"#3182F6",color:"#FFFFFF",fontSize:13,fontWeight:700,opacity:!manualLocation.trim()||manualLocationSending ? 0.55 : 1}}>{manualLocationSending?"전달 중...":"발견 장소 전달하기"}</button></div>}

          {draftContactWarning && <p role="alert" className="mt-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-[13px] leading-5 text-amber-950">연락처·계좌 정보가 포함되어 있을 수 있어요. SafeTag 안에서 대화를 이어가세요.</p>}
          {sendMutation.isError && (
            <div className="mt-2 flex items-center justify-between gap-3 rounded-xl bg-[#FFF0F1] px-3 py-2.5" role="alert">
              <p className="min-w-0 text-[13px] leading-5 text-[#D93645]">
                메시지를 보내지 못했습니다. 입력 내용은 유지됩니다.
              </p>
              <button
                type="button"
                onClick={() => void handleSend()}
                disabled={conversationLocked || sendMutation.isPending || sendCooldown || !draft.trim()}
                className="min-h-9 shrink-0 text-[13px] font-bold text-[#D93645] underline underline-offset-2 disabled:opacity-50"
              >
                재시도
              </button>
            </div>
          )}

          {sent && (
            <div className="mt-2 flex items-center gap-2 px-1 text-[13px] text-[#3182F6]" aria-live="polite">
              <CheckCircle2 className="h-4 w-4" />
              전달됐어요 · 창을 닫아도 돼요
            </div>
          )}
          {draft.length >= 800 && <p className="mt-1 px-1 text-right text-[13px] tabular-nums text-[#596579]">{draft.length}/{MAX_MESSAGE_LENGTH}</p>}
          {!isOwnerPreview && <div className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-[#475467]"><a href="/support" className="min-h-11 inline-flex items-center underline">신고·차단·도움말</a><a href="/privacy" className="min-h-11 inline-flex items-center underline">개인정보처리방침</a><button type="button" className="min-h-11 underline" onClick={() => { clearFinderConversationToken(qrToken); window.location.href = `/scan/${encodeURIComponent(qrToken)}` }}>이 기기에서 대화 삭제</button></div>}
          
        </div>
      </footer>
    </PageFrame>
  )
}
