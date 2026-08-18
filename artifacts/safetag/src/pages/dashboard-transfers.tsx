import { useMemo, useState } from "react"
import { ArrowLeftRight, Check, Clock3, Mail, Package, X } from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { EmptyState } from "@/components/ui/feedback"
import { useItemTransfers } from "@/hooks/use-items"
import { useAuth } from "@/hooks/use-auth"
import { useToast } from "@/hooks/use-toast"
import { respondItemTransfer, cancelItemTransfer } from "@/lib/transfers"
import { useQueryClient } from "@tanstack/react-query"

function formatDate(value: string) {
  return new Date(value).toLocaleString("ko-KR", { dateStyle: "medium", timeStyle: "short" })
}

export default function DashboardTransfersPage() {
  const { user } = useAuth()
  const { data: transfers = [], isLoading, isError, refetch } = useItemTransfers()
  const queryClient = useQueryClient()
  const { toast } = useToast()
  const [busyId, setBusyId] = useState<string | null>(null)
  const currentUserId = user?.id

  const incoming = useMemo(() => transfers.filter((request) => request.status === "pending" && request.toUserId === currentUserId), [transfers, currentUserId])
  const outgoing = useMemo(() => transfers.filter((request) => request.status === "pending" && request.fromUserId === currentUserId), [transfers, currentUserId])

  const refreshTransferData = async () => {
    await queryClient.invalidateQueries({ queryKey: ["items"] })
    await queryClient.invalidateQueries({ queryKey: ["item-quota"] })
    await refetch()
  }

  const handleResponse = async (id: string, accept: boolean) => {
    setBusyId(id)
    try {
      await respondItemTransfer(id, accept)
      toast({ title: accept ? "물품을 양도받았습니다." : "양도 요청을 거절했습니다." })
      await refreshTransferData()
    } catch (error) {
      toast({ title: "처리하지 못했습니다.", description: error instanceof Error ? error.message : "잠시 후 다시 시도해주세요.", variant: "destructive" })
    } finally {
      setBusyId(null)
    }
  }

  const handleCancel = async (id: string) => {
    setBusyId(id)
    try {
      await cancelItemTransfer(id)
      toast({ title: "양도 요청을 취소했습니다." })
      await refetch()
    } catch (error) {
      toast({ title: "요청을 취소하지 못했습니다.", description: error instanceof Error ? error.message : "잠시 후 다시 시도해주세요.", variant: "destructive" })
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 animate-fade-in">
      <div><h1 className="text-2xl font-extrabold">물품 양도</h1><p className="mt-1 text-sm text-muted-foreground">내 물품을 다른 사용자에게 양도하거나 받은 요청을 관리하세요.</p></div>
      {isError && <div className="rounded-2xl border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive">양도 요청을 불러오지 못했습니다. 잠시 후 다시 시도해주세요.</div>}
      <Card><CardHeader><CardTitle className="flex items-center gap-2 text-base"><ArrowLeftRight className="h-4 w-4" />받은 양도 요청</CardTitle><CardDescription>수락하면 물품의 소유권이 내 계정으로 즉시 변경됩니다.</CardDescription></CardHeader><CardContent className="space-y-3">
        {isLoading ? Array.from({ length: 2 }).map((_, i) => <Skeleton key={i} className="h-28 w-full" />) : incoming.length === 0 ? <EmptyState icon={<Mail className="h-8 w-8" />} title="대기 중인 요청이 없습니다." description="다른 사용자가 물품을 양도하면 여기에 표시됩니다." /> : incoming.map((request) => <div key={request.id} className="rounded-2xl border border-border p-4"><div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between"><div className="min-w-0 space-y-1.5"><div className="flex flex-wrap items-center gap-2"><Badge variant="warning" className="gap-1"><Clock3 className="h-3 w-3" />대기 중</Badge><span className="text-xs text-muted-foreground">{formatDate(request.createdAt)}</span></div><p className="flex items-center gap-2 font-semibold"><Package className="h-4 w-4 shrink-0" />{request.itemName}</p><p className="break-all text-sm text-muted-foreground">{request.fromName} · {request.fromEmail} 님이 양도를 요청했습니다.</p></div><div className="grid grid-cols-2 gap-2 sm:w-44 sm:shrink-0"><Button size="sm" variant="success" disabled={busyId === request.id} onClick={() => void handleResponse(request.id, true)}><Check className="h-4 w-4" />수락</Button><Button size="sm" variant="outline" disabled={busyId === request.id} onClick={() => void handleResponse(request.id, false)}><X className="h-4 w-4" />거절</Button></div></div></div>)}
      </CardContent></Card>
      <Card><CardHeader><CardTitle className="flex items-center gap-2 text-base"><Clock3 className="h-4 w-4" />보낸 양도 요청</CardTitle><CardDescription>상대방이 수락하기 전까지 요청을 취소할 수 있습니다.</CardDescription></CardHeader><CardContent className="space-y-3">
        {isLoading ? <Skeleton className="h-24 w-full" /> : outgoing.length === 0 ? <EmptyState icon={<ArrowLeftRight className="h-8 w-8" />} title="보낸 요청이 없습니다." description="내 물품에서 양도하기를 선택하면 요청을 보낼 수 있습니다." /> : outgoing.map((request) => <div key={request.id} className="rounded-2xl border border-border p-4"><div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><p className="font-semibold">{request.itemName}</p><p className="mt-1 break-all text-sm text-muted-foreground">{request.toName} · {request.toEmail}</p><p className="mt-1 text-xs text-muted-foreground">{formatDate(request.createdAt)}</p></div><Button size="sm" variant="outline" disabled={busyId === request.id} onClick={() => void handleCancel(request.id)}><X className="h-4 w-4" />요청 취소</Button></div></div>)}
      </CardContent></Card>
    </div>
  )
}
