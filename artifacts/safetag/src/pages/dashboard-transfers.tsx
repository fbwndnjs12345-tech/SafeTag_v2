import { useMemo, useState } from "react"
import { ArrowLeftRight, Check, Clock3, Mail, Package, UsersRound, X, UserMinus } from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { EmptyState } from "@/components/ui/feedback"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useItemTransfers, useItems } from "@/hooks/use-items"
import { useAuth } from "@/hooks/use-auth"
import { useToast } from "@/hooks/use-toast"
import { requestItemTransfer, respondItemTransfer, cancelItemTransfer } from "@/lib/transfers"
import { useItemShareRequests, useItemMembers, useRequestItemShare, useRespondItemShare, useCancelItemShare, useRemoveItemMember } from "@/hooks/use-item-sharing"
import { useQueryClient } from "@tanstack/react-query"

function formatDate(value: string) { return new Date(value).toLocaleString("ko-KR", { dateStyle: "medium", timeStyle: "short" }) }

function MemberList({ itemId }: { itemId: string }) {
  const { data: members = [], isLoading } = useItemMembers(itemId)
  const remove = useRemoveItemMember()
  const { toast } = useToast()
  if (isLoading) return <Skeleton className="h-16 w-full" />
  if (!members.length) return <p className="text-sm text-muted-foreground">아직 공동 사용자가 없습니다.</p>
  return <div className="space-y-2">{members.map((member) => <div key={member.userId} className="flex items-center justify-between gap-3 rounded-xl border bg-background px-3 py-2.5"><div className="min-w-0"><p className="truncate text-sm font-medium">{member.name}</p><p className="truncate text-xs text-muted-foreground">{member.email}</p></div><Button variant="ghost" size="sm" className="shrink-0 text-destructive hover:text-destructive" disabled={remove.isPending} onClick={() => remove.mutate({ itemId, memberId: member.userId }, { onSuccess: () => toast({ title: "공동 사용자를 제거했습니다." }), onError: (error) => toast({ title: "제거하지 못했습니다.", description: error.message, variant: "destructive" }) })}><UserMinus className="mr-1.5 h-4 w-4" />제거</Button></div>)}</div>
}

export default function DashboardTransfersPage() {
  const { user } = useAuth()
  const { data: items = [] } = useItems()
  const { data: transfers = [], isLoading: transfersLoading, isError: transfersError, refetch: refetchTransfers } = useItemTransfers()
  const { data: shares = [], isLoading: sharesLoading, isError: sharesError, refetch: refetchShares } = useItemShareRequests()
  const queryClient = useQueryClient()
  const { toast } = useToast()
  const [busyId, setBusyId] = useState<string | null>(null)
  const [transferItemId, setTransferItemId] = useState("")
  const [transferEmail, setTransferEmail] = useState("")
  const [transferPending, setTransferPending] = useState(false)
  const [shareItemId, setShareItemId] = useState("")
  const [shareEmail, setShareEmail] = useState("")
  const [expandedItem, setExpandedItem] = useState<string | null>(null)
  const requestShare = useRequestItemShare()
  const respondShare = useRespondItemShare()
  const cancelShare = useCancelItemShare()
  const currentUserId = user?.id

  const incoming = useMemo(() => transfers.filter((request) => request.status === "pending" && request.toUserId === currentUserId), [transfers, currentUserId])
  const outgoing = useMemo(() => transfers.filter((request) => request.status === "pending" && request.fromUserId === currentUserId), [transfers, currentUserId])
  const incomingShares = useMemo(() => shares.filter((request) => request.status === "pending" && request.toUserId === currentUserId), [shares, currentUserId])
  const outgoingShares = useMemo(() => shares.filter((request) => request.status === "pending" && request.fromUserId === currentUserId), [shares, currentUserId])

  const refreshTransferData = async () => { await queryClient.invalidateQueries({ queryKey: ["items"] }); await queryClient.invalidateQueries({ queryKey: ["item-quota"] }); await refetchTransfers() }
  const handleResponse = async (id: string, accept: boolean) => { setBusyId(id); try { await respondItemTransfer(id, accept); toast({ title: accept ? "물품을 양도받았습니다." : "양도 요청을 거절했습니다." }); await refreshTransferData() } catch (error) { toast({ title: "처리하지 못했습니다.", description: error instanceof Error ? error.message : "잠시 후 다시 시도해주세요.", variant: "destructive" }) } finally { setBusyId(null) } }
  const handleCancel = async (id: string) => { setBusyId(id); try { await cancelItemTransfer(id); toast({ title: "양도 요청을 취소했습니다." }); await refetchTransfers() } catch (error) { toast({ title: "요청을 취소하지 못했습니다.", description: error instanceof Error ? error.message : "잠시 후 다시 시도해주세요.", variant: "destructive" }) } finally { setBusyId(null) } }
  const handleTransferRequest = async () => {
    const email = transferEmail.trim()
    if (transferPending) return
    if (!transferItemId) {
      toast({ title: "양도할 물품을 선택해주세요.", variant: "destructive" })
      return
    }
    if (!email) {
      toast({ title: "받는 사람 이메일을 입력해주세요.", variant: "destructive" })
      return
    }
    setTransferPending(true)
    try {
      await requestItemTransfer(transferItemId, email)
      toast({ title: "양도 요청을 보냈습니다.", description: "상대방의 SafeTag 알림에 요청이 표시됩니다." })
      setTransferEmail("")
      setTransferItemId("")
      await refetchTransfers()
    } catch (error) {
      toast({ title: "양도 요청을 보내지 못했습니다.", description: error instanceof Error ? error.message : "잠시 후 다시 시도해주세요.", variant: "destructive" })
    } finally {
      setTransferPending(false)
    }
  }
  const handleShareRequest = () => { if (!shareItemId || !shareEmail.trim() || requestShare.isPending) return; requestShare.mutate({ itemId: shareItemId, email: shareEmail }, { onSuccess: () => { toast({ title: "공동 사용 요청을 보냈습니다.", description: "상대방의 SafeTag 알림에 요청이 표시됩니다." }); setShareEmail(""); setShareItemId(""); void refetchShares() }, onError: (error) => toast({ title: "공동 사용 요청을 보내지 못했습니다.", description: error.message, variant: "destructive" }) }) }

  return <div className="mx-auto max-w-4xl space-y-6 animate-fade-in">
    <header><h1 className="text-2xl font-extrabold tracking-tight">양도 및 공동 사용</h1><p className="mt-1 text-sm text-muted-foreground">소유권을 넘기거나, 소유권은 유지한 채 다른 사용자와 물품을 함께 사용할 수 있습니다.</p></header>
    {(transfersError || sharesError) && <div className="rounded-2xl border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive">요청 정보를 불러오지 못했습니다. 잠시 후 다시 시도해주세요.</div>}

    <Card><CardHeader><CardTitle className="flex items-center gap-2 text-base"><ArrowLeftRight className="h-4 w-4" />물품 양도 요청 보내기</CardTitle><CardDescription>물품의 소유권을 다른 SafeTag 사용자에게 넘기기 위한 요청입니다. 이메일은 알림 발송에 사용하지 않고 SafeTag 계정 확인에만 사용됩니다.</CardDescription></CardHeader><CardContent className="grid gap-4 md:grid-cols-[1fr_1fr_auto] md:items-end"><div className="space-y-2"><Label htmlFor="transfer-item">양도할 물품</Label><Select value={transferItemId} onValueChange={setTransferItemId}><SelectTrigger id="transfer-item"><SelectValue placeholder="물품을 선택하세요" /></SelectTrigger><SelectContent>{items.map((item) => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}</SelectContent></Select></div><div className="space-y-2"><Label htmlFor="transfer-email">받는 사람 이메일</Label><Input id="transfer-email" type="email" value={transferEmail} onChange={(event) => setTransferEmail(event.target.value)} placeholder="example@email.com" autoComplete="email" /></div><Button type="button" className="w-full md:w-auto" disabled={transferPending} onClick={handleTransferRequest}>{transferPending ? "요청 중..." : "양도 요청 보내기"}</Button></CardContent></Card>

    <Card><CardHeader><CardTitle className="flex items-center gap-2 text-base"><UsersRound className="h-4 w-4" />공동 사용 요청 보내기</CardTitle><CardDescription>소유권은 그대로 두고 상대방이 물품을 함께 확인할 수 있도록 요청합니다. 이메일은 알림 발송에 사용하지 않고 SafeTag 계정 확인에만 사용됩니다.</CardDescription></CardHeader><CardContent className="grid gap-4 md:grid-cols-[1fr_1fr_auto] md:items-end"><div className="space-y-2"><Label htmlFor="share-item">물품</Label><Select value={shareItemId} onValueChange={setShareItemId}><SelectTrigger id="share-item"><SelectValue placeholder="물품을 선택하세요" /></SelectTrigger><SelectContent>{items.map((item) => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}</SelectContent></Select></div><div className="space-y-2"><Label htmlFor="share-email">공동 사용자 이메일</Label><Input id="share-email" type="email" value={shareEmail} onChange={(event) => setShareEmail(event.target.value)} placeholder="example@email.com" autoComplete="email" /></div><Button type="button" className="w-full md:w-auto" disabled={!shareItemId || !shareEmail.trim() || requestShare.isPending} onClick={handleShareRequest}>{requestShare.isPending ? "요청 중..." : "공동 사용 요청"}</Button></CardContent></Card>

    <Card><CardHeader><CardTitle className="flex items-center gap-2 text-base"><Mail className="h-4 w-4" />받은 공동 사용 요청</CardTitle><CardDescription>수락해도 물품 소유권은 원래 소유자에게 유지됩니다.</CardDescription></CardHeader><CardContent className="space-y-3">{sharesLoading ? [1,2].map((i) => <Skeleton key={i} className="h-28 w-full" />) : incomingShares.length === 0 ? <EmptyState icon={<UsersRound className="h-8 w-8" />} title="대기 중인 요청이 없습니다." description="새로운 공동 사용 요청이 오면 여기에 표시됩니다." /> : incomingShares.map((request) => <div key={request.id} className="rounded-2xl border p-4"><div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0 space-y-1.5"><div className="flex flex-wrap items-center gap-2"><Badge variant="warning" className="gap-1"><Clock3 className="h-3 w-3" />대기 중</Badge><span className="text-xs text-muted-foreground">{formatDate(request.createdAt)}</span></div><p className="flex items-center gap-2 font-semibold"><Package className="h-4 w-4 shrink-0" />{request.itemName}</p><p className="break-all text-sm text-muted-foreground">{request.fromName} · {request.fromEmail}님이 공동 사용을 요청했습니다.</p></div><div className="grid grid-cols-2 gap-2 sm:w-44"><Button size="sm" variant="success" disabled={respondShare.isPending} onClick={() => respondShare.mutate({ requestId: request.id, accept: true }, { onSuccess: () => { toast({ title: "공동 사용 요청을 수락했습니다." }); void refetchShares() }, onError: (error) => toast({ title: "처리하지 못했습니다.", description: error.message, variant: "destructive" }) })}><Check className="mr-1.5 h-4 w-4" />수락</Button><Button size="sm" variant="outline" disabled={respondShare.isPending} onClick={() => respondShare.mutate({ requestId: request.id, accept: false }, { onSuccess: () => { toast({ title: "공동 사용 요청을 거절했습니다." }); void refetchShares() }, onError: (error) => toast({ title: "처리하지 못했습니다.", description: error.message, variant: "destructive" }) })}><X className="mr-1.5 h-4 w-4" />거절</Button></div></div></div>)}</CardContent></Card>

    <Card><CardHeader><CardTitle className="flex items-center gap-2 text-base"><UsersRound className="h-4 w-4" />내 물품의 공동 사용자</CardTitle><CardDescription>공동 사용자는 물품을 확인할 수 있지만 소유권은 변경되지 않습니다.</CardDescription></CardHeader><CardContent className="space-y-3">{items.length === 0 ? <p className="text-sm text-muted-foreground">등록된 물품이 없습니다.</p> : items.map((item) => <div key={item.id} className="rounded-2xl border p-4"><button type="button" className="flex w-full items-center justify-between gap-3 text-left" onClick={() => setExpandedItem(expandedItem === item.id ? null : item.id)}><div className="min-w-0"><p className="truncate font-semibold">{item.name}</p><p className="mt-1 text-xs text-muted-foreground">공동 사용자 관리</p></div><span className="shrink-0 text-sm font-medium text-primary">{expandedItem === item.id ? "접기" : "보기"}</span></button>{expandedItem === item.id && <div className="mt-4 border-t pt-4"><MemberList itemId={item.id} /></div>}</div>)}</CardContent></Card>

    <Card><CardHeader><CardTitle className="flex items-center gap-2 text-base"><Clock3 className="h-4 w-4" />보낸 공동 사용 요청</CardTitle><CardDescription>상대방이 수락하기 전까지 요청을 취소할 수 있습니다.</CardDescription></CardHeader><CardContent className="space-y-3">{outgoingShares.length === 0 ? <EmptyState icon={<UsersRound className="h-8 w-8" />} title="보낸 요청이 없습니다." description="위에서 물품과 사용자를 선택해 요청을 보내보세요." /> : outgoingShares.map((request) => <div key={request.id} className="flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><p className="font-semibold">{request.itemName}</p><p className="mt-1 break-all text-sm text-muted-foreground">{request.toName} · {request.toEmail}</p></div><Button size="sm" variant="outline" disabled={cancelShare.isPending} onClick={() => cancelShare.mutate(request.id, { onSuccess: () => { toast({ title: "공동 사용 요청을 취소했습니다." }); void refetchShares() }, onError: (error) => toast({ title: "취소하지 못했습니다.", description: error.message, variant: "destructive" }) })}><X className="mr-1.5 h-4 w-4" />요청 취소</Button></div>)}</CardContent></Card>

    <Card><CardHeader><CardTitle className="flex items-center gap-2 text-base"><ArrowLeftRight className="h-4 w-4" />받은 양도 요청</CardTitle><CardDescription>수락하면 물품 소유권이 내 계정으로 변경됩니다.</CardDescription></CardHeader><CardContent className="space-y-3">{transfersLoading ? [1,2].map((i) => <Skeleton key={i} className="h-28 w-full" />) : incoming.length === 0 ? <EmptyState icon={<Mail className="h-8 w-8" />} title="대기 중인 양도 요청이 없습니다." description="다른 사용자가 물품을 양도하면 여기에 표시됩니다." /> : incoming.map((request) => <div key={request.id} className="rounded-2xl border p-4"><div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between"><div className="min-w-0 space-y-1.5"><div className="flex flex-wrap items-center gap-2"><Badge variant="warning" className="gap-1"><Clock3 className="h-3 w-3" />대기 중</Badge><span className="text-xs text-muted-foreground">{formatDate(request.createdAt)}</span></div><p className="flex items-center gap-2 font-semibold"><Package className="h-4 w-4 shrink-0" />{request.itemName}</p><p className="break-all text-sm text-muted-foreground">{request.fromName} · {request.fromEmail}님이 양도를 요청했습니다.</p></div><div className="grid grid-cols-2 gap-2 sm:w-44"><Button size="sm" variant="success" disabled={busyId === request.id} onClick={() => void handleResponse(request.id, true)}><Check className="h-4 w-4" />수락</Button><Button size="sm" variant="outline" disabled={busyId === request.id} onClick={() => void handleResponse(request.id, false)}><X className="h-4 w-4" />거절</Button></div></div></div>)}</CardContent></Card>

    <Card><CardHeader><CardTitle className="flex items-center gap-2 text-base"><Clock3 className="h-4 w-4" />보낸 양도 요청</CardTitle><CardDescription>상대방이 수락하기 전까지 요청을 취소할 수 있습니다.</CardDescription></CardHeader><CardContent className="space-y-3">{outgoing.length === 0 ? <EmptyState icon={<ArrowLeftRight className="h-8 w-8" />} title="보낸 양도 요청이 없습니다." description="위에서 물품과 받는 사람을 선택해 요청을 보내보세요." /> : outgoing.map((request) => <div key={request.id} className="flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><p className="font-semibold">{request.itemName}</p><p className="mt-1 break-all text-sm text-muted-foreground">{request.toName} · {request.toEmail}</p></div><Button size="sm" variant="outline" disabled={busyId === request.id} onClick={() => void handleCancel(request.id)}><X className="h-4 w-4" />요청 취소</Button></div>)}</CardContent></Card>
  </div>
}
