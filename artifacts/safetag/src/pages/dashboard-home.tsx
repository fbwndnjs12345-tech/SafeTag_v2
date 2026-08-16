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
import { useAuth } from "@/hooks/use-auth"
import { useItems } from "@/hooks/use-items"
import { ITEM_STATUSES, ITEM_CATEGORIES } from "@/constants"
import { fetchDashboardActivity } from "@/lib/items"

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

const quickActions = [
  {
    href: "/dashboard/register",
    label: "물건 등록",
    icon: PlusCircle,
    description: "새 물건에 QR 태그 달기",
    color: "bg-primary text-white hover:bg-primary/90",
  },
  {
    href: "/dashboard/items",
    label: "내 물건",
    icon: Package,
    description: "등록된 물건 관리하기",
    color: "bg-secondary text-secondary-foreground hover:bg-secondary/80",
  },
  {
    href: "/dashboard/settings",
    label: "설정",
    icon: Tag,
    description: "프로필 및 설정 관리",
    color: "bg-secondary text-secondary-foreground hover:bg-secondary/80",
  },
]

export default function DashboardPage() {
  const { user } = useAuth()
  const displayName = (user?.user_metadata?.full_name as string | undefined) ?? user?.email ?? "사용자"
  const { data: items = [], isLoading: isItemsLoading } = useItems()
  const { data: activity = [], isLoading: isActivityLoading } = useQuery({
    queryKey: ["dashboard-activity", user?.id],
    queryFn: () => fetchDashboardActivity(5),
    enabled: !!user,
  })

  const lostItems = items.filter((i) => i.status === "lost")
  const scanCount = activity.filter((entry) => entry.type === "scan").length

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
      value: scanCount,
      icon: Scan,
      color: "bg-warning/10 text-warning",
      trend: scanCount > 0 ? "전체" : "아직 없음",
    },
  ]

  return (
    <div className="mx-auto max-w-6xl space-y-8 animate-fade-in">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <p className="text-sm text-muted-foreground">안녕하세요,</p>
            <span className="text-sm">👋</span>
          </div>
          <h1 className="text-2xl font-extrabold text-foreground md:text-3xl">{displayName}님</h1>
        </div>
        <Link href="/dashboard/register">
          <Button size="sm" className="shrink-0 gap-2">
            <PlusCircle className="h-4 w-4" />
            <span className="hidden sm:inline">물건 등록</span>
          </Button>
        </Link>
      </div>

      {lostItems.length > 0 && (
        <div className="flex items-start gap-3 rounded-2xl border border-destructive/30 bg-destructive/5 p-4">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-destructive">분실 물건이 있습니다</p>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {lostItems.map((i) => i.name).join(", ")} 의 QR 스캔을 기다리는 중입니다.
            </p>
          </div>
          <Link href="/dashboard/items">
            <Button
              variant="outline"
              size="sm"
              className="shrink-0 border-destructive/30 text-destructive hover:bg-destructive/10 text-xs"
            >
              확인
            </Button>
          </Link>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {isItemsLoading
          ? Array.from({ length: 4 }).map((_, i) => (
              <Card key={i} className="overflow-hidden">
                <CardContent className="space-y-3 p-5">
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
                        <p className="text-xs font-medium text-muted-foreground">{stat.title}</p>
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-4">
          <h2 className="text-lg font-bold">빠른 실행</h2>
          <div className="space-y-3">
            {quickActions.map((action) => {
              const Icon = action.icon
              return (
                <Link key={action.href} href={action.href}>
                  <div className={`flex cursor-pointer items-center gap-4 rounded-2xl p-4 transition-all shadow-soft active:scale-[0.98] ${action.color}`}>
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/20">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold">{action.label}</p>
                      <p className="mt-0.5 truncate text-xs opacity-80">{action.description}</p>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 opacity-60" />
                  </div>
                </Link>
              )
            })}
          </div>
        </div>

        <div className="space-y-4 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">최근 활동</h2>
            <Link href="/dashboard/activity">
              <Button variant="ghost" size="sm" className="gap-1 text-xs text-muted-foreground">
                전체 보기 <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>

          {isActivityLoading ? (
            <Card>
              <CardContent className="p-0">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className={`flex items-start gap-4 p-4 ${i < 2 ? "border-b border-border" : ""}`}>
                    <Skeleton className="h-9 w-9 shrink-0 rounded-xl" />
                    <div className="min-w-0 flex-1 space-y-2">
                      <Skeleton className="h-4 w-2/3" />
                      <Skeleton className="h-3 w-full" />
                    </div>
                    <Skeleton className="h-3 w-16 shrink-0" />
                  </div>
                ))}
              </CardContent>
            </Card>
          ) : activity.length === 0 ? (
            <Card>
              <CardContent className="p-6">
                <EmptyState
                  icon={<Bell className="h-8 w-8" />}
                  title="아직 활동 내역이 없습니다."
                  description="QR 스캔, 알림, 메시지 같은 실제 활동이 생기면 여기에 표시됩니다."
                />
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="p-0">
                {activity.map((entry, i) => {
                  const { icon: Icon, color } = getActivityIcon(entry.type)
                  return (
                    <div
                      key={entry.id}
                      className={`flex items-start gap-4 p-4 ${i < activity.length - 1 ? "border-b border-border" : ""}`}
                    >
                      <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${color}`}>
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">{entry.itemName}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">{entry.message}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
                        <Clock className="h-3 w-3" />
                        <span>{formatDate(entry.createdAt)}</span>
                      </div>
                    </div>
                  )
                })}
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">최근 등록 물건</h2>
          <Link href="/dashboard/items">
            <Button variant="ghost" size="sm" className="gap-1 text-xs text-muted-foreground">
              전체 보기 <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </div>

        {isItemsLoading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Card key={i} className="overflow-hidden">
                <Skeleton className="h-32 w-full rounded-none" />
                <CardContent className="space-y-2 p-4">
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-3 w-1/3" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : items.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center gap-3 p-8 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-muted">
                <Package className="h-6 w-6 text-muted-foreground" />
              </div>
              <p className="text-sm font-medium">등록된 물건이 없습니다.</p>
              <Link href="/dashboard/register">
                <Button size="sm" className="gap-2">
                  <PlusCircle className="h-4 w-4" />
                  첫 물건 등록하기
                </Button>
              </Link>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.slice(0, 3).map((item) => {
              const statusInfo = ITEM_STATUSES[item.status]
              const badgeVariant = item.status === "active" ? "success" : item.status === "lost" ? "destructive" : "default"
              return (
                <Link key={item.id} href={`/dashboard/items/${item.id}/qr`}>
                  <Card className="cursor-pointer overflow-hidden transition-shadow hover:shadow-soft-lg">
                    <div className="flex h-32 items-center justify-center overflow-hidden bg-gradient-to-br from-primary/5 to-primary/10">
                      {item.imageUrl ? (
                        <img src={item.imageUrl} alt={item.name} className="h-full w-full object-cover" />
                      ) : (
                        <QrCode className="h-12 w-12 text-primary/30" />
                      )}
                    </div>
                    <CardContent className="space-y-2.5 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold">{item.name}</p>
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
