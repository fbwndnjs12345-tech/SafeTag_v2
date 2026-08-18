import { useMemo, useState } from "react"
import { UsersRound, Check, Clock3, Mail, Package, X, UserMinus } from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { EmptyState } from "@/components/ui/feedback"
import { useItemShareRequests, useRespondItemShare, useCancelItemShare, useItemMembers, useRemoveItemMember } from "@/hooks/use-item-sharing"
import { useAuth } from "@/hooks/use-auth"
import { useToast } from "@/hooks/use-toast"
import { useItems } from "@/hooks/use-items"
import { format } from "date-fns"

function dateLabel(value: string) { return new Date(value).toLocaleString("ko-KR", { dateStyle: "medium", timeStyle: "short" }) }

function MemberList({ itemId }: { itemId: string }) {
  const { data: members = [], isLoading } = useItemMembers(itemId)
  const remove = useRemoveItemMember()
  const { toast } = useToast()
  if (isLoading) return <Skeleton className="h-20 w-full" />
  if (!members.length) return <p className="text-sm text-muted-foreground">아직 공동 사용자가 없습니다.</p>
  return <div className="space-y-2">{members.map((member) => <div key={member.userId} className="flex items-center justify-between gap-3 rounded-xl border bg-background px-3 py-2.5"><div className="min-w-0"><p className="truncate text-sm font-medium">{member.name}</p><p className="truncate text-xs text-muted-foreground">{member.email}</p></div><Button variant="ghost" size="sm" className="shrink-0 text-destructive hover:text-destructive" disabled={remove.isPending} onClick={() => remove.mutate({ itemId, memberId: member.userId }, { onSuccess: () => toast({ title: "공동 사용자를 제거했습니다." }), onError: (error) => toast({ title: "제거하지 못했습니다.", description: error.message, variant: "destructive" }) })}><UserMinus className="mr-1.5 h-4 w-4" />제거</Button></div>)}</div>
}

export default function DashboardSharingPage() {
  const { user } = useAuth()
  const { data: requests = [], isLoading, isError } = useItemShareRequests()
  const { data: items = [] } = useItems()
  const respond = useRespondItemShare()
  const cancel = useCancelItemShare()
  const { toast } = useToast()
  const [expandedItem, setExpandedItem] = useState<string | null>(null)
  const incoming = useMemo(() => requests.filter((r) => r.status === "pending" && r.toUserId === user?.id), [requests, user?.id])
  const outgoing = useMemo(() => requests.filter((r) => r.status === "pending" && r.fromUserId === user?.id), [requests, user?.id])
  const sharedItems = items.filter((item) => expandedItem === item.id)

  const handleResponse = (id: string, accept: boolean) => respond.mutate({ requestId: id, accept }, { onSuccess: () => toast({ title: accept ? "공동 사용 요청을 수락했습니다." : "공동 사용 요청을 거절했습니다." }), onError: (error) => toast({ title: "처리하지 못했습니다.", description: error.message, variant: "destructive" }) })

  return <div className="mx-auto max-w-3xl space-y-6 animate-fade-in">
    <header><h1 className="text-2xl font-extrabold tracking-tight">공동 사용</h1><p className="mt-1 text-sm text-muted-foreground">물품 소유권은 유지하면서 가족이나 함께 사용하는 사람과 물품을 공유하세요.</p></header>
    {isError && <div className="rounded-2xl border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive">공동 사용 요청을 불러오지 못했습니다. 잠시 후 다시 시도해주세요.</div>}
    <Card><CardHeader><CardTitle className="flex items-center gap-2 text-base"><Mail className="h-4 w-4" />받은 공동 사용 요청</CardTitle><CardDescription>수락하면 해당 물품을 공동 사용자로 확인할 수 있습니다. 소유권은 원래 소유자에게 유지됩니다.</CardDescription></CardHeader><CardContent className="space-y-3">{isLoading ? [1,2].map((i) => <Skeleton key={i} className="h-28 w-full" />) : incoming.length === 0 ? <EmptyState icon={<UsersRound className="h-8 w-8" />} title="대기 중인 요청이 없습니다." description="다른 사용자가 공동 사용을 요청하면 여기에 표시됩니다." /> : incoming.map((request) => <div key={request.id} className="rounded-2xl border p-4"><div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0 space-y-1.5"><div className="flex flex-wrap items-center gap-2"><Badge variant="warning" className="gap-1"><Clock3 className="h-3 w-3" />대기 중</Badge><span className="text-xs text-muted-foreground">{dateLabel(request.createdAt)}</span></div><p className="flex items-center gap-2 font-semibold"><Package className="h-4 w-4 shrink-0" />{request.itemName}</p><p className="break-all text-sm text-muted-foreground">{request.fromName} · {request.fromEmail}님이 공동 사용을 요청했습니다.</p></div><div className="grid grid-cols-2 gap-2 sm:w-44"><Button size="sm" variant="success" disabled={respond.isPending} onClick={() => handleResponse(request.id, true)}><Check className="mr-1.5 h-4 w-4" />수락</Button><Button size="sm" variant="outline" disabled={respond.isPending} onClick={() => handleResponse(request.id, false)}><X className="mr-1.5 h-4 w-4" />거절</Button></div></div></div>)}</CardContent></Card>
    <Card><CardHeader><CardTitle className="flex items-center gap-2 text-base"><Clock3 className="h-4 w-4" />보낸 공동 사용 요청</CardTitle><CardDescription>상대방이 수락하기 전까지 요청을 취소할 수 있습니다.</CardDescription></CardHeader><CardContent className="space-y-3">{outgoing.length === 0 ? <EmptyState icon={<UsersRound className="h-8 w-8" />} title="보낸 요청이 없습니다." description="내 물품에서 공동 사용을 선택하면 요청을 보낼 수 있습니다." /> : outgoing.map((request) => <div key={request.id} className="flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><p className="font-semibold">{request.itemName}</p><p className="mt-1 break-all text-sm text-muted-foreground">{request.toName} · {request.toEmail}</p></div><Button size="sm" variant="outline" disabled={cancel.isPending} onClick={() => cancel.mutate(request.id, { onSuccess: () => toast({ title: "공동 사용 요청을 취소했습니다." }), onError: (error) => toast({ title: "취소하지 못했습니다.", description: error.message, variant: "destructive" }) })}><X className="mr-1.5 h-4 w-4" />요청 취소</Button></div>)}</CardContent></Card>
    <Card><CardHeader><CardTitle className="flex items-center gap-2 text-base"><UsersRound className="h-4 w-4" />내 물품의 공동 사용자</CardTitle><CardDescription>소유권은 유지한 채 공동 사용자를 확인하고 제거할 수 있습니다.</CardDescription></CardHeader><CardContent className="space-y-3">{items.length === 0 ? <p className="text-sm text-muted-foreground">등록된 물품이 없습니다.</p> : items.map((item) => <div key={item.id} className="rounded-2xl border p-4"><button type="button" className="flex w-full items-center justify-between gap-3 text-left" onClick={() => setExpandedItem(expandedItem === item.id ? null : item.id)}><div className="min-w-0"><p className="truncate font-semibold">{item.name}</p><p className="mt-1 text-xs text-muted-foreground">공동 사용자 관리</p></div><span className="shrink-0 text-sm font-medium text-primary">{expandedItem === item.id ? "접기" : "보기"}</span></button>{expandedItem === item.id && <div className="mt-4 border-t pt-4"><MemberList itemId={item.id} /></div>}</div>)}</CardContent></Card>
  </div>
}
