import { useEffect, useRef, useState } from "react"
import { Link } from "wouter"
import { ArrowLeft, CheckCheck, Clock, MessageCircle, Package, Search, Send, UserRound } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { PageHeader } from "@/components/ui/page-header"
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

function formatConversationDate(dateString: string) {
  const date = new Date(dateString)
  const now = new Date()
  const isToday = date.toDateString() === now.toDateString()
  if (isToday) return date.toLocaleTimeString("ko-KR", { hour: "numeric", minute: "2-digit" })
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
        <div
          className={`break-words whitespace-pre-wrap text-[15px] leading-7 shadow-sm ${isOwner
            ? "rounded-2xl rounded-br-md bg-primary px-4 py-3 text-primary-foreground"
            : "rounded-2xl rounded-bl-md border border-border/70 bg-background px-4 py-3 text-foreground"
          }`}
        >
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
              <div className="max-h-[min(62vh,40rem)] space-y-1.5 overflow-y-auto pr-1">
                {filteredConversations.length === 0 ? (
                  <div className="flex flex-col items-center justify-center gap-2 px-4 py-10 text-center">
                    <Search className="h-6 w-6 text-muted-foreground/50" />
                    <p className="text-sm font-medium">검색 결과가 없습니다.</p>
                    <p className="text-xs text-muted-foreground">다른 검색어를 입력해보세요.</p>
                  </div>
                ) : filteredConversations.map((conversation) => {
                  const isSelected = conversation.conversationId === selectedConversationId
                  return (
                    <button
                      key={conversation.itemId}
                      type="button"
                      onClick={() => setSelectedConversationId(conversation.conversationId)}
                      className={`group w-full rounded-2xl border px-3.5 py-3 text-left transition-all duration-200 ${isSelected
                        ? "border-primary/20 bg-primary/8 shadow-sm"
                        : "border-transparent hover:border-border/70 hover:bg-muted/55"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${isSelected ? "bg-primary/12 text-primary" : "bg-muted text-muted-foreground"}`}>
                          <Package className="h-4.5 w-4.5" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center justify-between gap-2">
                            <span className={`truncate text-sm ${isSelected ? "font-bold" : "font-semibold"}`}>{conversation.itemName}</span>
                            <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">
                              {formatConversationDate(conversation.latestMessageAt)}
                            </span>
                          </span>
                          <span className="mt-1 block truncate text-xs leading-5 text-muted-foreground">
                            <span className="font-medium text-foreground/70">{conversation.latestSenderType === "finder" ? "습득자" : "나"}:</span>{" "}
                            {conversation.latestMessage}
                          </span>
                        </span>
                      </div>
                    </button>
                  )
                })}
              </div>
            </CardContent>
          </Card>
