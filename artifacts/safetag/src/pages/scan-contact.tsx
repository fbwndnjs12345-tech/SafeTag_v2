import { useCallback, useEffect, useRef, useState } from "react"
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
import { useItems, usePublicItem, usePublicMessages, useFinderConversationToken, useSendFinderMessage, useQrStickerStatus } from "@/hooks/use-items"
import { useAuth } from "@/hooks/use-auth"
import { MAX_MESSAGE_LENGTH, getFinderCurrentLocation, markFinderScanLocationUnavailable, updateFinderScanLocation } from "@/lib/messages"
import { supabase } from "@/lib/supabase"
import type { Message } from "@/types"
import { SafeTagLogo } from "@/components/ui/safetag-logo"

const QUICK_MESSAGES = [
  "지금 물건을 보관하고 있어요",
  "발견한 자리에 그대로 두었어요",
  "건물 안내데스크·관리실에 맡겼어요",
  "근처 지구대·파출소에 맡겼어요",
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

  return (
    <div className={`flex w-full ${isOwner ? "justify-start" : "justify-end"}`}>
      <div className={`flex max-w-[78%] flex-row items-end gap-2 ${isOwner ? "flex-row" : "flex-row-reverse"}`}>
        <p className={`min-w-0 whitespace-pre-wrap break-words rounded-[18px] px-4 py-3 text-sm leading-6 ${isOwner ? "rounded-tl-sm bg-white text-[#191F28]" : "rounded-tr-sm bg-[#3182F6] text-white"}`}>{message.message}</p>
        <span className="shrink-0 pb-0.5 text-[11px] text-[#6B7684]">{formatMessageDate(message.createdAt)}</span>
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
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col bg-[#F2F4F6] text-[#191F28] box-border">
      <header className="flex shrink-0 flex-row items-center justify-between gap-2 border-b border-[#E5E8EB] bg-white px-4 py-3 box-border">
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
        <span className="inline-flex h-7 shrink-0 items-center gap-1 rounded-full bg-[#E8F3FF] px-2.5 text-[13px] font-semibold text-[#3182F6]">
          <ShieldCheck className="h-3.5 w-3.5" />
          익명 보안 채팅
        </span>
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
  const { data: item, isLoading: itemLoading, isError: itemError } = usePublicItem(qrToken)
  const { data: stickerStatus } = useQrStickerStatus(qrToken)
  const { user } = useAuth()
  const { data: ownedItems = [] } = useItems()
  const isOwnerPreview = !!user && !!item && ownedItems.some(owned => owned.id === item.id)
  const [conversationBlocked, setConversationBlocked] = useState(false)
  const isReturned = item?.status === "recovered"
  const conversationLocked = conversationBlocked || isReturned
  const conversation = useFinderConversationToken(qrToken, !!qrToken && !!item && !itemLoading && !itemError && !isOwnerPreview && item.status !== "recovered")
  const {
    data: publicMessages,
    isLoading: messagesLoading,
    isError: messagesError,
  } = usePublicMessages(qrToken, conversation.conversationToken)
  const messages = publicMessages ?? []
  const sendMutation = useSendFinderMessage(qrToken, conversation.conversationToken)
  const [draft, setDraft] = useState("")
  const [manualLocation, setManualLocation] = useState("")
  const [manualLocationSending, setManualLocationSending] = useState(false)
  const [sent, setSent] = useState(false)
  const [locationState, setLocationState] = useState<LocationState>("idle")
  const [locationMessage, setLocationMessage] = useState("")
  const [sharedLocation, setSharedLocation] = useState<{latitude:number;longitude:number;accuracy:number|null}|null>(null)
  const [noticeExpanded, setNoticeExpanded] = useState(false)
  const [linkCopied, setLinkCopied] = useState(false)
  const messageListRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const stickToBottomRef = useRef(true)
  const hasLoadedMessagesRef = useRef(false)
  const sendLockRef = useRef(false)
  const sendCooldownRef = useRef(false)
  const sendCooldownTimerRef = useRef<number | null>(null)
  const [sendCooldown, setSendCooldown] = useState(false)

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

  const handleSend = useCallback(async (message = draft): Promise<boolean> => {
    const trimmed = message.trim()
    if (!trimmed || conversationLocked || sendLockRef.current || sendCooldownRef.current || sendMutation.isPending || !conversation.conversationToken) return false
    sendLockRef.current = true
    try {
      await sendMutation.mutateAsync(trimmed)
      setDraft("")
      setSent(true)
      setLocationMessage("")
      sendCooldownRef.current = true
      setSendCooldown(true)
      if (sendCooldownTimerRef.current !== null) window.clearTimeout(sendCooldownTimerRef.current)
      sendCooldownTimerRef.current = window.setTimeout(() => {
        sendCooldownRef.current = false
        sendCooldownTimerRef.current = null
        setSendCooldown(false)
      }, 2000)
      return true
    } catch (error) {
      const messageText = error instanceof Error ? error.message : String(error)
      if (messageText.includes("CONVERSATION_BLOCKED")) {
        setConversationBlocked(true)
        setDraft("")
        setLocationMessage("")
        return false
      }
      // Keep even a quick-chip message in the input so retry always has a payload.
      setDraft(trimmed)
      return false
    } finally {
      sendLockRef.current = false
    }
  }, [draft, sendMutation, conversation.conversationToken, conversationBlocked, conversationLocked])


  const shareLocation = useCallback(async () => {
    const token = conversation.conversationToken
    if (!qrToken || !token || conversationLocked || locationState === "requesting" || locationState === "saved") return
    setLocationState("requesting")
    setLocationMessage("기기의 현재 위치를 확인하고 있습니다.")
    try {
      const location = await getFinderCurrentLocation()
      await updateFinderScanLocation(qrToken, token, location)
      setSharedLocation(location)
      setLocationState("saved")
      setLocationMessage("현재 위치를 주인에게 전달했습니다.")
    } catch (error) {
      const denied = (error as { code?: number })?.code === 1
      setLocationState(denied ? "denied" : "error")
      setLocationMessage(
        denied
          ? "위치 권한이 꺼져 있습니다. 기기 설정에서 허용하거나 발견 장소를 직접 입력해 주세요."
          : error instanceof Error ? error.message : "현재 위치를 확인하지 못했습니다. 다시 시도해 주세요.",
      )
      void markFinderScanLocationUnavailable(qrToken, token).catch(() => undefined)
    }
  }, [qrToken, conversation.conversationToken, locationState, conversationLocked])

  if (itemLoading) {
    return (
      <PageFrame itemName="대화를 불러오는 중">
        <div className="flex flex-1 flex-col gap-4 px-5 py-6">
          <div className="h-24 animate-pulse rounded-2xl bg-[#F8FAFC]" />
          <div className="h-14 w-3/4 animate-pulse rounded-[18px] bg-[#F2F4F6]" />
          <div className="ml-auto h-14 w-2/3 animate-pulse rounded-[18px] bg-[#E8F3FF]" />
        </div>
      </PageFrame>
    )
  }

  if (String(stickerStatus) === "retired" || (!item && stickerStatus === "registered")) return <PageFrame><InvalidQrState /></PageFrame>

  if (itemError || !item) {
    return (
      <PageFrame>
        <InvalidQrState />
      </PageFrame>
    )
  }

  return (
    <PageFrame itemName={item.name} qrToken={qrToken}>
      <section className="mx-4 mt-4 flex shrink-0 items-center gap-3 rounded-2xl bg-white p-4"><div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#E8F3FF] text-[#1B64DA]"><ShieldCheck size={18}/></div><div className="min-w-0"><div className="truncate text-[15px] font-bold">{item.name}</div><div className="text-xs text-[#6B7684]">{item.status==="lost"?"분실 중":item.status==="recovered"?"반환 완료됨":"보호 중"}</div></div></section>
      {item.description?.trim() && <section className="mx-4 mt-3 shrink-0 rounded-2xl bg-white p-4">
        <button type="button" aria-expanded={noticeExpanded} onClick={()=>setNoticeExpanded(value=>!value)}  className="flex items-center justify-between w-full gap-3 text-[13px] font-bold">
          <span className="min-w-0 truncate text-left">주인의 메모 · {item.description.trim().slice(0,48)}{item.description.trim().length>48?"…":""}</span><span className="shrink-0 text-[#1B64DA]">{noticeExpanded?"접기 −":"보기 +"}</span>
        </button>
        {noticeExpanded && <p className="mt-3 whitespace-pre-wrap break-words text-[13px] leading-6 text-[#52606D]">{item.description}</p>}
      </section>}
      {isOwnerPreview && <div role="status" className="mx-4 mt-3 rounded-xl bg-[#E8F3FF] p-3 text-[#1B64DA] text-[13px]">내 소지품 미리보기 화면입니다 (스캔 기록이 남지 않습니다)</div>}
      {conversationLocked && <div role="status" className="mx-4 mt-3 rounded-xl bg-white p-3 text-[13px] font-bold">{isReturned ? "반환 완료된 물품입니다. 추가 메시지와 위치 공유가 잠겨 있습니다." : "소유자에 의해 대화가 종료되었습니다"}</div>}
      {item.status === "lost" && <div role="alert" className="mx-4 mt-3 rounded-xl bg-[#FFEBEE] p-3 text-[#B42332] text-sm font-bold">🚨 분실 신고된 물건입니다 · 발견 시 즉시 연락해 주세요</div>}
      <main ref={messageListRef} onScroll={handleMessageScroll} className="flex w-full flex-1 flex-col gap-3 px-4 py-5 box-border">
        {!isOwnerPreview && <section  className="flex items-center gap-2">
          <ShieldCheck size={15}  className="text-[#1B64DA] shrink-0"/><span>익명 대화 · 전화번호와 프로필은 비공개예요. 대화 링크를 저장해 다시 이어갈 수 있어요.</span>
          <button type="button" onClick={()=>{void navigator.clipboard.writeText(window.location.origin+"/scan/"+encodeURIComponent(qrToken)+"/chat").then(()=>setLinkCopied(true)).catch(()=>setLinkCopied(false))}}  className="font-bold whitespace-nowrap">{linkCopied?"복사됨":"링크 복사"}</button>
        </section>}
        {isOwnerPreview ? <section  className="text-[13px]">소유자 미리보기에서는 습득자 대화가 시작되거나 스캔 기록이 생성되지 않습니다.</section> : conversation.isStarting || messagesLoading ? (
          <div className="space-y-3">
            <div className="h-24 animate-pulse rounded-2xl bg-[#F8FAFC]" />
            <div className="h-14 w-3/4 animate-pulse rounded-[18px] bg-[#F2F4F6]" />
            <div className="ml-auto h-14 w-2/3 animate-pulse rounded-[18px] bg-[#E8F3FF]" />
          </div>
        ) : conversation.startError || messagesError ? (
          <div className="rounded-2xl bg-[#FFEBEE] p-4 text-[14px] leading-6 text-[#F04452]" role="alert">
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
            {messages.map((message) => (
              <FinderMessageBubble key={message.id} message={message} />
            ))}
            {sharedLocation && <div className="space-y-2 rounded-[16px] bg-white p-4 box-border">
              <div className="flex items-center gap-3">
                <div  className="text-[#1B64DA] shrink-0"><MapPin size={19}/></div>
                <div className="min-w-0">
                  <div  className="text-sm font-bold">발견 위치를 공유했어요</div>
                  <div className="text-xs text-[#6B7684]">현재 좌표 · 정확도 약 {sharedLocation.accuracy!==null?Math.round(sharedLocation.accuracy)+"m":"확인 불가"}</div>
                </div>
              </div>
              <div className="text-xs text-[#6B7684]">{sharedLocation.latitude.toFixed(5)}, {sharedLocation.longitude.toFixed(5)}</div>
              <a href={"https://www.google.com/maps?q="+sharedLocation.latitude+","+sharedLocation.longitude} target="_blank" rel="noopener noreferrer"  className="flex items-center justify-center bg-[#E8F3FF] text-[#1B64DA] text-[13px] font-bold">실제 지도에서 위치 열기</a>
            </div>}
          </>
        )}
      </main>

      <footer className="sticky bottom-0 w-full shrink-0 border-t border-[#E5E8EB] bg-white px-4 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))] box-border">
        <div  className="w-full box-border">
          <div  className="mb-2 flex flex-nowrap gap-2 overflow-x-auto whitespace-nowrap pr-2 [scrollbar-width:none]">
            {QUICK_MESSAGES.map((message) => (
              <button
                key={message}
                type="button"
                onClick={() => void handleSend(message)}
                disabled={conversationLocked || sendMutation.isPending || sendCooldown || !conversation.conversationToken}
                className="flex min-h-9 shrink-0 items-center rounded-full bg-white px-3.5 py-1.5 text-[13px] font-medium leading-4 text-[#191F28] transition-colors hover:bg-[#F8FAFC] disabled:opacity-50"
              >
                {message}
              </button>
            ))}
          </div>

          <div  className="flex items-end gap-2">
            <button
              type="button"
              onClick={shareLocation}
              disabled={conversationLocked || !conversation.conversationToken || locationState === "requesting" || locationState === "saved"}
              aria-label="위치 공유" title="현재 발견 위치 공유"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#F2F4F6] text-[#6B7684] transition-colors hover:bg-[#E5E8EB] disabled:opacity-60"
            >
              {locationState === "requesting" ? (
                <Loader2 className="h-[18px] w-[18px] animate-spin" />
              ) : locationState === "saved" ? (
                <Check className="h-[18px] w-[18px] text-[#3182F6]" />
              ) : (
                <MapPin className="h-[18px] w-[18px]" />
              )}
            </button>

            <div className="flex min-h-11 min-w-0 flex-1 items-end rounded-full bg-[#F1F5F9] px-4 py-1.5 transition-colors focus-within:border-[#3182F6]">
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
                
               className="w-full text-base box-border"/>
            </div>

            <button
              type="button"
              aria-label="메시지 보내기"
              onClick={() => void handleSend()}
              disabled={conversationLocked || sendMutation.isPending || sendCooldown || !draft.trim() || !conversation.conversationToken}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#3182F6] text-white transition-colors hover:bg-[#1B64DA] disabled:cursor-not-allowed disabled:bg-[#A9C9F8]"
            >
              {sendMutation.isPending ? <Loader2 className="h-[18px] w-[18px] animate-spin" /> : <Send className="h-[18px] w-[18px]" />}
            </button>
          </div>

          {!conversationLocked && locationMessage && (
            <p className="mt-2 px-1 text-[13px] leading-5 text-[#6B7684]" role="status">
              {locationMessage}
            </p>
          )}
          {!conversationLocked && !isOwnerPreview && locationState === "denied" && <div ><p  className="text-[13px]">위치 권한이 차단되어 있어요. 발견 장소를 직접 입력해 주시면 소유자에게 전달됩니다</p><input value={manualLocation} onChange={event=>setManualLocation(event.target.value.slice(0,200))} maxLength={200} placeholder="예: 서울역 2층 대합실 안내데스크"  className="w-full text-base box-border"/><button type="button" disabled={conversationLocked || !manualLocation.trim()||manualLocationSending} onClick={()=>{const place=manualLocation.trim();if(!place)return;setManualLocationSending(true);void handleSend("발견 장소: "+place).then(sentMessage=>{if(sentMessage)setManualLocation("")}).finally(()=>setManualLocationSending(false))}}  className="w-full bg-[#F2F4F6] text-[#1B64DA] text-[13px] font-bold">{manualLocationSending?"전달 중...":"발견 장소 전달하기"}</button></div>}

          {sendMutation.isError && (
            <div className="mt-2 flex items-center justify-between gap-3 rounded-xl bg-[#FFEBEE] px-3 py-2.5" role="alert">
              <p className="min-w-0 text-[13px] leading-5 text-[#F04452]">
                메시지를 보내지 못했습니다. 입력 내용은 유지됩니다.
              </p>
              <button
                type="button"
                onClick={() => void handleSend()}
                disabled={conversationLocked || sendMutation.isPending || sendCooldown || !draft.trim()}
                className="min-h-9 shrink-0 text-[13px] font-bold text-[#F04452] underline underline-offset-2 disabled:opacity-50"
              >
                재시도
              </button>
            </div>
          )}

          {sent && (
            <div className="mt-2 flex items-center gap-2 px-1 text-[13px] text-[#3182F6]" aria-live="polite">
              <CheckCircle2 className="h-4 w-4" />
              메시지가 주인에게 전송되었습니다.
            </div>
          )}
          {draft.length >= 800 && <p className="mt-1 px-1 text-right text-[13px] tabular-nums text-[#6B7684]">{draft.length}/{MAX_MESSAGE_LENGTH}</p>}
          {!isOwnerPreview && <p  className="text-center">위치 정보는 분실물 회수 목적으로만 소유자에게 전달됩니다</p>}
          
        </div>
      </footer>
    </PageFrame>
  )
}
