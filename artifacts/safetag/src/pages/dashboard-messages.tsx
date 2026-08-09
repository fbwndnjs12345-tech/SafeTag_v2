import { useEffect, useRef, useState } from "react"
import { Link } from "wouter"
import { ArrowLeft, Clock, MessageCircle, Send, UserRound } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/hooks/use-toast"
import {
  useOwnerMessageConversations,
  useOwnerMessages,
  useSendOwnerMessage,
} from "@/hooks/use-items"
import { MAX_MESSAGE_LENGTH } from "@/lib/messages"
import type { Message } from "@/types"

function formatMessageDate(dateString: string) {
  return new Date(dateString).toLocaleString("ko-KR", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  })
}

function MessageBubble({ message }: { message: Message }) {
  const isOwner = message.senderType === "owner"
  return (
    <div className={`flex ${isOwner ? "justify-end" : "justify-start"}`}>
      <div className={`max-w-[85%] space-y-1 ${isOwner ? "items-end" : "items-start"}`}>
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          {!isOwner && <UserRound className="h-3 w-3" />}
          <span>{isOwner ? "나" : "습득자"}</span>
        </div>
        <div
          className={`break-words whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-relaxed ${
            isOwner ? "rounded-br-md bg-primary text-primary-foreground" : "rounded-bl-md bg-muted"
          }`}
        >
          {message.message}
        </div>
        <p className="text-[11px] text-muted-foreground">{formatMessageDate(message.createdAt)}</p>
      </div>
    </div>
  )
}

function ConversationPanel({ conversationId, itemName }: { conversationId: string; itemName: string }) {
  const { toast } = useToast()
  const [draft, setDraft] = useState("")
  const { data: ownerMessages, isLoading, isError } = useOwnerMessages(conversationId)
  const messages = ownerMessages ?? []
  const sendMutation = useSendOwnerMessage(conversationId)
  const messageListRef = useRef<HTMLDivElement>(null)
  const stickToBottomRef = useRef(true)
  const hasLoadedMessagesRef = useRef(false)

  useEffect(() => {
    setDraft("")
    hasLoadedMessagesRef.current = false
    stickToBottomRef.current = true
  }, [conversationId])

  const handleMessageScroll = () => {
    const element = messageListRef.current
    if (!element) return
    stickToBottomRef.current = element.scrollHeight - element.scrollTop - element.clientHeight < 80
  }

  useEffect(() => {
    const element = messageListRef.current
    if (!element || isLoading || !messages.length) return
    const shouldScroll = !hasLoadedMessagesRef.current || stickToBottomRef.current
    hasLoadedMessagesRef.current = true
    if (!shouldScroll) return
    requestAnimationFrame(() => {
      element.scrollTop = element.scrollHeight
    })
  }, [messages, isLoading])

  const handleSend = async () => {
    try {
      await sendMutation.mutateAsync(draft)
      setDraft("")
    } catch (error) {
      toast({
        title: "메시지를 보내지 못했습니다.",
        description: error instanceof Error ? error.message : "잠시 후 다시 시도해주세요.",
        variant: "destructive",
      })
    }
  }

  return (
    <Card className="flex h-[min(72vh,44rem)] min-h-[32rem] flex-col overflow-hidden">
      <CardHeader className="border-b border-border">
        <CardTitle className="flex items-center gap-2 text-lg">
          <MessageCircle className="h-5 w-5 text-primary" />
          {itemName}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex min-h-0 flex-1 flex-col gap-5 p-5">
        <div
          ref={messageListRef}
          onScroll={handleMessageScroll}
          className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain touch-pan-y"
        >
          {isLoading ? (
            <div className="space-y-4">
              <Skeleton className="h-16 w-3/4 rounded-2xl" />
              <Skeleton className="ml-auto h-16 w-3/4 rounded-2xl" />
            </div>
          ) : isError ? (
            <p className="rounded-2xl bg-destructive/10 p-4 text-sm text-destructive">
              대화 내용을 불러오지 못했습니다. 잠시 후 다시 시도해주세요.
            </p>
          ) : messages.length === 0 ? (
            <div className="flex h-full min-h-40 flex-col items-center justify-center gap-3 text-center">
              <MessageCircle className="h-8 w-8 text-muted-foreground/50" />
              <p className="text-sm text-muted-foreground">아직 메시지가 없습니다.</p>
            </div>
          ) : (
            messages.map((message) => <MessageBubble key={message.id} message={message} />)
          )}
        </div>

        <div className="space-y-2 border-t border-border pt-4">
          <Textarea
            value={draft}
            maxLength={MAX_MESSAGE_LENGTH}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="습득자에게 메시지를 입력하세요."
            aria-label="답장 메시지"
            disabled={sendMutation.isPending}
          />
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-muted-foreground">
              {draft.length}/{MAX_MESSAGE_LENGTH}
            </span>
            <Button
              onClick={handleSend}
              disabled={sendMutation.isPending || !draft.trim()}
              className="gap-2"
            >
              <Send className="h-4 w-4" />
              {sendMutation.isPending ? "보내는 중..." : "보내기"}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

export default function DashboardMessagesPage() {
  const { data: conversations = [], isLoading, isError } = useOwnerMessageConversations()
  const [selectedConversationId, setSelectedConversationId] = useState<string>()
  const selectedConversation = conversations.find(
    (conversation) => conversation.conversationId === selectedConversationId,
  )

  useEffect(() => {
    if (!selectedConversationId && conversations.length > 0) {
      setSelectedConversationId(conversations[0].conversationId)
    }
    if (selectedConversationId && !selectedConversation) {
      setSelectedConversationId(conversations[0]?.conversationId)
    }
  }, [conversations, selectedConversation, selectedConversationId])

  return (
    <div className="mx-auto max-w-6xl space-y-6 animate-fade-in">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">습득자와 안전하게 연락하세요</p>
          <h1 className="mt-1 text-2xl font-extrabold md:text-3xl">메시지</h1>
        </div>
        <Link href="/dashboard">
          <Button variant="outline" size="sm" className="gap-2">
            <ArrowLeft className="h-4 w-4" />
            대시보드
          </Button>
        </Link>
      </div>

      {isError ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-destructive">
            메시지를 불러오지 못했습니다. 잠시 후 다시 시도해주세요.
          </CardContent>
        </Card>
      ) : isLoading ? (
        <div className="grid gap-6 lg:grid-cols-[minmax(240px,0.8fr)_minmax(0,1.5fr)]">
          <Card className="p-4">
            <div className="space-y-3">
              <Skeleton className="h-16 w-full rounded-2xl" />
              <Skeleton className="h-16 w-full rounded-2xl" />
            </div>
          </Card>
          <Skeleton className="min-h-[560px] rounded-3xl" />
        </div>
      ) : conversations.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 p-12 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <MessageCircle className="h-6 w-6" />
            </div>
            <h2 className="font-bold">아직 메시지가 없습니다.</h2>
            <p className="text-sm text-muted-foreground">
              등록한 물건의 QR 코드를 통해 습득자가 연락하면 이곳에 표시됩니다.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(240px,0.8fr)_minmax(0,1.5fr)]">
          <Card className="h-fit overflow-hidden">
            <CardHeader className="border-b border-border px-4 py-4">
              <CardTitle className="text-base">대화 목록</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 p-2">
              {conversations.map((conversation) => {
                const isSelected = conversation.conversationId === selectedConversationId
                return (
                  <button
                    key={conversation.itemId}
                    type="button"
                    onClick={() => setSelectedConversationId(conversation.conversationId)}
                    className={`w-full rounded-2xl p-3 text-left transition-colors ${
                      isSelected ? "bg-primary/10" : "hover:bg-muted"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="truncate text-sm font-semibold">{conversation.itemName}</span>
                      <span className="shrink-0 text-[11px] text-muted-foreground">
                        <Clock className="mr-1 inline h-3 w-3" />
                        {formatMessageDate(conversation.latestMessageAt)}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-xs text-muted-foreground">
                      {conversation.latestSenderType === "finder" ? "습득자: " : "나: "}
                      {conversation.latestMessage}
                    </p>
                  </button>
                )
              })}
            </CardContent>
          </Card>

          {selectedConversation && (
            <ConversationPanel
              conversationId={selectedConversation.conversationId}
              itemName={selectedConversation.itemName}
            />
          )}
        </div>
      )}
    </div>
  )
}