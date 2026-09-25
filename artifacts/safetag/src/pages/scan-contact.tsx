import { useEffect, useRef, useState } from "react"
import { ArrowLeft, CheckCircle2, Loader2, MessageCircle } from "lucide-react"
import { Link, useParams } from "wouter"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import {
  useFinderConversationToken,
  usePublicItem,
  usePublicMessages,
  useSendFinderMessage,
} from "@/hooks/use-items"
import { MAX_MESSAGE_LENGTH } from "@/lib/messages"
import type { Message } from "@/types"
import { SafeTagLogo } from "@/components/ui/safetag-logo"

function InvalidQrState() {
  return (
    <Card className="w-full max-w-md rounded-3xl shadow-soft-lg">
      <CardContent className="flex flex-col items-center gap-4 p-10 text-center">
        <SafeTagLogo className="h-16 w-16 rounded-3xl bg-background p-1 shadow-sm" />
        <h1 className="text-lg font-bold leading-relaxed">
          이 QR 코드는 존재하지 않거나
          <br />
          비활성화되었습니다.
        </h1>
        <p className="text-sm text-muted-foreground">
          QR코드를 다시 확인하거나 물건 주인에게 문의해주세요.
        </p>
        <Link
          href="/landing"
          className="mt-2 inline-flex h-9 items-center justify-center rounded-xl border border-input bg-background px-3 text-sm font-semibold shadow-sm transition-colors hover:bg-muted"
        >
          SafeTag 알아보기
        </Link>
      </CardContent>
    </Card>
  )
}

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
    <div className={`flex ${isOwner ? "justify-end" : "justify-start"}`}>
      <div className={`flex max-w-[90%] flex-col gap-1 ${isOwner ? "items-end" : "items-start"}`}>
        <div className="flex items-center gap-1.5 px-1 text-[11px] font-medium text-muted-foreground">
          <span>{isOwner ? "주인" : "나"}</span>
          <span className="text-muted-foreground/60">·</span>
          <span>{formatMessageDate(message.createdAt)}</span>
        </div>
        <p
          className={`break-words whitespace-pre-wrap px-3.5 py-2.5 text-left text-sm leading-relaxed shadow-sm ${
            isOwner
              ? "rounded-2xl rounded-br-md bg-primary text-primary-foreground"
              : "rounded-2xl rounded-bl-md border border-primary/10 bg-background text-foreground"
          }`}
        >
          {message.message}
        </p>
      </div>
    </div>
  )
}

export default function ScanContactPage() {
  const { qrToken } = useParams<{ qrToken: string }>()
  const { data: item, isLoading: itemLoading, isError: itemError } = usePublicItem(qrToken)
  const conversation = useFinderConversationToken(qrToken, !!qrToken && !!item && !itemLoading && !itemError)
  const { data: publicMessages, isLoading: messagesLoading, isError: messagesError } = usePublicMessages(
    qrToken,
    conversation.conversationToken,
  )
  const messages = publicMessages ?? []
  const sendMutation = useSendFinderMessage(qrToken, conversation.conversationToken)
  const [draft, setDraft] = useState("")
  const [sent, setSent] = useState(false)
  const messageListRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const stickToBottomRef = useRef(true)
  const hasLoadedMessagesRef = useRef(false)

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
    textarea.style.height = `${Math.min(textarea.scrollHeight, 144)}px`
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

  if (itemLoading) {
    return (
      <div className="min-h-[100dvh] bg-muted/40">
        <div className="flex items-center justify-center gap-2 py-5">
          <SafeTagLogo className="h-8 w-8 rounded-xl bg-background p-1 shadow-sm" />
          <span className="text-lg font-bold tracking-tight">SafeTag</span>
        </div>
        <div className="flex justify-center px-4 pb-10">
          <Card className="w-full max-w-md rounded-3xl p-6">
            <Skeleton className="mb-5 h-6 w-40" />
            <Skeleton className="mb-5 h-24 w-full rounded-2xl" />
            <Skeleton className="h-12 w-full rounded-2xl" />
          </Card>
        </div>
      </div>
    )
  }

  if (itemError || !item) {
    return (
      <div className="min-h-[100dvh] bg-muted/40">
        <div className="flex items-center justify-center gap-2 py-5">
          <SafeTagLogo className="h-8 w-8 rounded-xl bg-background p-1 shadow-sm" />
          <span className="text-lg font-bold tracking-tight">SafeTag</span>
        </div>
        <div className="flex items-center justify-center px-4 pb-10">
          <InvalidQrState />
        </div>
      </div>
    )
  }

  const handleSend = async () => {
    try {
      await sendMutation.mutateAsync(draft)
      setDraft("")
      setSent(true)
    } catch {
      // The mutation error is shown inline below without exposing raw database errors.
    }
  }

  return (
    <div className="min-h-[100dvh] bg-muted/40">
      <div className="flex items-center justify-center gap-2 py-4 md:py-5">
        <SafeTagLogo className="h-8 w-8 rounded-xl bg-background p-1 shadow-sm" />
        <span className="text-lg font-bold tracking-tight">SafeTag</span>
      </div>

      <main className="mx-auto w-full max-w-md space-y-3 px-4 pb-6 md:space-y-4 md:pb-10">
        <Link
          href={`/scan/${qrToken}`}
          className="inline-flex h-9 items-center justify-center gap-2 rounded-xl px-2 text-sm font-semibold text-muted-foreground transition-colors hover:bg-background/70 hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          물건 정보로 돌아가기
        </Link>

        <Card className="rounded-3xl shadow-soft-lg">
          <CardContent className="space-y-4 p-4 md:space-y-5 md:p-6">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <MessageCircle className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">발견한 물건</p>
                <h1 className="truncate text-lg font-bold">{item.name}</h1>
              </div>
            </div>

            <div>
              <h2 className="text-xl font-extrabold">주인에게 연락하기</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                이 물건을 발견하셨다면 주인에게 메시지를 보내주세요.
                <br />
                로그인 없이 안전하게 전달됩니다.
              </p>
            </div>

            <div
              ref={messageListRef}
              onScroll={handleMessageScroll}
              className="h-[min(40dvh,24rem)] min-h-[7rem] shrink-0 space-y-3 overflow-y-auto overscroll-contain rounded-2xl bg-muted/50 p-3.5 touch-pan-y md:p-4"
            >
              {conversation.isStarting || messagesLoading ? (
                <div className="space-y-3">
                  <Skeleton className="h-14 w-3/4 rounded-2xl" />
                  <Skeleton className="ml-auto h-14 w-3/4 rounded-2xl" />
                </div>
              ) : conversation.startError || messagesError ? (
                <p className="rounded-2xl bg-destructive/10 p-4 text-sm text-destructive">
                  대화를 불러오지 못했습니다. 잠시 후 다시 시도해주세요.
                </p>
              ) : messages.length > 0 ? (
                messages.map((message) => <FinderMessageBubble key={message.id} message={message} />)
              ) : (
                <div className="flex h-full min-h-24 items-center justify-center text-center text-sm text-muted-foreground">
                  첫 메시지를 보내 대화를 시작해보세요.
                </div>
              )}
            </div>

            {sendMutation.isError && (
              <p className="rounded-2xl bg-destructive/10 p-4 text-sm text-destructive">
                {sendMutation.error instanceof Error
                  ? sendMutation.error.message
                  : "메시지를 보내지 못했습니다. 잠시 후 다시 시도해주세요."}
              </p>
            )}

            <div className="border-t border-border pt-3 md:pt-4">
              <div className="rounded-[1.35rem] border border-input bg-background p-2 shadow-sm transition-colors focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/10">
                <div className="flex items-end gap-2">
                  <Textarea
                    ref={textareaRef}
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
                    if (draft.trim() && !sendMutation.isPending && conversation.conversationToken) {
                      void handleSend()
                    }
                  }
                }}
                placeholder="주인에게 메시지를 입력하세요."
                aria-label="주인에게 보낼 메시지"
                disabled={sendMutation.isPending}
                    className="min-h-11 max-h-32 flex-1 resize-none border-0 bg-transparent px-2.5 py-2 text-sm shadow-none focus-visible:ring-0"
                  />
                  <Button
                    size="icon"
                    aria-label="메시지 보내기"
                    onClick={handleSend}
                    disabled={sendMutation.isPending || !draft.trim() || !conversation.conversationToken}
                    className="h-10 w-10 shrink-0 rounded-full"
                  >
                    {sendMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <MessageCircle className="h-4 w-4" />}
                  </Button>
                </div>
                <div className="flex items-center justify-between px-2.5 pt-1">
                  <span className="text-[11px] tabular-nums text-muted-foreground">{draft.length}/{MAX_MESSAGE_LENGTH}</span>
                  <span className="text-[11px] text-muted-foreground">Enter로 보내기</span>
                </div>
              </div>
            </div>

            <div className="min-h-[3.75rem]" aria-live="polite">
              {sent && (
                <div className="flex items-start gap-3 rounded-2xl bg-success/10 p-3.5 text-sm text-success">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <p className="font-semibold">메시지가 전송되었습니다.</p>
                    <p className="mt-1 text-success/80">주인이 확인하면 답변을 보낼 수 있습니다.</p>
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <p className="text-center text-xs text-muted-foreground">
          SafeTag는 개인정보를 공개하지 않고 안전하게 연결해드립니다.
        </p>
      </main>
    </div>
  )
}
