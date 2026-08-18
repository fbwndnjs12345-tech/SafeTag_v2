import { useMemo, useState } from "react"
import { ArrowLeftRight, Check, Clock3, Mail, Package, UsersRound, X, UserMinus, ShieldCheck } from "lucide-react"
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
  if (!members.length) return <p className="rounded-xl bg-muted/50 px-4 py-3 text-sm text-muted-foreground">아직 공동 사용자가 없습니다.</p>
  return <div className="space-y-2">{members.map((member) => <div key={member.userId} className="flex min-w-0 items-center justify-between gap-3 rounded-xl border bg-background px-3 py-3"><div className="min-w-0"><p className="truncate text-sm font-semibold">{member.name}</p><p className="truncate break-all text-xs text-muted-foreground">{member.email}</p></div><Button variant="ghost" size="sm" className="shrink-0 text-destructive hover:text-destructive" disabled={remove.isPending} onClick={() => remove.mutate({ itemId, memberId: member.userId }, { onSuccess: () => toast({ title: "공동 사용자를 제거했습니다." }), onError: (error) => toast({ title: "제거하지 못했습니다.", description: error.message, variant: "destructive" }) })}><UserMinus className="mr-1.5 h-4 w-4" />제거</Button></div>)}</div>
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
    if (!transferItemId) return toast({ title: "양도할 물품을 선택해주세요.", variant: "destructive" })
    if (!email) return toast({ title: "받는 사람 이메일을 입력해주세요.", variant: "destructive" })
    setTransferPending(true)
    try { await requestItemTransfer(transferItemId, email); toast({ title: "양도 요청을 보냈습니다.", description: "상대방의 SafeTag 알림에 요청이 표시됩니다." }); setTransferEmail(""); setTransferItemId(""); await refetchTransfers() }
    catch (error) { toast({ title: "양도 요청을 보내지 못했습니다.", description: error instanceof Error ? error.message : "잠시 후 다시 시도해주세요.", variant: "destructive" }) }
    finally { setTransferPending(false) }
  }
  const handleShareRequest = () => {
    if (!shareItemId || !shareEmail.trim() || requestShare.isPending) return
    requestShare.mutate({ itemId: shareItemId, email: shareEmail.trim() }, { onSuccess: () => { toast({ title: "공동 사용 요청을 보냈습니다.", description: "상대방의 SafeTag 알림에 요청이 표시됩니다." }); setShareEmail(""); setShareItemId(""); void refetchShares() }, onError: (error) => toast({ title: "공동 사용 요청을 보내지 못했습니다.", description: error.message, variant: "destructive" }) })
  }

  return <div className="mx-auto w-full max-w-5xl space-y-6 pb-6 animate-fade-in">
    <header className="space-y-2"><div className="flex items-center gap-2"><Badge variant="secondary" className="gap-1"><UsersRound className="h-3.5 w-3.5" />물품 관리</Badge></div><h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">공유 · 양도</h1><p className="max-w-2xl text-sm leading-6 text-muted-foreground">물품의 소유권을 넘기거나, 소유권은 유지하면서 가족이나 지인과 함께 사용할 수 있습니다.</p></header>

    <div className="grid items-stretch gap-4 md:grid-cols-2">
      <Card className="h-full"><CardHeader className="pb-4 md:min-h-[132px]"><CardTitle className="flex items-center gap-2 text-base"><UsersRound className="h-5 w-5 text-primary" />공동 사용</CardTitle><CardDescription className="min-h-[48px] leading-5">소유권은 그대로 유지하면서 가족이나 지인과 물품을 함께 확인하고 사용할 수 있습니다. 공동 사용자는 물품을 확인할 수 있지만 소유권을 변경하거나 삭제할 수 없습니다.</CardDescription></CardHeader><CardContent className="flex h-full flex-col space-y-4"><div className="grid gap-3"><div className="space-y-2"><Label htmlFor="share-item">공유할 물품</Label><Select value={shareItemId} onValueChange={setShareItemId}><SelectTrigger id="share-item" className="h-11 w-full"><SelectValue placeholder="물품을 선택하세요" /></SelectTrigger><SelectContent>{items.map((item) => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}</SelectContent></Select></div><div className="space-y-2"><Label htmlFor="share-email">공동 사용자 이메일</Label><Input id="share-email" className="h-11" type="email" value={shareEmail} onChange={(event) => setShareEmail(event.target.value)} placeholder="example@email.com" autoComplete="email" /></div><Button type="button" className="h-11 w-full" disabled={!shareItemId || !shareEmail.trim() || requestShare.isPending} onClick={handleShareRequest}>{requestShare.isPending ? "요청 중..." : "공동 사용 요청 보내기"}</Button></div><div className="mt-auto flex min-h-[64px] items-start gap-2 rounded-xl bg-muted/50 p-3 text-xs leading-5 text-muted-foreground"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />공동 사용자는 물품을 확인할 수 있지만 소유권을 변경하거나 물품을 삭제할 수 없습니다.</div></CardContent></Card>
      <Card className="h-full"><CardHeader className="pb-4 md:min-h-[132px]"><CardTitle className="flex items-center gap-2 text-base"><ArrowLeftRight className="h-5 w-5 text-primary" />소유권 양도</CardTitle><CardDescription className="min-h-[48px] leading-5">물품의 소유권을 다른 SafeTag 사용자에게 넘깁니다. 상대방이 수락하기 전까지 소유권은 유지됩니다.</CardDescription></CardHeader><CardContent className="flex h-full flex-col space-y-4"><div className="grid gap-3"><div className="space-y-2"><Label htmlFor="transfer-item">양도할 물품</Label><Select value={transferItemId} onValueChange={setTransferItemId}><SelectTrigger id="transfer-item" className="h-11 w-full"><SelectValue placeholder="물품을 선택하세요" /></SelectTrigger><SelectContent>{items.map((item) => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}</SelectContent></Select></div><div className="space-y-2"><Label htmlFor="transfer-email">새 소유자 이메일</Label><Input id="transfer-email" className="h-11" type="email" value={transferEmail} onChange={(event) => setTransferEmail(event.target.value)} placeholder="example@email.com" autoComplete="email" /></div><Button type="button" variant="outline" className="h-11 w-full" disabled={transferPending} onClick={() => void handleTransferRequest}>{transferPending ? "요청 중..." : "소유권 양도 요청 보내기"}</Button></div><div className="mt-auto min-h-[64px] pt-1 text-xs leading-5 text-muted-foreground">이메일은 메일 발송에 사용하지 않으며 SafeTag 계정 확인에만 사용됩니다.</div></CardContent></Card>
    </div>

    {(transfersError || sharesError) && <div className="rounded-2xl border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive">공유 또는 양도 요청 정보를 불러오지 못했습니다. 잠시 후 다시 시도해주세요.</div>}

    <section className="space-y-3"><div className="flex items-end justify-between gap-3"><div><h2 className="text-lg font-bold">받은 요청</h2><p className="text-sm text-muted-foreground">다른 사용자가 보낸 공유 및 양도 요청입니다.</p></div><Badge variant="secondary">{incomingShares.length + incoming.length}건</Badge></div><div className="grid gap-3 md:grid-cols-2">
      {sharesLoading || transfersLoading ? <><Skeleton className="h-32 w-full" /><Skeleton className="h-32 w-full" /></> : incomingShares.length === 0 && incoming.length === 0 ? <div className="md:col-span-2"><EmptyState icon={<Mail className="h-8 w-8" />} title="대기 중인 요청이 없습니다." description="새로운 공유 또는 양도 요청이 오면 여기에 표시됩니다." /></div> : <>{incomingShares.map((request) => <Card key={`share-${request.id}`}><CardContent className="space-y-4 p-4 sm:p-5"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><Badge variant="secondary" className="mb-2">공동 사용</Badge><p className="flex items-center gap-2 font-semibold"><Package className="h-4 w-4 shrink-0" />{request.itemName}</p><p className="mt-1 break-all text-sm text-muted-foreground">{request.fromName} · {request.fromEmail}</p></div><span className="shrink-0 text-xs text-muted-foreground">{formatDate(request.createdAt)}</span></div><div className="grid grid-cols-2 gap-2"><Button className="h-10" disabled={respondShare.isPending} onClick={() => respondShare.mutate({ requestId: request.id, accept: true }, { onSuccess: () => { toast({ title: "공동 사용 요청을 수락했습니다." }); void refetchShares() }, onError: (error) => toast({ title: "처리하지 못했습니다.", description: error.message, variant: "destructive" }) })}><Check className="mr-1.5 h-4 w-4" />수락</Button><Button variant="outline" className="h-10" disabled={respondShare.isPending} onClick={() => respondShare.mutate({ requestId: request.id, accept: false }, { onSuccess: () => { toast({ title: "공동 사용 요청을 거절했습니다." }); void refetchShares() }, onError: (error) => toast({ title: "처리하지 못했습니다.", description: error.message, variant: "destructive" }) })}><X className="mr-1.5 h-4 w-4" />거절</Button></div></CardContent></Card>)}{incoming.map((request) => <Card key={`transfer-${request.id}`}><CardContent className="space-y-4 p-4 sm:p-5"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><Badge variant="warning" className="mb-2">소유권 양도</Badge><p className="flex items-center gap-2 font-semibold"><Package className="h-4 w-4 shrink-0" />{request.itemName}</p><p className="mt-1 break-all text-sm text-muted-foreground">{request.fromName} · {request.fromEmail}</p></div><span className="shrink-0 text-xs text-muted-foreground">{formatDate(request.createdAt)}</span></div><div className="grid grid-cols-2 gap-2"><Button className="h-10" disabled={busyId === request.id} onClick={() => void handleResponse(request.id, true)}><Check className="mr-1.5 h-4 w-4" />수락</Button><Button variant="outline" className="h-10" disabled={busyId === request.id} onClick={() => void handleResponse(request.id, false)}><X className="mr-1.5 h-4 w-4" />거절</Button></div></CardContent></Card>)}</>}
    </div></section>

    <section className="space-y-3"><div><h2 className="text-lg font-bold">내 물품의 공동 사용자</h2><p className="text-sm text-muted-foreground">소유권은 그대로 두고 물품을 함께 사용할 수 있는 사용자를 관리합니다.</p></div><Card><CardContent className="divide-y p-0">{items.length === 0 ? <p className="p-5 text-sm text-muted-foreground">등록된 물품이 없습니다.</p> : items.map((item) => <div key={item.id} className="p-4 sm:p-5"><button type="button" className="flex w-full items-center justify-between gap-4 text-left" onClick={() => setExpandedItem(expandedItem === item.id ? null : item.id)}><div className="min-w-0"><p className="truncate font-semibold">{item.name}</p><p className="mt-1 text-xs text-muted-foreground">공동 사용자 관리</p></div><span className="shrink-0 rounded-lg bg-muted px-3 py-1.5 text-xs font-semibold">{expandedItem === item.id ? "접기" : "보기"}</span></button>{expandedItem === item.id && <div className="mt-4 border-t pt-4"><MemberList itemId={item.id} /></div>}</div>)}</CardContent></Card></section>

    <section className="grid gap-4 md:grid-cols-2"><Card><CardHeader className="pb-3"><CardTitle className="flex items-center gap-2 text-base"><Clock3 className="h-4 w-4" />보낸 공유 요청</CardTitle></CardHeader><CardContent className="space-y-2">{outgoingShares.length === 0 ? <p className="rounded-xl bg-muted/50 p-4 text-sm text-muted-foreground">대기 중인 요청이 없습니다.</p> : outgoingShares.map((request) => <div key={request.id} className="flex min-w-0 items-center justify-between gap-3 rounded-xl border p-3"><div className="min-w-0"><p className="truncate text-sm font-semibold">{request.itemName}</p><p className="truncate break-all text-xs text-muted-foreground">{request.toName} · {request.toEmail}</p></div><Button size="sm" variant="ghost" className="shrink-0" disabled={cancelShare.isPending} onClick={() => cancelShare.mutate(request.id, { onSuccess: () => { toast({ title: "공유 요청을 취소했습니다." }); void refetchShares() }, onError: (error) => toast({ title: "취소하지 못했습니다.", description: error.message, variant: "destructive" }) })}>취소</Button></div>)}</CardContent></Card><Card><CardHeader className="pb-3"><CardTitle className="flex items-center gap-2 text-base"><Clock3 className="h-4 w-4" />보낸 양도 요청</CardTitle></CardHeader><CardContent className="space-y-2">{outgoing.length === 0 ? <p className="rounded-xl bg-muted/50 p-4 text-sm text-muted-foreground">대기 중인 요청이 없습니다.</p> : outgoing.map((request) => <div key={request.id} className="flex min-w-0 items-center justify-between gap-3 rounded-xl border p-3"><div className="min-w-0"><p className="truncate text-sm font-semibold">{request.itemName}</p><p className="truncate break-all text-xs text-muted-foreground">{request.toName} · {request.toEmail}</p></div><Button size="sm" variant="ghost" className="shrink-0" disabled={busyId === request.id} onClick={() => void handleCancel(request.id)}>취소</Button></div>)}</CardContent></Card></section>
  </div>
}
