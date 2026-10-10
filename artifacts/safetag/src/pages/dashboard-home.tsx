import { useQuery } from "@tanstack/react-query"
import { Link } from "wouter"
import {
  Package,
  AlertTriangle,
  CheckCircle2,
  QrCode,
  PlusCircle,
  ArrowRight,
  TrendingUp,
  Scan,
  Clock,
  Bell,
  Tag,
  Activity,
} from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { EmptyState } from "@/components/ui/feedback"
import { PageHeader } from "@/components/ui/page-header"
import { useAuth } from "@/hooks/use-auth"
import { useItems } from "@/hooks/use-items"
import { ITEM_STATUSES, ITEM_CATEGORIES } from "@/constants"
import { fetchDashboardActivity, fetchDashboardScanCount } from "@/lib/items"
import { getUserDisplayName } from "@/lib/user-display"
import { useLanguage } from "@/lib/language"

const categoryLabel = (cat: string) =>
  ITEM_CATEGORIES.find((c) => c.value === cat)?.label ?? cat

function getActivityIcon(type: string) {
  switch (type) {
    case "scan":
      return { icon: Scan, color: "bg-primary/10 text-primary" }
    case "notification":
      return { icon: Bell, color: "bg-warning/10 text-warning" }
    case "recovered":
      return { icon: CheckCircle2, color: "bg-success/10 text-success" }
    case "registered":
      return { icon: PlusCircle, color: "bg-primary/10 text-primary" }
    case "lost":
      return { icon: AlertTriangle, color: "bg-destructive/10 text-destructive" }
    default:
      return { icon: Activity, color: "bg-muted text-muted-foreground" }
  }
}

function formatDate(dateStr: string) {
  const d = new Date(dateStr)
  const now = new Date()
  const diff = now.getTime() - d.getTime()
  const days = Math.floor(diff / 86400000)
  if (days === 0) return "오늘"
  if (days === 1) return "어제"
  if (days < 7) return `${days}일 전`
  return d.toLocaleDateString("ko-KR", { month: "short", day: "numeric" })
}

export default function DashboardPage() {
  const { user } = useAuth()
  const { t } = useLanguage()
  const displayName = getUserDisplayName(user)
  const { data: items = [], isLoading: isItemsLoading } = useItems()
  const { data: activity = [], isLoading: isActivityLoading } = useQuery({
    queryKey: ["dashboard-activity", user?.id],
    queryFn: () => fetchDashboardActivity(5),
    enabled: !!user,
  })

  const { data: scanCount = 0 } = useQuery({
    queryKey: ["dashboard-scan-count", user?.id],
    queryFn: fetchDashboardScanCount,
    enabled: !!user,
  })

  const lostItems = items.filter((i) => i.status === "lost")
  const stats = [
    { title: t("등록된 물건"), value: items.length, icon: Package, color: "bg-primary/10 text-primary", trend: t("전체") },
    { title: t("분실 중"), value: items.filter((i) => i.status === "lost").length, icon: AlertTriangle, color: "bg-destructive/10 text-destructive", trend: t("확인 필요") },
    { title: t("찾은 물건"), value: items.filter((i) => i.status === "recovered").length, icon: CheckCircle2, color: "bg-success/10 text-success", trend: t("전체") },
    { title: t("QR 스캔"), value: scanCount, icon: Scan, color: "bg-warning/10 text-warning", trend: scanCount > 0 ? t("전체") : t("아직 없음") },
  ]

  return (
    <div className="dashboard-home-page ui-page max-w-6xl space-y-4 pt-4 sm:pt-5 lg:pt-6 md:space-y-5 animate-fade-in">
      <PageHeader
        title={t("안녕하세요") + ", " + displayName + "님 👋"}
        description={t("SafeTag에서 내 물건과 분실물 정보를 한눈에 관리하세요.")}
      />

      <Link href="/qr-order" className="ui-focus-card block rounded-2xl border border-primary/20 bg-primary/5 p-3.5 sm:p-4 transition-colors hover:bg-primary/10"><div className="flex items-center justify-between gap-4"><div className="min-w-0"><p className="text-sm font-bold text-primary">SafeTag QR 스티커가 필요하신가요?</p><p className="mt-1 text-sm text-muted-foreground">실물 QR 스티커를 주문하고 배송받은 뒤 물건에 부착하세요.</p></div><div className="flex shrink-0 items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground">QR 구매 <ArrowRight className="h-4 w-4"/></div></div></Link>

      {lostItems.length > 0 && (
        <div className="flex items-start gap-3 rounded-2xl border border-destructive/30 bg-destructive/5 p-4">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" />
          <div className="min-w-0 flex-1"><p className="text-sm font-semibold text-destructive">분실 물건이 있습니다</p><p className="mt-0.5 break-words text-sm text-muted-foreground">{lostItems.map((i) => i.name).join(", ")} 의 QR 스캔을 기다리는 중입니다.</p></div>
          <Link href="/dashboard/items"><Button variant="outline" size="sm" className="shrink-0 border-destructive/30 text-destructive hover:bg-destructive/10 text-xs">확인</Button></Link>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {isItemsLoading
          ? Array.from({ length: 4 }).map((_, i) => (
              <Card key={i} className="overflow-hidden"><CardContent className="flex min-h-[120px] flex-col justify-center space-y-3 p-4"><Skeleton className="h-3 w-20" /><Skeleton className="h-8 w-12" /><Skeleton className="h-3 w-14" /></CardContent></Card>
            ))
          : stats.map((stat) => {
              const Icon = stat.icon
              return (
                <Card key={stat.title} className="ui-focus-card overflow-hidden">
                  <CardContent className="flex min-h-[112px] items-center justify-center px-4 py-3">
                    <div className="flex w-full flex-col items-center justify-center gap-2 text-center">
                      <div className="flex flex-col items-center space-y-2">
                        <p className="text-xs font-medium text-muted-foreground">{stat.title}</p>
                        <p className="text-3xl font-extrabold leading-none">{stat.value}</p>
                        <div className="flex items-center justify-center gap-1"><TrendingUp className="h-3 w-3 text-muted-foreground" /><span className="text-xs text-muted-foreground">{stat.trend}</span></div>
                      </div>
                      <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${stat.color}`}><Icon className="h-5 w-5" /></div>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
      </div>

      <div className="space-y-3 pt-0.5">
        <div className="flex items-center justify-between"><h2 className="text-lg font-bold tracking-tight">{t("최근 등록 물건")}</h2><Link href="/dashboard/items"><Button variant="ghost" size="sm" className="gap-1 text-xs text-muted-foreground">{t("전체 보기")} <ArrowRight className="h-3.5 w-3.5" /></Button></Link></div>
        {isItemsLoading ? <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 3 }).map((_, i) => <Card key={i} className="overflow-hidden"><Skeleton className="h-32 w-full rounded-none" /><CardContent className="space-y-2 p-4"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-3 w-1/3" /></CardContent></Card>)}</div> : items.length === 0 ? <Card><CardContent className="flex flex-col items-center gap-3 p-8 text-center"><div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-muted"><Package className="h-6 w-6 text-muted-foreground" /></div><p className="text-sm font-medium">{t("등록된 물건이 없습니다.")}</p></CardContent></Card> : <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">{items.slice(0, 3).map((item) => { const statusInfo = ITEM_STATUSES[item.status]; const badgeVariant = item.status === "active" ? "success" : item.status === "lost" ? "destructive" : "default"; return <Link key={item.id} href={`/dashboard/items?item=${encodeURIComponent(item.id)}&view=qr`}><Card className="cursor-pointer overflow-hidden transition-shadow hover:shadow-soft-lg"><div className="flex h-24 items-center justify-center overflow-hidden bg-gradient-to-br from-primary/5 to-primary/10">{item.imageUrl ? <img src={item.imageUrl} alt={item.name} className="h-full w-full object-cover" /> : <QrCode className="h-12 w-12 text-primary/30" />}</div><CardContent className="space-y-2.5 p-4"><div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="truncate text-sm font-semibold">{item.name}</p><p className="text-xs text-muted-foreground">{categoryLabel(item.category)}</p></div><Badge variant={badgeVariant} className="shrink-0 text-xs">{statusInfo?.label ?? item.status}</Badge></div></CardContent></Card></Link> })}</div>}
      </div>
    </div>
  )
}
