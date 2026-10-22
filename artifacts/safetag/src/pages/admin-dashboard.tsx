import { useCallback, useEffect, useState } from "react"
import { Activity, MessageSquare, Package, Users, QrCode, Flag, LifeBuoy, RefreshCw } from "lucide-react"
import AdminLayout from "@/components/admin/admin-layout"
import { Button } from "@/components/ui/button"
import { getAdminCount, useAdminItems, useAdminMessages, useAdminScans, useAdminUsers } from "@/hooks/use-admin-data"
import { useAdminOperationsSummary } from "@/hooks/use-admin-operations"

const cards = [
  { key: "users", label: "전체 사용자", icon: Users },
  { key: "items", label: "전체 물품", icon: Package },
  { key: "scans", label: "전체 스캔", icon: Activity },
  { key: "messages", label: "전체 메시지", icon: MessageSquare },
] as const

export default function AdminDashboardPage() {
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [error, setError] = useState<Error | null>(null)
  const [countsLoading, setCountsLoading] = useState(true)
  const users = useAdminUsers(5)
  const items = useAdminItems(5)
  const scans = useAdminScans(5)
  const messages = useAdminMessages(5)
  const ops = useAdminOperationsSummary()

  const loadCounts = useCallback(async () => {
    setCountsLoading(true)
    setError(null)
    try {
      const values = await Promise.all(cards.map(async ({ key }) => [key, await getAdminCount(key)] as const))
      setCounts(Object.fromEntries(values))
    } catch (caught) {
      setError(caught instanceof Error ? caught : new Error("운영 통계를 불러오지 못했습니다."))
    } finally {
      setCountsLoading(false)
    }
  }, [])

  useEffect(() => { void loadCounts() }, [loadCounts])

  const loading = countsLoading || users.loading || items.loading || scans.loading || messages.loading || ops.loading
  const queryError = error || users.error || items.error || scans.error || messages.error || ops.error
  const retry = () => {
    void loadCounts()
    void users.reload()
    void items.reload()
    void scans.reload()
    void messages.reload()
    void ops.reload()
  }

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">대시보드</h1>
          <p className="mt-1 text-sm text-muted-foreground">SafeTag 운영 현황과 처리해야 할 항목을 한눈에 확인합니다.</p>
        </div>

        {queryError && (
          <div role="alert" className="flex min-w-0 flex-col gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive sm:flex-row sm:items-center sm:justify-between">
            <p>일부 데이터를 불러오지 못했습니다. 실패한 통계는 0으로 표시하지 않습니다.</p>
            <Button type="button" size="sm" variant="outline" className="shrink-0" onClick={retry}>
              <RefreshCw className="mr-2 h-4 w-4" /> 다시 불러오기
            </Button>
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {cards.map(({ key, label, icon: Icon }) => (
            <div key={key} className="rounded-2xl border border-border bg-card p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">{label}</span>
                <Icon className="h-5 w-5 text-muted-foreground" />
              </div>
              <p className="mt-3 text-3xl font-bold">{countsLoading ? "—" : error ? "—" : counts[key] ?? "—"}</p>
            </div>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <OpsCard label="QR 재고" value={ops.data.qr_available} sub={`등록 ${ops.data.qr_registered ?? 0}`} loading={ops.loading} icon={QrCode} />
          <OpsCard label="미처리 신고" value={ops.data.reports_open} sub="신고 관리" loading={ops.loading} icon={Flag} />
          <OpsCard label="24시간 스캔" value={ops.data.scans_24h} sub={`24시간 메시지 ${ops.data.messages_24h ?? 0}건`} loading={ops.loading} icon={Activity} />
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <OpsCard label="미처리 고객센터" value={ops.data.support_open} sub="접수·처리 중 문의" loading={ops.loading} icon={LifeBuoy} />
          <OpsCard label="활성 사용자" value={ops.data.active_users} sub={`전체 사용자 ${ops.data.users ?? 0}명`} loading={ops.loading} icon={Users} />
          <OpsCard label="활성 물품" value={ops.data.active_items} sub={`전체 물품 ${ops.data.items ?? 0}개`} loading={ops.loading} icon={Package} />
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <ActivityList title="최근 가입 사용자" loading={users.loading} empty={!users.data.length} items={users.data.map(x => ({ title: x.full_name || x.email, sub: x.email, date: x.created_at }))} />
          <ActivityList title="최근 물품 등록" loading={items.loading} empty={!items.data.length} items={items.data.map(x => ({ title: x.name, sub: `상태: ${x.status}`, date: x.created_at }))} />
          <ActivityList title="최근 스캔" loading={scans.loading} empty={!scans.data.length} items={scans.data.map(x => ({ title: x.location || "위치 정보 없음", sub: `물품 ID: ${x.item_id}`, date: x.created_at }))} />
          <ActivityList title="최근 메시지" loading={messages.loading} empty={!messages.data.length} items={messages.data.map(x => ({ title: x.content, sub: `스캔 ID: ${x.scan_id}`, date: x.created_at }))} />
        </div>
      </div>
    </AdminLayout>
  )
}

function OpsCard({ label, value, sub, loading, icon: Icon }: { label: string; value: number | undefined; sub: string; loading: boolean; icon: typeof Activity }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <span className="text-sm text-muted-foreground">{label}</span>
        <Icon className="h-5 w-5 text-muted-foreground" />
      </div>
      <p aria-live="polite" className="mt-3 text-3xl font-bold tabular-nums">{loading ? "—" : typeof value === "number" ? value : "—"}</p>
      <p className="mt-1 text-xs text-muted-foreground">{loading ? "불러오는 중…" : sub}</p>
    </div>
  )
}

function ActivityList({ title, loading, empty, items }: { title: string; loading: boolean; empty: boolean; items: { title: string; sub: string; date: string }[] }) {
  return (
    <section className="rounded-2xl border border-border bg-card shadow-sm">
      <div className="border-b border-border px-5 py-4"><h2 className="font-semibold">{title}</h2></div>
      <div className="divide-y divide-border">
        {loading ? <p className="p-5 text-sm text-muted-foreground">불러오는 중...</p> :
          empty ? <p className="p-5 text-sm text-muted-foreground">최근 활동이 없습니다.</p> :
          items.map((item, i) => (
            <div key={i} className="px-5 py-4">
              <p className="truncate text-sm font-medium">{item.title}</p>
              <p className="mt-1 truncate text-xs text-muted-foreground">{item.sub} · {new Date(item.date).toLocaleString("ko-KR")}</p>
            </div>
          ))}
      </div>
    </section>
  )
}
