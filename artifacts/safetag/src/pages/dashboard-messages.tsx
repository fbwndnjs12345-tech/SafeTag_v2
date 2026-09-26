import { useEffect, useState } from "react"
import { ArrowLeft, CheckCheck, MessageCircle, Package, Search, Send, UserRound } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { PageHeader } from "@/components/ui/page-header"
import { useToast } from "@/hooks/use-toast"
import { useOwnerMessageConversations, useOwnerMessages, useSendOwnerMessage } from "@/hooks/use-items"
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

function formatConversationDate(dateString: string) {
  const date = new Date(dateString)
  const now = new Date()
  if (date.toDateString() === now.toDateString()) {
    return date.toLocaleTimeString("ko-KR", { hour: "numeric", minute: "2-digit" })
  }
  return date.toLocaleDateString("ko-KR", { month: "numeric", day: "numeric" })
}

function formatMessageDay(dateString: string) {
  const date = new Date(dateString)
  const today = new Date()
  const yesterday = new Date()
  yesterday.setDate(today.getDate() - 1)
  if (date.toDateString() === today.toDateString()) return "오늘"
  if (date.toDateString() === yesterday.toDateString()) return "어제"
  return date.toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric", weekday: "short" })
}

function isSameMessageDay(left: string, right: string) {
  return new Date(left).toDateString() === new Date(right).toDateString()
}

function MessageBubble({ message }: { message: Message }) {
  const isOwner = message.senderType === "owner"

  return (
    <div className={`flex ${isOwner ? "justify-end" : "justify-start"}`}>
      <div className={`flex max-w-[min(88%,42rem)] flex-col gap-1 ${isOwner ? "items-end" : "items-start"}`}>
        {!isOwner && (
          <div className="flex items-center gap-2 px-1 text-xs font-semibold text-foreground/70">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <UserRound className="h-3 w-3" />
            </span>
            <span>습득자</span>
          </div>
        )}
        <div className={`break-words whitespace-pre-wrap text-[15px] leading-7 shadow-sm ${
          isOwner
            ? "rounded-2xl rounded-br-md bg-primary px-4 py-3 text-primary-foreground"
            : "rounded-2xl rounded-bl-md border border-border/70 bg-background px-4 py-3 text-foreground"
        }`}>
          {message.message}
        </div>
        <div className={`flex items-center gap-1.5 px-1 text-[11px] text-muted-foreground ${isOwner ? "flex-row-reverse" : ""}`}>
          <span>{formatMessageDate(message.createdAt)}</span>
          {isOwner && <CheckCheck className="h-3.5 w-3.5 text-primary" aria-label="전송됨" />}
        </div>
      </div>
    </div>
  )
}

function ConversationPanel({
  conversationId,
  itemName,
  onBack,
}: {
  conversationId: string
  itemName: string
  onBack?: () => void
}) {
  const { toast } = useToast()
  const [draft, setDraft] = useState("")
  const { data: ownerMessages, isLoading, isError } = useOwnerMessages(conversationId)
  const messages = ownerMessages ?? []
  const sendMutation = useSendOwnerMessage(conversationId)
  const [textareaRef, setTextareaRef] = useState<HTMLTextAreaElement | null>(null)

  useEffect(() => {
    setDraft("")
  }, [conversationId])

  useEffect(() => {
    const textarea = textareaRef
    if (!textarea) return
    textarea.style.height = "auto"
    textarea.style.height = `${Math.min(textarea.scrollHeight, 144)}px`
  }, [draft, textareaRef])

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
    <Card className="flex flex-col overflow-hidden rounded-3xl border-border/70 shadow-sm">
      <CardHeader className="shrink-0 border-b border-border/70 bg-background/95 px-4 py-3.5 backdrop-blur md:px-6 md:py-4">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="mb-3 inline-flex w-fit items-center gap-1.5 rounded-lg px-1 py-1 text-sm font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground md:hidden"
          >
            <ArrowLeft className="h-4 w-4" />
            메시지
          </button>
        )}
        <CardTitle className="flex min-w-0 items-center gap-3 text-base md:text-lg">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <MessageCircle className="h-4 w-4" />
          </span>
          <span className="min-w-0 truncate">{itemName}</span>
        </CardTitle>
      </CardHeader>

      <CardContent className="flex flex-col gap-3 p-2.5 md:gap-4 md:p-4">
        <div
          className="rounded-2xl bg-muted/25 px-3 py-5 md:px-6 md:py-6"
        >
          {isLoading ? (
            <div className="space-y-5">
              <Skeleton className="h-20 w-[78%] rounded-2xl" />
              <Skeleton className="ml-auto h-16 w-[68%] rounded-2xl" />
              <Skeleton className="h-14 w-[55%] rounded-2xl" />
            </div>
          ) : isError ? (
            <p className="rounded-2xl bg-destructive/10 p-4 text-sm text-destructive">
              대화 내용을 불러오지 못했습니다. 잠시 후 다시 시도해주세요.
            </p>
          ) : messages.length === 0 ? (
            <div className="flex h-full min-h-40 flex-col items-center justify-center gap-2 text-center">
              <MessageCircle className="h-8 w-8 text-muted-foreground/45" />
              <p className="text-sm font-medium">아직 메시지가 없습니다.</p>
              <p className="max-w-xs text-xs leading-5 text-muted-foreground">습득자가 메시지를 보내면 이곳에서 대화를 확인할 수 있습니다.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {messages.map((message, index) => {
                const previous = messages[index - 1]
                const showDay = !previous || !isSameMessageDay(previous.createdAt, message.createdAt)
                return (
                  <div key={message.id} className={index > 0 ? "mt-5" : ""}>
                    {showDay && (
                      <div className="mb-4 flex items-center gap-3 py-1">
                        <div className="h-px flex-1 bg-border/70" />
                        <span className="shrink-0 rounded-full border border-border/70 bg-background px-3 py-1 text-[11px] font-medium text-muted-foreground shadow-sm">
                          {formatMessageDay(message.createdAt)}
                        </span>
                        <div className="h-px flex-1 bg-border/70" />
                      </div>
                    )}
                    <MessageBubble message={message} />
                  </div>
                )
              })}
            </div>
          )}
        </div>

        <div className="shrink-0 pt-1 md:pt-2">
          <div className="rounded-2xl border border-input bg-background p-2 shadow-sm transition-colors focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/10">
            <div className="flex items-end gap-2">
              <Textarea
                ref={setTextareaRef}
                value={draft}
                maxLength={MAX_MESSAGE_LENGTH}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                    event.preventDefault()
                    if (draft.trim() && !sendMutation.isPending) void handleSend()
                  }
                }}
                placeholder="습득자에게 메시지를 입력하세요."
                aria-label="답장 메시지"
                disabled={sendMutation.isPending}
                className="min-h-11 max-h-32 flex-1 resize-none border-0 bg-transparent px-2.5 py-2 text-sm shadow-none focus-visible:ring-0"
              />
              <Button
                size="icon"
                aria-label="메시지 보내기"
                onClick={handleSend}
                disabled={sendMutation.isPending || !draft.trim()}
                className="h-10 w-10 shrink-0 rounded-full"
              >
                <Send className="h-4 w-4" />
              </Button>
            </div>
            <div className="flex items-center justify-between px-2.5 pt-1">
              <span className="text-[11px] tabular-nums text-muted-foreground">{draft.length}/{MAX_MESSAGE_LENGTH}</span>
              <span className="text-[11px] text-muted-foreground">Enter 전송 · Shift+Enter 줄바꿈</span>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

export default function DashboardMessagesPage() {
  const { data: conversations = [], isLoading, isError } = useOwnerMessageConversations()
  const [selectedItemId, setSelectedItemId] = useState<string>()
  const [selectedConversationId, setSelectedConversationId] = useState<string>()
  const [conversationSearch, setConversationSearch] = useState("")
  const [isDesktop, setIsDesktop] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(min-width: 768px)").matches,
  )

  const sortedConversations = [...conversations].sort(
    (left, right) =>
      new Date(right.latestMessageAt).getTime() - new Date(left.latestMessageAt).getTime() ||
      right.conversationId.localeCompare(left.conversationId),
  )

  const filteredConversations = sortedConversations.filter((conversation) => {
    const query = conversationSearch.trim().toLowerCase()
    if (!query) return true
    return conversation.itemName.toLowerCase().includes(query) || conversation.latestMessage.toLowerCase().includes(query)
  })

  const itemGroups = Array.from(
    filteredConversations.reduce((groups, conversation) => {
      const existing = groups.get(conversation.itemId)
      if (existing) {
        existing.conversations.push(conversation)
      } else {
        groups.set(conversation.itemId, {
          itemId: conversation.itemId,
          itemName: conversation.itemName,
          conversations: [conversation],
        })
      }
      return groups
    }, new Map<string, { itemId: string; itemName: string; conversations: typeof filteredConversations }>())
      .values(),
  )

  const selectedItem = itemGroups.find((item) => item.itemId === selectedItemId)
  const selectedConversation = conversations.find(
    (conversation) => conversation.conversationId === selectedConversationId,
  )

  useEffect(() => {
    const mediaQuery = window.matchMedia("(min-width: 768px)")
    const handleMediaChange = () => setIsDesktop(mediaQuery.matches)
    handleMediaChange()
    mediaQuery.addEventListener?.("change", handleMediaChange)
    return () => mediaQuery.removeEventListener?.("change", handleMediaChange)
  }, [])

  useEffect(() => {
    if (isDesktop && !selectedConversationId && sortedConversations.length > 0) {
      setSelectedConversationId(sortedConversations[0].conversationId)
    }
    if (selectedConversationId && !selectedConversation) {
      setSelectedConversationId(isDesktop ? sortedConversations[0]?.conversationId : undefined)
    }
  }, [isDesktop, selectedConversation, selectedConversationId, sortedConversations])

  const showingMobileConversation = !isDesktop && !!selectedConversation

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-7rem)] max-w-6xl flex-col gap-4 animate-fade-in md:gap-6">
      <PageHeader
        className={showingMobileConversation ? "hidden md:flex" : ""}
        title="메시지"
        description="물품을 습득한 사람과 주고받은 메시지를 확인하세요."

      />

      {isError ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-destructive">
            메시지를 불러오지 못했습니다. 잠시 후 다시 시도해주세요.
          </CardContent>
        </Card>
      ) : isLoading ? (
        <div className="grid gap-6 md:grid-cols-[minmax(280px,0.78fr)_minmax(0,1.6fr)]">
          <Card className="rounded-3xl p-4">
            <div className="space-y-3">
              <Skeleton className="h-16 w-full rounded-2xl" />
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
        <div className="grid min-h-0 flex-1 gap-4 md:grid-cols-[minmax(280px,0.78fr)_minmax(0,1.6fr)] md:gap-5">
          <Card className={`h-fit overflow-hidden rounded-3xl border-border/70 shadow-sm ${showingMobileConversation ? "hidden md:block" : "block"}`}>
            <CardHeader className="border-b border-border/70 px-4 py-4 md:px-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <CardTitle className="text-base">대화</CardTitle>
                  <p className="mt-1 text-xs text-muted-foreground">{sortedConversations.length}개의 대화</p>
                </div>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                  <MessageCircle className="h-4 w-4" />
                </div>
              </div>
              <div className="relative mt-3">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  value={conversationSearch}
                  onChange={(event) => setConversationSearch(event.target.value)}
                  placeholder="물품명 또는 메시지 검색"
                  aria-label="대화 검색"
                  className="h-10 w-full rounded-xl border border-input bg-muted/30 pl-9 pr-3 text-sm outline-none transition focus:border-primary/50 focus:bg-background focus:ring-2 focus:ring-primary/10"
                />
              </div>
            </CardHeader>
            <CardContent className="p-2.5 md:p-3">
              <div className="space-y-1.5 pr-1">
                {filteredConversations.length === 0 ? (
                  <div className="flex flex-col items-center justify-center gap-2 px-4 py-10 text-center">
                    <Search className="h-6 w-6 text-muted-foreground/50" />
                    <p className="text-sm font-medium">검색 결과가 없습니다.</p>
                    <p className="text-xs text-muted-foreground">다른 검색어를 입력해보세요.</p>
                  </div>
                ) : (
                  filteredConversations.map((conversation) => {
                    const isSelected = conversation.conversationId === selectedConversationId
                    return (
                      <button
                        key={conversation.conversationId}
                        type="button"
                        onClick={() => setSelectedConversationId(conversation.conversationId)}
                        className={`group w-full rounded-2xl border px-3.5 py-3 text-left transition-all duration-200 ${
                          isSelected
                            ? "border-primary/20 bg-primary/5 shadow-sm"
                            : "border-transparent hover:border-border/70 hover:bg-muted/55"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                            isSelected ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"
                          }`}>
                            <Package className="h-4 w-4" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center justify-between gap-2">
                              <span className={`truncate text-sm ${isSelected ? "font-bold" : "font-semibold"}`}>
                                {conversation.itemName}
                              </span>
                              <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">
                                {formatConversationDate(conversation.latestMessageAt)}
                              </span>
                            </span>
                            <span className="mt-1 flex min-w-0 items-center gap-1.5 text-xs leading-5 text-muted-foreground">
                              <span className="shrink-0 font-semibold text-foreground/70">습득자 #{conversationNumberById.get(conversation.conversationId) ?? 1}</span>
                              <span className="text-muted-foreground/50">·</span>
                              <span className="truncate">
                              <span className="font-medium text-foreground/70">
                                {conversation.latestSenderType === "finder" ? "습득자" : "나"}:
                              </span>{" "}
                              {conversation.latestMessage}
                              </span>
                            </span>
                          </span>
                        </div>
                      </button>
                    )
                  })
                )}
              </div>
            </CardContent>
          </Card>

          {selectedConversation && (
            <ConversationPanel
              conversationId={selectedConversation.conversationId}
              itemName={selectedConversation.itemName}
              onBack={() => setSelectedConversationId(undefined)}
            />
          )}
        </div>
      )}
    </div>
  )
}      ) : (
        <div className="grid min-h-0 flex-1 gap-4 md:grid-cols-[minmax(250px,0.65fr)_minmax(260px,0.85fr)_minmax(0,1.5fr)] md:gap-5">
          <Card className={`h-fit overflow-hidden rounded-3xl border-border/70 shadow-sm ${showingMobileConversation || showingMobileConversationList ? "hidden md:block" : "block"}`}>
            <CardHeader className="border-b border-border/70 px-4 py-4 md:px-5">
              <CardTitle className="text-base">물품</CardTitle>
              <p className="mt-1 text-xs text-muted-foreground">{itemGroups.length}개의 물품</p>
              <div className="relative mt-3">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input value={conversationSearch} onChange={(e) => setConversationSearch(e.target.value)} placeholder="물품명 또는 메시지 검색" aria-label="물품 및 메시지 검색" className="h-10 w-full rounded-xl border border-input bg-muted/30 pl-9 pr-3 text-sm outline-none transition focus:border-primary/50 focus:bg-background focus:ring-2 focus:ring-primary/10" />
              </div>
            </CardHeader>
            <CardContent className="p-2.5 md:p-3">
              <div className="space-y-1.5">
                {itemGroups.map((item) => {
                  const isSelected = item.itemId === selectedItemId
                  const unreadCount = item.conversations.reduce((total, conversation) => total + conversation.unreadCount, 0)
                  return (
                    <button key={item.itemId} type="button" onClick={() => { setSelectedItemId(item.itemId); setSelectedConversationId(isDesktop ? item.conversations[0]?.conversationId : undefined) }} className={`group w-full rounded-2xl border px-3.5 py-3 text-left transition-all duration-200 ${isSelected ? "border-primary/20 bg-primary/5 shadow-sm" : "border-transparent hover:border-border/70 hover:bg-muted/55"}`}>
                      <div className="flex items-center gap-3">
                        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${isSelected ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}><Package className="h-4 w-4" /></span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center justify-between gap-2"><span className={`truncate text-sm ${isSelected ? "font-bold" : "font-semibold"}`}>{item.itemName}</span>{unreadCount > 0 && <span className="shrink-0 rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold text-primary-foreground">{unreadCount}</span>}</span>
                          <span className="mt-1 block text-xs text-muted-foreground">{item.conversations.length}개의 대화 · {item.conversations[0].latestMessage}</span>
                        </span>
                      </div>
                    </button>
                  )
                })}
              </div>
            </CardContent>
          </Card>
          <Card className={`h-fit overflow-hidden rounded-3xl border-border/70 shadow-sm ${showingMobileConversation ? "hidden md:block" : "block"}`}>
            <CardHeader className="border-b border-border/70 px-4 py-4 md:px-5">
              <CardTitle className="truncate text-base">{selectedItem?.itemName ?? "물품을 선택하세요"}</CardTitle>
              <p className="mt-1 text-xs text-muted-foreground">{selectedItem ? `${selectedItem.conversations.length}개의 대화` : "물품을 선택하면 대화가 표시됩니다."}</p>
            </CardHeader>
            <CardContent className="p-2.5 md:p-3">
              {selectedItem ? <div className="space-y-1.5">{selectedItem.conversations.map((conversation) => {
                const isSelected = conversation.conversationId === selectedConversationId
                return <button key={conversation.conversationId} type="button" onClick={() => setSelectedConversationId(conversation.conversationId)} className={`group w-full rounded-2xl border px-3.5 py-3 text-left transition-all duration-200 ${isSelected ? "border-primary/20 bg-primary/5 shadow-sm" : "border-transparent hover:border-border/70 hover:bg-muted/55"}`}>
                  <div className="flex items-center gap-3">
                    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${isSelected ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}><UserRound className="h-4 w-4" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2"><span className="text-sm font-semibold">대화</span><span className="text-[11px] text-muted-foreground">{formatConversationDate(conversation.latestMessageAt)}</span></span>
                      <span className="mt-1 flex min-w-0 gap-1.5 text-xs text-muted-foreground"><span className="shrink-0 font-medium text-foreground/70">{conversation.latestSenderType === "finder" ? "습득자" : "나"}:</span><span className="truncate">{conversation.latestMessage}</span></span>
                    </span>
                    {conversation.unreadCount > 0 && <span className="shrink-0 rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold text-primary-foreground">{conversation.unreadCount}</span>}
                  </div>
                </button>
              })}</div> : <div className="flex min-h-48 items-center justify-center text-sm text-muted-foreground">물품을 선택하세요.</div>}
            </CardContent>
          </Card>
          {selectedConversation ? <ConversationPanel conversationId={selectedConversation.conversationId} itemName={selectedConversation.itemName} onBack={() => setSelectedConversationId(undefined)} /> : <Card className="hidden min-h-[560px] rounded-3xl border-border/70 shadow-sm md:flex"><CardContent className="flex flex-col items-center justify-center gap-3 text-center"><MessageCircle className="h-8 w-8 text-muted-foreground/45" /><p className="font-semibold">대화를 선택하세요.</p><p className="text-sm text-muted-foreground">물품을 선택한 뒤 해당 물품의 대화를 선택하세요.</p></CardContent></Card>}
        </div>
