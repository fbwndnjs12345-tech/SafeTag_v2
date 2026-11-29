import { useCallback, useEffect, useRef, useState } from "react"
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
} from "lucide-react"
import { Link, useParams } from "wouter"
import { usePublicItem, usePublicMessages, useFinderConversationToken, useSendFinderMessage } from "@/hooks/use-items"
import { MAX_MESSAGE_LENGTH, markFinderScanLocationUnavailable, updateFinderScanLocation } from "@/lib/messages"
import { supabase } from "@/lib/supabase"
import type { Message } from "@/types"
import { SafeTagLogo } from "@/components/ui/safetag-logo"

const QUICK_MESSAGES = [
  "지금 물건을 보관하고 있어요",
  "발견한 자리에 그대로 두었어요",
  "근처 안내데스크/카운터에 맡겼어요",
  "어디로 전달해 드리면 될까요?",
]

type LocationState = "idle" | "requesting" | "saved" | "error" | "denied"

function formatMessageDate(dateString: string) {
  return new Date(dateString).toLocaleString("ko-KR", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  })
}

function FinderMessageBubble({ message }: { message: Message }) {
  const isOwner = message.senderType === "owner"
  const { resolvedTheme } = useTheme()
  const isDark = resolvedTheme === "dark"

  return (
    <div className={`flex ${isOwner ? "justify-start" : "justify-end"}`}>
      <div className={`flex max-w-[84%] flex-col gap-1 ${isOwner ? "items-start" : "items-end"}`}>
        <div className="px-1 text-[11px] font-medium text-[#6B7684]">
          {isOwner ? "주인" : "나"} · {formatMessageDate(message.createdAt)}
        </div>
        <p
          style={{ maxWidth: "100%", borderRadius: isOwner ? "18px 18px 18px 4px" : "18px 18px 4px 18px", backgroundColor: isOwner ? (isDark ? "#26262E" : "#F2F4F6") : "#3182F6", color: isOwner ? (isDark ? "#F4F4F6" : "#191F28") : "#FFFFFF", padding: "12px 16px", fontSize: 14, lineHeight: 1.55, textAlign: "left", whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}
        >
          {message.message}
        </p>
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
    <div style={{ display: "flex", flexDirection: "column", minHeight: "100dvh", width: "100%", maxWidth: "100%", overflowX: "hidden", boxSizing: "border-box", backgroundColor: isDark ? "#101013" : "#FFFFFF", color: isDark ? "#F4F4F6" : "#191F28", paddingTop: "env(safe-area-inset-top, 0px)" }}>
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
        <span className="inline-flex h-7 shrink-0 items-center gap-1 rounded-full bg-[#EFF6FF] px-2.5 text-[11px] font-semibold text-[#3182F6]">
          <ShieldCheck className="h-3.5 w-3.5" />
          익명 보안 채팅
        </span>
      </header>
      <div className="flex min-h-9 shrink-0 items-center gap-2 bg-[#F8FAFC] px-5 py-2 text-[13px] leading-5 text-[#6B7684] dark:bg-[#1C1C22] dark:text-[#9E9EA8]">
        <ShieldCheck className="h-4 w-4 shrink-0 text-[#3182F6]" />
        내 전화번호와 프로필은 주인에게 공개되지 않아요.
      </div>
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
        이 QR 코드는 존재하지 않거나 비활성화되었습니다.
      </h2>
      <p className="mt-2 text-[14px] leading-6 text-[#6B7684]">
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
  const isDark = resolvedTheme === "dark"
  const { data: item, isLoading: itemLoading, isError: itemError } = usePublicItem(qrToken)
  const conversation = useFinderConversationToken(qrToken, !!qrToken && !!item && !itemLoading && !itemError)
  const {
    data: publicMessages,
    isLoading: messagesLoading,
    isError: messagesError,
  } = usePublicMessages(qrToken, conversation.conversationToken)
  const messages = publicMessages ?? []
  const sendMutation = useSendFinderMessage(qrToken, conversation.conversationToken)
  const [draft, setDraft] = useState("")
  const [sent, setSent] = useState(false)
  const [locationState, setLocationState] = useState<LocationState>("idle")
  const [locationMessage, setLocationMessage] = useState("")
  const [sharedLocation, setSharedLocation] = useState<{latitude:number;longitude:number;accuracy:number|null}|null>(null)
  const messageListRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const stickToBottomRef = useRef(true)
  const hasLoadedMessagesRef = useRef(false)
  const sendLockRef = useRef(false)
  const lastLocationShareAtRef = useRef(0)

  const handleMessageScroll = () => {
    const element = messageListRef.current
    if (!element) return
    stickToBottomRef.current = element.scrollHeight - element.scrollTop - element.clientHeight < 80
  }

  useEffect(() => {
    hasLoadedMessagesRef.current = false
    stickToBottomRef.current = true
  }, [conversation.conversationToken])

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
    if (!trimmed || sendLockRef.current || sendMutation.isPending || !conversation.conversationToken) return
    sendLockRef.current = true
    try {
      await sendMutation.mutateAsync(trimmed)
      setDraft("")
      setSent(true)
      setLocationMessage("")
    } catch {
      // Keep even a quick-chip message in the input so retry always has a payload.
      setDraft(trimmed)
    } finally {
      sendLockRef.current = false
    }
  }, [draft, sendMutation, conversation.conversationToken])

  const shareLocation = useCallback(() => {
    if (!qrToken || !conversation.conversationToken || locationState === "requesting") return
    const cooldownRemaining = 10000 - (Date.now() - lastLocationShareAtRef.current)
    if (cooldownRemaining > 0) { setLocationMessage("위치 공유는 10초 간격으로 다시 시도할 수 있습니다."); return }
    lastLocationShareAtRef.current = Date.now()
    if (!window.isSecureContext || !navigator.geolocation) {
      setLocationState("error")
      setLocationMessage("이 기기에서는 위치 공유를 사용할 수 없습니다.")
      void markFinderScanLocationUnavailable(qrToken, conversation.conversationToken).catch(() => undefined)
      return
    }
    setLocationState("requesting")
    setLocationMessage("")
    navigator.geolocation.getCurrentPosition(
      (position) => {
        void updateFinderScanLocation(qrToken, conversation.conversationToken!, {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: Number.isFinite(position.coords.accuracy) ? position.coords.accuracy : null,
        }).then(() => {
          setSharedLocation({latitude:position.coords.latitude,longitude:position.coords.longitude,accuracy:Number.isFinite(position.coords.accuracy)?position.coords.accuracy:null})
          setLocationState("saved")
          setLocationMessage("현재 위치를 주인에게 전달했습니다.")
        }).catch(() => {
          setLocationState("error")
          setLocationMessage("위치를 공유하지 못했습니다. 다시 시도해 주세요.")
          void markFinderScanLocationUnavailable(qrToken, conversation.conversationToken!).catch(() => undefined)
        })
      },
      (error) => {
        setLocationState(error.code === error.PERMISSION_DENIED ? "denied" : "error")
        setLocationMessage(
          error.code === error.PERMISSION_DENIED
            ? "위치 권한이 허용되지 않았습니다. 메시지로도 안내할 수 있어요."
            : "현재 위치를 확인하지 못했습니다. 다시 시도해 주세요.",
        )
        void markFinderScanLocationUnavailable(qrToken, conversation.conversationToken!).catch(() => undefined)
      },
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 30000 },
    )
  }, [qrToken, conversation.conversationToken, locationState])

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

  if (itemError || !item) {
    return (
      <PageFrame>
        <InvalidQrState />
      </PageFrame>
    )
  }

  return (
    <PageFrame itemName={item.name} qrToken={qrToken}>
      <main ref={messageListRef} onScroll={handleMessageScroll} style={{ width: "100%", maxWidth: 448, minWidth: 0, margin: "0 auto", flex: "1 1 auto", display: "flex", flexDirection: "column", gap: 16, overflowY: "auto", overflowX: "hidden", overscrollBehavior: "contain", padding: "20px 20px 16px", boxSizing: "border-box", touchAction: "pan-y" }}>
        {conversation.isStarting || messagesLoading ? (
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
                  주인에게 분실물 발견 알림이 전송되었어요.
                </p>
                <p className="mt-1 text-[13px] leading-[1.6] text-[#6B7684]">
                  아래 문구를 눌러 상황을 바로 알려주세요.
                </p>
              </section>
            )}
            {messages.map((message) => (
              <FinderMessageBubble key={message.id} message={message} />
            ))}
            {sharedLocation && <div style={{alignSelf:"flex-end",width:236,maxWidth:"85%",borderRadius:18,overflow:"hidden",border:"1px solid "+(isDark?"#2C2C35":"#E5E8EB"),backgroundColor:isDark?"#1C1C22":"#FFFFFF",boxSizing:"border-box"}}>
              <div style={{height:96,position:"relative",display:"grid",placeItems:"center",overflow:"hidden",backgroundColor:isDark?"#202B32":"#EAF4F0",backgroundImage:"linear-gradient(90deg, transparent 47%, "+(isDark?"#34444A":"#D2E5DE")+" 48%, "+(isDark?"#34444A":"#D2E5DE")+" 51%, transparent 52%),linear-gradient(0deg, transparent 47%, "+(isDark?"#34444A":"#D2E5DE")+" 48%, "+(isDark?"#34444A":"#D2E5DE")+" 51%, transparent 52%)",backgroundSize:"32px 32px"}}>
                <div style={{width:36,height:36,borderRadius:18,display:"grid",placeItems:"center",backgroundColor:"#3182F6",color:"#FFFFFF",boxShadow:"0 0 0 8px rgba(49,130,246,.16)"}}><MapPin size={20}/></div>
              </div>
              <div style={{padding:"12px 14px"}}>
                <div style={{fontSize:14,fontWeight:700,color:isDark?"#F4F4F6":"#191F28"}}>발견 위치가 공유되었어요</div>
                <div style={{marginTop:3,fontSize:12,color:"#8B95A1",lineHeight:1.45}}>위도 {sharedLocation.latitude.toFixed(4)}, 경도 {sharedLocation.longitude.toFixed(4)}{sharedLocation.accuracy!==null?" · 정확도 약 "+Math.round(sharedLocation.accuracy)+"m":""}</div>
              </div>
              <a href={"https://www.google.com/maps?q="+sharedLocation.latitude+","+sharedLocation.longitude} target="_blank" rel="noopener noreferrer" style={{display:"block",borderTop:"1px solid "+(isDark?"#2C2C35":"#F2F4F6"),padding:11,textAlign:"center",fontSize:13.5,fontWeight:700,color:"#3182F6",textDecoration:"none"}}>지도에서 위치 보기 &gt;</a>
            </div>}
          </>
        )}
      </main>

      <footer style={{ position: "sticky", bottom: 0, zIndex: 20, flexShrink: 0, borderTop: "1px solid #F2F4F6", backgroundColor: isDark ? "#101013" : "#FFFFFF", borderTopColor: isDark ? "#2C2C35" : "#F2F4F6", padding: "12px 16px max(env(safe-area-inset-bottom), 12px)", boxSizing: "border-box", width: "100%", maxWidth: "100%" }}>
        <div style={{ width: "100%", maxWidth: 448, margin: "0 auto", boxSizing: "border-box" }}>
          <div className="-mx-1 mb-3 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {QUICK_MESSAGES.map((message) => (
              <button
                key={message}
                type="button"
                onClick={() => void handleSend(message)}
                disabled={sendMutation.isPending || !conversation.conversationToken}
                className="flex h-9 shrink-0 items-center rounded-full bg-[#F2F4F6] px-3.5 text-[12px] font-medium text-[#191F28] transition-colors hover:bg-[#E9EDF2] disabled:opacity-50"
              >
                {message}
              </button>
            ))}
          </div>

          <div className="flex items-end gap-2">
            <button
              type="button"
              onClick={shareLocation}
              disabled={!conversation.conversationToken || locationState === "requesting" || locationState === "saved"}
              aria-label="현재 위치 첨부"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#F2F4F6] text-[#4E5968] transition-colors hover:bg-[#E9EDF2] disabled:opacity-60"
            >
              {locationState === "requesting" ? (
                <Loader2 className="h-[18px] w-[18px] animate-spin" />
              ) : locationState === "saved" ? (
                <Check className="h-[18px] w-[18px] text-[#3182F6]" />
              ) : (
                <MapPin className="h-[18px] w-[18px]" />
              )}
            </button>

            <div className="flex min-h-11 min-w-0 flex-1 items-end rounded-full border border-[#E5E8EB] bg-[#F8FAFC] px-4 py-1.5 transition-colors focus-within:border-[#3182F6]">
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
                disabled={sendMutation.isPending}
                rows={1}
                style={{ width: "100%", maxWidth: "100%", minWidth: 0, minHeight: 30, maxHeight: 120, resize: "none", border: 0, background: "transparent", padding: "6px 0", fontSize: 14, lineHeight: "20px", color: isDark ? "#F4F4F6" : "#191F28", outline: "none", boxSizing: "border-box" }}
              />
            </div>

            <button
              type="button"
              aria-label="메시지 보내기"
              onClick={() => void handleSend()}
              disabled={sendMutation.isPending || !draft.trim() || !conversation.conversationToken}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#3182F6] text-white transition-colors hover:bg-[#1B6FE5] disabled:cursor-not-allowed disabled:bg-[#A9C9F8]"
            >
              {sendMutation.isPending ? <Loader2 className="h-[18px] w-[18px] animate-spin" /> : <Send className="h-[18px] w-[18px]" />}
            </button>
          </div>

          {locationMessage && (
            <p className="mt-2 px-1 text-[12px] leading-5 text-[#6B7684]" role="status">
              {locationMessage}
            </p>
          )}

          {sendMutation.isError && (
            <div className="mt-2 flex items-center justify-between gap-3 rounded-xl bg-[#FFF0F1] px-3 py-2.5" role="alert">
              <p className="min-w-0 text-[12px] leading-5 text-[#D93645]">
                메시지를 보내지 못했습니다. 입력 내용은 유지됩니다.
              </p>
              <button
                type="button"
                onClick={() => void handleSend()}
                disabled={sendMutation.isPending || !draft.trim()}
                className="min-h-9 shrink-0 text-[12px] font-bold text-[#D93645] underline underline-offset-2 disabled:opacity-50"
              >
                재시도
              </button>
            </div>
          )}

          {sent && (
            <div className="mt-2 flex items-center gap-2 px-1 text-[12px] text-[#3182F6]" aria-live="polite">
              <CheckCircle2 className="h-4 w-4" />
              메시지가 주인에게 전송되었습니다.
            </div>
          )}
          <p className="mt-1 px-1 text-right text-[10px] tabular-nums text-[#6B7684]">
            {draft.length}/{MAX_MESSAGE_LENGTH}
          </p>
        </div>
      </footer>
    </PageFrame>
  )
}
