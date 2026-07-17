import { Link } from "wouter"
import {
  Package, AlertTriangle, CheckCircle2, QrCode,
  PlusCircle, ArrowRight, TrendingUp, Scan,
  Clock, Bell, Tag, Activity,
} from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
// Recent-activity feed is still a placeholder — it needs the scans/notifications
// feature (not part of this task) to show real events, so it stays mock for now.
import { mockActivity } from "@/lib/mock-data"
import { useAuth } from "@/hooks/use-auth"
import { useItems } from "@/hooks/use-items"
import { ITEM_STATUSES, ITEM_CATEGORIES } from "@/constants"

const categoryLabel = (cat: string) =>
  ITEM_CATEGORIES.find((c) => c.value === cat)?.label ?? cat

function getActivityIcon(type: string) {
  switch (type) {
    case "scan": return { icon: Scan, color: "bg-primary/10 text-primary" }
    case "recovered": return { icon: CheckCircle2, color: "bg-success/10 text-success" }
    case "registered": return { icon: PlusCircle, color: "bg-primary/10 text-primary" }
    case "lost": return { icon: AlertTriangle, color: "bg-destructive/10 text-destructive" }
    default: return { icon: Activity, color: "bg-muted text-muted-foreground" }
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

const quickActions = [
  { href: "/dashboard/register", label: "물건 등록", icon: PlusCircle, description: "새 물건에 QR 태그 달기", color: "bg-primary text-white hover:bg-primary/90" },
  { href: "/dashboard/items", label: "내 물건", icon: Package, description: "등록된 물건 관리하기", color: "bg-secondary text-secondary-foreground hover:bg-secondary/80" },
  { href: "/dashboard/settings", label: "설정", icon: Tag, description: "프로필 및 설정 관리", color: "bg-secondary text-secondary-foreground hover:bg-secondary/80" },
]

export default function DashboardPage() {
  const { user } = useAuth()
  const displayName = (user?.user_metadata?.full_name as string | undefined) ?? user?.email ?? "사용자"
  const { data: items = [], isLoading } = useItems()
  const lostItems = items.filter((i) => i.status === "lost")

  const stats = [
    {
      title: "등록된 물건",
      value: items.length,
      icon: Package,
      color: "bg-primary/10 text-primary",
      trend: "전체",
    },
    {
      title: "분실 중",
      value: items.filter((i) => i.status === "lost").length,
      icon: AlertTriangle,
      color: "bg-destructive/10 text-destructive",
      trend: "확인 필요",
    },
    {
      title: "찾은 물건",
      value: items.filter((i) => i.status === "recovered").length,
      icon: CheckCircle2,
      color: "bg-success/10 text-success",
      trend: "전체",
    },
    {
      title: "QR 스캔",
      value: 0,
      icon: Scan,
      color: "bg-warning/10 text-warning",
      trend: "아직 없음",
    },
  ]

  return (
    <div className="space-y-8 max-w-6xl mx-auto animate-fade-in">
      {/* Greeting */}
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <p className="text-sm text-muted-foreground">좋은 하루 보내세요,</p>
            <span className="text-sm">👋</span>
          </div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-foreground">
            {displayName}님
          </h1>
        </div>
        <Link href="/dashboard/register">
          <Button size="sm" className="gap-2 shrink-0">
            <PlusCircle className="h-4 w-4" />
            <span className="hidden sm:inline">물건 등록</span>
          </Button>
        </Link>
      </div>

      {/* Lost item alert */}
      {lostItems.length > 0 && (
        <div className="flex items-start gap-3 rounded-2xl border border-destructive/30 bg-destructive/5 p-4">
          <AlertTriangle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-destructive">분실 물건이 있습니다</p>
            <p className="text-sm text-muted-foreground mt-0.5">
              {lostItems.map((i) => i.name).join(", ")} — QR 스캔 대기 중
            </p>
          </div>
          <Link href="/dashboard/items">
            <Button variant="outline" size="sm" className="shrink-0 border-destructive/30 text-destructive hover:bg-destructive/10 text-xs">
              확인
            </Button>
          </Link>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {isLoading
          ? Array.from({ length: 4 }).map((_, i) => (
              <Card key={i} className="overflow-hidden">
                <CardContent className="p-5 space-y-3">
                  <Skeleton className="h-3 w-20" />
                  <Skeleton className="h-8 w-12" />
                  <Skeleton className="h-3 w-14" />
                </CardContent>
              </Card>
            ))
          : stats.map((stat) => {
              const Icon = stat.icon
              return (
                <Card key={stat.title} className="overflow-hidden">
                  <CardContent className="p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-2">
                        <p className="text-xs text-muted-foreground font-medium">{stat.title}</p>
                        <p className="text-3xl font-extrabold">{stat.value}</p>
                        <div className="flex items-center gap-1">
                          <TrendingUp className="h-3 w-3 text-muted-foreground" />
                          <span className="text-xs text-muted-foreground">{stat.trend}</span>
                        </div>
                      </div>
                      <div className={`flex h-11 w-11 items-center justify-center rounded-2xl ${stat.color} shrink-0`}>
                        <Icon className="h-5 w-5" />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Quick Actions */}
        <div className="space-y-4">
          <h2 className="text-lg font-bold">빠른 실행</h2>
          <div className="space-y-3">
            {quickActions.map((action) => {
              const Icon = action.icon
              return (
                <Link key={action.href} href={action.href}>
                  <div className={`flex items-center gap-4 rounded-2xl p-4 cursor-pointer transition-all shadow-soft active:scale-[0.98] ${action.color}`}>
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20 shrink-0">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm">{action.label}</p>
                      <p className="text-xs opacity-80 mt-0.5 truncate">{action.description}</p>
                    </div>
                    <ArrowRight className="h-4 w-4 opacity-60 shrink-0" />
                  </div>
                </Link>
              )
            })}
          </div>
        </div>

        {/* Recent Activity */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">최근 활동</h2>
            <Button variant="ghost" size="sm" className="text-muted-foreground text-xs gap-1">
              전체 보기 <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>

          <Card>
            <CardContent className="p-0">
              {mockActivity.map((activity, i) => {
                const { icon: Icon, color } = getActivityIcon(activity.type)
                return (
                  <div
                    key={activity.id}
                    className={`flex items-start gap-4 p-4 ${i < mockActivity.length - 1 ? "border-b border-border" : ""}`}
                  >
                    <div className={`flex h-9 w-9 items-center justify-center rounded-xl shrink-0 ${color}`}>
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold truncate">{activity.itemName}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">{activity.message}</p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0 text-xs text-muted-foreground">
                      <Clock className="h-3 w-3" />
                      <span>{formatDate(activity.createdAt)}</span>
                    </div>
                  </div>
                )
              })}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Recent items */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">최근 등록 물건</h2>
          <Link href="/dashboard/items">
            <Button variant="ghost" size="sm" className="text-muted-foreground text-xs gap-1">
              전체 보기 <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <Card key={i} className="overflow-hidden">
                <Skeleton className="h-32 w-full rounded-none" />
                <CardContent className="p-4 space-y-2">
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-3 w-1/3" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : items.length === 0 ? (
          <Card>
            <CardContent className="p-8 flex flex-col items-center text-center gap-3">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-muted">
                <Package className="h-6 w-6 text-muted-foreground" />
              </div>
              <p className="text-sm font-medium">아직 등록된 물건이 없습니다.</p>
              <Link href="/dashboard/register">
                <Button size="sm" className="gap-2">
                  <PlusCircle className="h-4 w-4" />
                  첫 물건 등록하기
                </Button>
              </Link>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {items.slice(0, 3).map((item) => {
              const statusInfo = ITEM_STATUSES[item.status]
              const badgeVariant = item.status === "active" ? "success" : item.status === "lost" ? "destructive" : "default"
              return (
                <Link key={item.id} href={`/dashboard/items/${item.id}/qr`}>
                  <Card className="overflow-hidden hover:shadow-soft-lg transition-shadow cursor-pointer">
                    <div className="h-32 bg-gradient-to-br from-primary/5 to-primary/10 flex items-center justify-center overflow-hidden">
                      {item.imageUrl ? (
                        <img src={item.imageUrl} alt={item.name} className="h-full w-full object-cover" />
                      ) : (
                        <QrCode className="h-12 w-12 text-primary/30" />
                      )}
                    </div>
                    <CardContent className="p-4 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-sm truncate">{item.name}</p>
                          <p className="text-xs text-muted-foreground">{categoryLabel(item.category)}</p>
                        </div>
                        <Badge variant={badgeVariant} className="shrink-0 text-xs">
                          {statusInfo.label}
                        </Badge>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
