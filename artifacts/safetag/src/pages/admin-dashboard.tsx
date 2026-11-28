import { useEffect, useState } from "react"
import { Activity, MessageSquare, Package, Users, QrCode, Flag, LifeBuoy, ShoppingCart, ArrowUpRight } from "lucide-react"
import { Link } from "wouter"
import { supabase } from "@/lib/supabase"
import AdminLayout from "@/components/admin/admin-layout"
import { getAdminCount, useAdminItems, useAdminMessages, useAdminScans, useAdminUsers } from "@/hooks/use-admin-data"
import { useAdminOperationsSummary } from "@/hooks/use-admin-operations"

const cards = [
  { key: "users", label: "전체 가입자", icon: Users },
  { key: "items", label: "전체 등록 소지품", icon: Package },
  { key: "scans", label: "누적 QR 스캔", icon: Activity },
  { key: "messages", label: "미처리 고객 대응", icon: MessageSquare },
] as const

export default function AdminDashboardPage() {
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [error, setError] = useState<Error | null>(null)
  const [daily, setDaily] = useState({ usersToday: 0, usersYesterday: 0, scansToday: 0, lostItems: 0 })
  const users = useAdminUsers(5)
  const items = useAdminItems(5)
  const scans = useAdminScans(5)
  const messages = useAdminMessages(5)
  const ops = useAdminOperationsSummary()

  useEffect(() => {
    Promise.all(cards.map(async ({ key }) => [key, await getAdminCount(key)]))
      .then(values => setCounts(Object.fromEntries(values)))
      .catch(setError)
  }, [])

  useEffect(() => {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const yesterday = new Date(today)
    yesterday.setDate(yesterday.getDate() - 1)
    Promise.all([
      supabase.from("users").select("id", { count: "exact", head: true }).gte("created_at", today.toISOString()),
      supabase.from("users").select("id", { count: "exact", head: true }).gte("created_at", yesterday.toISOString()).lt("created_at", today.toISOString()),
      supabase.from("scans").select("id", { count: "exact", head: true }).gte("created_at", today.toISOString()),
      supabase.from("items").select("id", { count: "exact", head: true }).eq("status", "lost"),
    ]).then(([todayUsers, yesterdayUsers, todayScans, lostItems]) => {
      const failed = [todayUsers, yesterdayUsers, todayScans, lostItems].find(result => result.error)
      if (failed?.error) throw failed.error
      setDaily({ usersToday: todayUsers.count ?? 0, usersYesterday: yesterdayUsers.count ?? 0, scansToday: todayScans.count ?? 0, lostItems: lostItems.count ?? 0 })
    }).catch(cause => setError(cause instanceof Error ? cause : new Error("일일 통계를 불러오지 못했습니다.")))
  }, [])

  const loading = users.loading || items.loading || scans.loading || messages.loading
  const queryError = error || users.error || items.error || scans.error || messages.error

  return (
    <AdminLayout>
      <div className="space-y-6" style={{color:"#191F28"}}>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">대시보드</h1>
          <p className="mt-1 text-sm text-muted-foreground">SafeTag 운영 현황과 처리해야 할 항목을 한눈에 확인합니다.</p>
        </div>

        {queryError && (
          <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
            일부 데이터를 불러오지 못했습니다. 잠시 후 다시 시도해주세요.
          </div>
        )}

        <div className="flex flex-wrap gap-3">
          {cards.map(({ key, label, icon: Icon }) => (
            <div key={key} className="rounded-2xl border border-border bg-card p-5 shadow-sm" style={{flex:"1 1 220px",minWidth:0,backgroundColor:"#FFFFFF",border:"1px solid #E5E8EB",borderRadius:20,padding:20}}>
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">{label}</span>
                <Icon className="h-5 w-5 text-muted-foreground" />
              </div>
              <p className="mt-3 text-3xl font-bold" style={{color:"#191F28"}}>{loading ? "—" : key==="messages" ? (ops.data.support_open??0)+(ops.data.reports_open??0) : counts[key] ?? 0}</p>{key==="users" ? <p className="mt-2 text-xs" style={{color:"#6B7684"}}>오늘 신규 {daily.usersToday}명 · 전일 대비 {daily.usersToday-daily.usersYesterday>=0?"+":""}{daily.usersToday-daily.usersYesterday}명</p> : key==="scans" ? <p className="mt-2 text-xs" style={{color:"#6B7684"}}>오늘 스캔 {daily.scansToday}건</p> : key==="items" ? <p className="mt-2 text-xs" style={{color:"#6B7684"}}>현재 분실 신고 {daily.lostItems}건</p> : <p className="mt-2 text-xs" style={{color:"#6B7684"}}>미답변 문의 {ops.data.support_open??0}건 · 미처리 신고 {ops.data.reports_open??0}건</p> }
            </div>
          ))}
        </div>

        <section className="rounded-2xl border bg-white p-5" style={{borderColor:"#E5E8EB",borderRadius:20}}>
          <div className="mb-4 flex items-center justify-between"><div><h2 className="text-base font-bold">긴급 처리 대기열</h2><p className="mt-1 text-xs" style={{color:"#6B7684"}}>운영자의 즉시 조치가 필요한 항목</p></div><span className="rounded-full px-2.5 py-1 text-xs font-bold" style={{backgroundColor:"#FFF0F1",color:"#F04452"}}>{(ops.data.support_open??0)+(ops.data.reports_open??0)}건 대기</span></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Link href="/admin/support" className="flex items-center justify-between rounded-xl p-4" style={{backgroundColor:(ops.data.support_open??0)>0?"#FFF0F1":"#F7F8FA"}}><div><p className="text-sm font-semibold">미답변 고객센터 문의</p><p className="mt-1 text-2xl font-bold" style={{color:(ops.data.support_open??0)>0?"#F04452":"#191F28"}}>{ops.data.support_open??0}건</p></div><span className="text-sm font-semibold" style={{color:"#3182F6"}}>바로 답변하기 <ArrowUpRight size={16} className="inline"/></span></Link>
            <Link href="/admin/reports" className="flex items-center justify-between rounded-xl p-4" style={{backgroundColor:(ops.data.reports_open??0)>0?"#FFF0F1":"#F7F8FA"}}><div><p className="text-sm font-semibold">미처리 신고</p><p className="mt-1 text-2xl font-bold" style={{color:(ops.data.reports_open??0)>0?"#F04452":"#191F28"}}>{ops.data.reports_open??0}건</p></div><span className="text-sm font-semibold" style={{color:"#3182F6"}}>상세 확인 <ArrowUpRight size={16} className="inline"/></span></Link>
            <Link href="/admin/scans" className="flex items-center justify-between rounded-xl p-4 sm:col-span-2" style={{backgroundColor:"#F7F8FA"}}><div><p className="text-sm font-semibold">최근 QR 스캔 확인</p><p className="mt-1 text-xs" style={{color:"#6B7684"}}>분실 물품 관련 스캔 기록을 확인하세요.</p></div><span className="text-sm font-semibold" style={{color:"#3182F6"}}>상세 확인 <ArrowUpRight size={16} className="inline"/></span></Link>
          </div>
        </section>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <OpsCard label="QR 재고" value={ops.data.qr_available} sub={`등록 ${ops.data.qr_registered ?? 0}`} icon={QrCode} />
          <OpsCard label="미처리 신고" value={ops.data.reports_open} sub="신고 관리" icon={Flag} />
          <OpsCard label="미완료 QR 주문" value={ops.data.orders_open} sub="결제·준비·배송 진행 중" icon={ShoppingCart} />
          <OpsCard label="24시간 스캔" value={ops.data.scans_24h} sub={`24시간 메시지 ${ops.data.messages_24h ?? 0}건`} icon={Activity} />
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <OpsCard label="미처리 고객센터" value={ops.data.support_open} sub="접수·처리 중 문의" icon={LifeBuoy} />
          <OpsCard label="활성 사용자" value={ops.data.active_users} sub={`전체 사용자 ${ops.data.users ?? 0}명`} icon={Users} />
          <OpsCard label="활성 물품" value={ops.data.active_items} sub={`전체 물품 ${ops.data.items ?? 0}개`} icon={Package} />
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

function OpsCard({ label, value, sub, icon: Icon }: { label: string; value: number | undefined; sub: string; icon: typeof Activity }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <span className="text-sm text-muted-foreground">{label}</span>
        <Icon className="h-5 w-5 text-muted-foreground" />
      </div>
      <p className="mt-3 text-3xl font-bold">{typeof value === "number" ? value : 0}</p>
      <p className="mt-1 text-xs text-muted-foreground">{sub}</p>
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
