import { useEffect, useRef, useState } from "react"
import { Link } from "wouter"
import { ArrowLeft, CheckCheck, Clock, MessageCircle, Send, UserRound } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { PageHeader } from "@/components/ui/page-header"
import { useToast } from "@/hooks/use-toast"
import { useOwnerMessageConversations, useOwnerMessages, useSendOwnerMessage, useMarkOwnerConversationRead, useMarkAllOwnerMessagesRead } from "@/hooks/use-items"
import { MAX_MESSAGE_LENGTH } from "@/lib/messages"
import type { Message } from "@/types"

function formatMessageDate(dateString: string) {
  return new Date(dateString).toLocaleString("ko-KR", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })
}

function MessageBubble({ message }: { message: Message }) {
  const isOwner = message.senderType === "owner"
  return (
    <div className={`flex ${isOwner ? "justify-end" : "justify-start"}`}>
      <div className={`flex max-w-[86%] flex-col gap-1 ${isOwner ? "items-end" : "items-start"}`}>
        <div className="flex items-center gap-1.5 px-1 text-[11px] font-medium text-muted-foreground">
          {!isOwner && <UserRound className="h-3 w-3" />}
          <span>{isOwner ? "나" : "습득자"}</span><span className="text-muted-foreground/60">·</span><span>{formatMessageDate(message.createdAt)}</span>
        </div>
        <div className={`break-words whitespace-pre-wrap px-4 py-3 text-sm leading-relaxed shadow-sm ${isOwner ? "rounded-2xl rounded-br-md bg-primary text-primary-foreground" : "rounded-2xl rounded-bl-md border border-primary/10 bg-primary/10 text-foreground"}`}>
          {message.message}
        </div>
      </div>
    </div>
  )
}

function ConversationPanel({ conversationId, itemName, onBack }: { conversationId: string; itemName: string; onBack?: () => void }) {
  const { toast } = useToast()
  const [draft, setDraft] = useState("")
  const { data: ownerMessages, isLoading, isError } = useOwnerMessages(conversationId)
  const messages = ownerMessages ?? []
  const sendMutation = useSendOwnerMessage(conversationId)
  const markConversationReadMutation = useMarkOwnerConversationRead()
  const messageListRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const stickToBottomRef = useRef(true)
  const hasLoadedMessagesRef = useRef(false)
  const hasMarkedReadRef = useRef(false)

  useEffect(() => {
    setDraft("")
    hasLoadedMessagesRef.current = false
    hasMarkedReadRef.current = false
    stickToBottomRef.current = true
  }, [conversationId])

  useEffect(() => {
    const textarea = textareaRef.current
    if (!textarea) return
    textarea.style.height = "auto"
    textarea.style.height = `${Math.min(textarea.scrollHeight, 144)}px`
  }, [draft])

  useEffect(() => {
    if (isLoading || isError || hasMarkedReadRef.current || !messages.length) return
    const hasUnreadFinderMessage = messages.some((message) => message.senderType === "finder" && !message.readAt)
    if (!hasUnreadFinderMessage) {
      hasMarkedReadRef.current = true
      return
    }
    hasMarkedReadRef.current = true
    void markConversationReadMutation.mutateAsync(conversationId).catch(() => {
      hasMarkedReadRef.current = false
      toast({ title: "읽음 상태를 저장하지 못했습니다.", description: "잠시 후 다시 시도해주세요.", variant: "destructive" })
    })
  }, [conversationId, isError, isLoading, markConversationReadMutation.mutateAsync, messages, toast])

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
    requestAnimationFrame(() => { element.scrollTop = element.scrollHeight })
  }, [messages, isLoading])

  const handleSend = async () => {
    try { await sendMutation.mutateAsync(draft); setDraft("") }
    catch (error) { toast({ title: "메시지를 보내지 못했습니다.", description: error instanceof Error ? error.message : "잠시 후 다시 시도해주세요.", variant: "destructive" }) }
  }

  return (
    <Card className="flex h-[calc(100dvh-11rem)] min-h-[25rem] flex-col overflow-hidden md:h-[min(62vh,38rem)] md:min-h-[30rem]">
      <CardHeader className="shrink-0 border-b border-border px-4 py-3 md:px-5 md:py-4">
        {onBack && <button type="button" onClick={onBack} className="mb-3 inline-flex w-fit items-center gap-1.5 rounded-lg px-1 py-1 text-sm font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground md:hidden"><ArrowLeft className="h-4 w-4" />메시지</button>}
        <CardTitle className="flex min-w-0 items-center gap-2 text-base md:text-lg"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><MessageCircle className="h-4 w-4" /></span><span className="truncate">{itemName}</span></CardTitle>
      </CardHeader>
      <CardContent className="flex min-h-0 flex-1 flex-col gap-3 p-3 md:gap-4 md:p-5">
        <div ref={messageListRef} onScroll={handleMessageScroll} className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain rounded-2xl bg-muted/35 px-3 py-4 touch-pan-y md:px-4">
          {isLoading ? <div className="space-y-4"><Skeleton className="h-16 w-3/4 rounded-2xl" /><Skeleton className="ml-auto h-16 w-3/4 rounded-2xl" /><Skeleton className="h-12 w-1/2 rounded-2xl" /></div> : isError ? <p className="rounded-2xl bg-destructive/10 p-4 text-sm text-destructive">대화 내용을 불러오지 못했습니다. 잠시 후 다시 시도해주세요.</p> : messages.length === 0 ? <div className="flex h-full min-h-40 flex-col items-center justify-center gap-2 text-center"><MessageCircle className="h-8 w-8 text-muted-foreground/45" /><p className="text-sm text-muted-foreground">아직 메시지가 없습니다.</p></div> : messages.map((message) => <MessageBubble key={message.id} message={message} />)}
        </div>
        <div className="shrink-0 space-y-2 border-t border-border pt-3 md:pt-3">
          <Textarea ref={textareaRef} value={draft} maxLength={MAX_MESSAGE_LENGTH} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); if (draft.trim() && !sendMutation.isPending) void handleSend() } }} placeholder="습득자에게 메시지를 입력하세요." aria-label="답장 메시지" disabled={sendMutation.isPending} className="min-h-[76px] max-h-36 overflow-y-auto rounded-2xl px-3.5 py-3 md:min-h-[80px]" />
          <div className="flex items-center justify-between gap-3"><span className="text-xs tabular-nums text-muted-foreground">{draft.length}/{MAX_MESSAGE_LENGTH}</span><Button size="sm" onClick={handleSend} disabled={sendMutation.isPending || !draft.trim()} className="min-h-10 gap-1.5 rounded-xl px-3.5"><Send className="h-3.5 w-3.5" />{sendMutation.isPending ? "보내는 중..." : "보내기"}</Button></div>
        </div>
      </CardContent>
    </Card>
  )
}

export default function DashboardMessagesPage() {
  const { toast } = useToast()
  const { data: conversations = [], isLoading, isError } = useOwnerMessageConversations()
  const [selectedConversationId, setSelectedConversationId] = useState<string>()
  const [isDesktop, setIsDesktop] = useState(() => typeof window !== "undefined" && window.matchMedia("(min-width: 768px)").matches)
  const selectedConversation = conversations.find((conversation) => conversation.conversationId === selectedConversationId)
  const sortedConversations = [...conversations].sort((left, right) => new Date(right.latestMessageAt).getTime() - new Date(left.latestMessageAt).getTime() || right.conversationId.localeCompare(left.conversationId))
  const unreadCount = sortedConversations.reduce((total, conversation) => total + Math.max(0, conversation.unreadCount || 0), 0)
  const markAllReadMutation = useMarkAllOwnerMessagesRead()

  useEffect(() => {
    const mediaQuery = window.matchMedia("(min-width: 768px)")
    const handleMediaChange = () => setIsDesktop(mediaQuery.matches)
    handleMediaChange(); mediaQuery.addEventListener?.("change", handleMediaChange)
    return () => mediaQuery.removeEventListener?.("change", handleMediaChange)
  }, [])

  useEffect(() => {
    if (isDesktop && !selectedConversationId && sortedConversations.length > 0) setSelectedConversationId(sortedConversations[0].conversationId)
    if (selectedConversationId && !selectedConversation) setSelectedConversationId(isDesktop ? sortedConversations[0]?.conversationId : undefined)
  }, [isDesktop, selectedConversation, selectedConversationId, sortedConversations])

  const showingMobileConversation = !isDesktop && !!selectedConversation
  const handleMarkAllRead = async () => {
    try { await markAllReadMutation.mutateAsync() }
    catch (error) { toast({ title: "읽음 상태를 변경하지 못했습니다.", description: error instanceof Error ? error.message : "잠시 후 다시 시도해주세요.", variant: "destructive" }) }
  }

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-7rem)] max-w-6xl flex-col gap-4 animate-fade-in md:gap-6">
      <PageHeader className={showingMobileConversation ? "hidden md:flex" : ""} title="메시지" description={`물품을 습득한 사람과 주고받은 메시지를 확인하세요.${unreadCount > 0 ? ` · 안 읽은 메시지 ${unreadCount}` : ""}`} actions={<div className="flex flex-wrap items-center justify-end gap-2"><Button type="button" variant="outline" size="sm" onClick={() => void handleMarkAllRead()} disabled={unreadCount === 0 || markAllReadMutation.isPending} className="min-h-9 gap-1.5 rounded-xl"><CheckCheck className="h-4 w-4" />{markAllReadMutation.isPending ? "처리 중..." : "모두 읽음"}</Button><Link href="/dashboard" className="inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-input bg-background px-3 text-sm font-semibold shadow-sm transition-colors hover:bg-muted"><ArrowLeft className="h-4 w-4" />대시보드</Link></div>} />
      {isError ? <Card><CardContent className="p-8 text-center text-sm text-destructive">메시지를 불러오지 못했습니다. 잠시 후 다시 시도해주세요.</CardContent></Card> : isLoading ? <div className="grid gap-6 md:grid-cols-[minmax(240px,0.8fr)_minmax(0,1.5fr)]"><Card className="p-4"><div className="space-y-3"><Skeleton className="h-16 w-full rounded-2xl" /><Skeleton className="h-16 w-full rounded-2xl" /><Skeleton className="h-16 w-full rounded-2xl" /></div></Card><Skeleton className="min-h-[480px] rounded-3xl" /></div> : conversations.length === 0 ? <Card><CardContent className="flex flex-col items-center gap-3 p-12 text-center"><div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary"><MessageCircle className="h-6 w-6" /></div><h2 className="font-bold">아직 메시지가 없습니다.</h2><p className="text-sm text-muted-foreground">등록한 물건의 QR 코드를 통해 습득자가 연락하면 이곳에 표시됩니다.</p></CardContent></Card> : (
        <div className="grid min-h-0 flex-1 gap-4 md:grid-cols-[minmax(240px,0.8fr)_minmax(0,1.5fr)] md:gap-6">
          <Card className={`flex h-full min-h-0 flex-col overflow-hidden ${showingMobileConversation ? "hidden md:flex" : "flex"}`}>
            <CardHeader className="shrink-0 border-b border-border px-4 py-3.5"><CardTitle className="flex items-center gap-2 text-base">대화 목록{unreadCount > 0 && <Badge variant="secondary" className="rounded-full px-2 py-0.5 text-[11px]">{unreadCount}</Badge>}</CardTitle></CardHeader>
            <CardContent className="min-h-0 flex-1 overflow-y-auto px-4 py-3 sm:px-5 sm:py-4">
              <div className="space-y-1.5">
                {sortedConversations.map((conversation) => {
                  const isSelected = conversation.conversationId === selectedConversationId
                  const hasUnread = conversation.unreadCount > 0
                  return <button key={conversation.conversationId} type="button" onClick={() => setSelectedConversationId(conversation.conversationId)} className={`block w-full rounded-2xl border p-3 text-left transition-all ${isSelected ? "border-primary/20 bg-primary/10 shadow-sm" : hasUnread ? "border-primary/10 bg-primary/[0.04] hover:bg-primary/[0.07]" : "border-transparent hover:bg-muted"}`}>
                    <div className="flex items-start justify-between gap-2"><span className={`min-w-0 truncate text-sm ${hasUnread ? "font-bold" : "font-semibold"}`}>{conversation.itemName}</span><span className="flex shrink-0 items-center gap-1 text-[11px] text-muted-foreground"><Clock className="h-3 w-3" />{formatMessageDate(conversation.latestMessageAt)}</span></div>
                    <div className="mt-1 flex items-center gap-2"><p className={`min-w-0 flex-1 truncate text-xs leading-5 ${hasUnread ? "font-medium text-foreground" : "text-muted-foreground"}`}>{conversation.latestSenderType === "finder" ? "습득자: " : "나: "}{conversation.latestMessage}</p>{hasUnread && <span aria-label={`안 읽은 메시지 ${conversation.unreadCount}개`} className="h-2 w-2 shrink-0 rounded-full bg-primary" />}</div>
                    {hasUnread && <Badge variant="secondary" className="mt-2 rounded-full px-2 py-0.5 text-[10px]">새 메시지 {conversation.unreadCount}</Badge>}
                  </button>
                })}
              </div>
            </CardContent>
          </Card>
          {selectedConversation && <ConversationPanel conversationId={selectedConversation.conversationId} itemName={selectedConversation.itemName} onBack={() => setSelectedConversationId(undefined)} />}
        </div>
      )}
    </div>
  )
}
