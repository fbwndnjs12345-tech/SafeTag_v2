import { useQuery } from "@tanstack/react-query"
import { Link } from "wouter"
import {
  Package,
  AlertTriangle,
  CheckCircle2,
  QrCode,
  ArrowRight,
  Scan,
  Plus,
  ShieldCheck,
} from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { useAuth } from "@/hooks/use-auth"
import { useItems } from "@/hooks/use-items"
import { ITEM_STATUSES, ITEM_CATEGORIES } from "@/constants"
import { fetchDashboardScanCount } from "@/lib/items"
import { getUserDisplayName } from "@/lib/user-display"
import { useLanguage } from "@/lib/language"

const categoryLabel = (cat: string) =>
  ITEM_CATEGORIES.find((c) => c.value === cat)?.label ?? cat

export default function DashboardPage() {
  const { user } = useAuth()
  const { t } = useLanguage()
  const displayName = getUserDisplayName(user)
  const { data: items = [], isLoading: isItemsLoading } = useItems()
  const { data: scanCount = 0 } = useQuery({
    queryKey: ["dashboard-scan-count", user?.id],
    queryFn: fetchDashboardScanCount,
    enabled: !!user,
  })

  const lostItems = items.filter((item) => item.status === "lost")
  const recoveredCount = items.filter((item) => item.status === "recovered").length
  const stats = [
    { title: t("등록된 물건"), value: items.length, icon: Package, tone: "blue", caption: t("내가 등록한 물건") },
    { title: t("분실 중"), value: lostItems.length, icon: AlertTriangle, tone: "red", caption: t("확인이 필요한 물건") },
    { title: t("찾은 물건"), value: recoveredCount, icon: CheckCircle2, tone: "green", caption: t("회수 완료") },
    { title: t("QR 스캔"), value: scanCount, icon: Scan, tone: "amber", caption: t("누적 스캔 횟수") },
  ]

  return (
    <div className="dashboard-home-page ui-page mx-auto w-full max-w-6xl space-y-7 pt-3 sm:space-y-9 sm:pt-5 animate-fade-in">
      <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 space-y-2">
          <p className="flex items-center gap-2 text-sm font-semibold text-primary">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            SafeTag · 내 물건 관리
          </p>
          <h1 className="text-2xl font-bold leading-tight tracking-tight text-foreground sm:text-3xl">
            {t("안녕하세요")}, {displayName}{t("님")} 👋
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            {t("SafeTag에서 내 물건과 분실물 정보를 한눈에 관리하세요.")}
          </p>
        </div>
        <Link href="/dashboard/items" className="shrink-0">
          <Button className="h-11 w-full gap-2 rounded-xl px-4 sm:w-auto">
            <Plus className="h-4 w-4" />
            물건 등록하기
          </Button>
        </Link>
      </header>

      <section aria-label="빠른 작업" className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Link href="/dashboard/items" className="group min-w-0">
          <div className="flex h-full min-h-[112px] items-center gap-4 rounded-2xl border border-primary/15 bg-primary/[0.055] p-4 transition-colors hover:bg-primary/[0.09] sm:p-5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
              <Plus className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-foreground">새 물건 등록</p>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">내 물건을 등록하고 QR로 안전하게 관리하세요.</p>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-primary transition-transform group-hover:translate-x-1" aria-hidden="true" />
          </div>
        </Link>
        <Link href="/qr-order" className="group min-w-0">
          <div className="flex h-full min-h-[112px] items-center gap-4 rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary/25 hover:bg-muted/30 sm:p-5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-muted text-foreground">
              <QrCode className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-foreground">QR 스티커 주문</p>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">실물 스티커를 부착해 분실에 대비하세요.</p>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-1" aria-hidden="true" />
          </div>
        </Link>
      </section>

      {lostItems.length > 0 && (
        <section aria-label="분실 알림" className="flex flex-col gap-3 rounded-2xl border border-destructive/20 bg-destructive/[0.045] p-4 sm:flex-row sm:items-center sm:p-5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-foreground">분실 상태인 물건이 있어요</p>
            <p className="mt-1 break-words text-sm leading-relaxed text-muted-foreground">
              {lostItems.slice(0, 3).map((item) => item.name).join(", ")}
              {lostItems.length > 3 ? ` 외 ${lostItems.length - 3}개` : ""}의 QR 스캔을 기다리고 있습니다.
            </p>
          </div>
          <Link href="/dashboard/items" className="shrink-0">
            <Button variant="outline" size="sm" className="w-full border-destructive/20 sm:w-auto">분실 물건 확인</Button>
          </Link>
        </section>
      )}

      <section aria-label="내 물건 현황" className="space-y-4">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold tracking-tight sm:text-xl">내 물건 현황</h2>
            <p className="mt-1 text-sm text-muted-foreground">등록한 물건과 회수 현황을 확인하세요.</p>
          </div>
          <span className="hidden text-xs text-muted-foreground sm:inline">요약</span>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
          {isItemsLoading
            ? Array.from({ length: 4 }).map((_, index) => (
                <Card key={index} className="rounded-2xl">
                  <CardContent className="min-h-[138px] space-y-4 p-4 sm:p-5">
                    <Skeleton className="h-10 w-10 rounded-xl" />
                    <Skeleton className="h-3 w-20" />
                    <Skeleton className="h-8 w-12" />
                  </CardContent>
                </Card>
              ))
            : stats.map((stat) => {
                const Icon = stat.icon
                const toneClass = {
                  blue: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
                  red: "bg-red-500/10 text-red-600 dark:text-red-400",
                  green: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
                  amber: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
                }[stat.tone]
                return (
                  <Card key={stat.title} className="ui-focus-card min-w-0 rounded-2xl">
                    <CardContent className="flex min-h-[138px] flex-col justify-between gap-4 p-4 sm:min-h-[154px] sm:p-5">
                      <div className="flex items-center gap-3">
                        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${toneClass}`}>
                          <Icon className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden="true" />
                        </span>
                        <p className="min-w-0 text-sm font-semibold leading-snug text-muted-foreground">{stat.title}</p>
                      </div>
                      <div>
                        <p className="text-3xl font-bold leading-none tracking-tight tabular-nums text-foreground sm:text-4xl">{stat.value}</p>
                        <p className="mt-2 text-xs leading-snug text-muted-foreground">{stat.caption}</p>
                      </div>
                    </CardContent>
                  </Card>
                )
              })}
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold tracking-tight sm:text-xl">{t("최근 등록 물건")}</h2>
            <p className="mt-1 text-sm text-muted-foreground">최근 등록한 물건의 QR과 상태를 빠르게 확인하세요.</p>
          </div>
          <Link href="/dashboard/items" className="shrink-0">
            <Button variant="ghost" size="sm" className="gap-1 rounded-lg px-2 text-sm text-muted-foreground hover:text-foreground sm:px-3">
              {t("전체 보기")} <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </Link>
        </div>

        {isItemsLoading ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <Card key={index} className="overflow-hidden rounded-2xl">
                <Skeleton className="h-32 w-full rounded-none" />
                <CardContent className="space-y-3 p-4"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-3 w-1/3" /></CardContent>
              </Card>
            ))}
          </div>
        ) : items.length === 0 ? (
          <Card className="rounded-2xl border-dashed">
            <CardContent className="flex flex-col items-center gap-4 px-5 py-10 text-center sm:py-12">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
                <Package className="h-6 w-6" aria-hidden="true" />
              </div>
              <div className="max-w-sm space-y-1">
                <p className="font-semibold">{t("등록된 물건이 없습니다.")}</p>
                <p className="text-sm leading-relaxed text-muted-foreground">첫 물건을 등록하면 QR과 분실 상태를 이곳에서 관리할 수 있어요.</p>
              </div>
              <Link href="/dashboard/items">
                <Button className="mt-1 gap-2 rounded-xl"><Plus className="h-4 w-4" />물건 등록하기</Button>
              </Link>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 sm:gap-4">
            {items.slice(0, 3).map((item) => {
              const statusInfo = ITEM_STATUSES[item.status]
              const badgeVariant = item.status === "active" ? "success" : item.status === "lost" ? "destructive" : "default"
              return (
                <Link key={item.id} href={`/dashboard/items?item=${encodeURIComponent(item.id)}&view=qr`} className="group block min-w-0">
                  <Card className="ui-focus-card h-full overflow-hidden rounded-2xl transition-colors group-hover:border-primary/25">
                    <div className="relative flex h-36 items-center justify-center overflow-hidden bg-muted/45 sm:h-40">
                      {item.imageUrl ? (
                        <img src={item.imageUrl} alt={item.name} loading="lazy" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.025]" />
                      ) : (
                        <div className="flex flex-col items-center gap-2 text-muted-foreground/60">
                          <QrCode className="h-9 w-9" aria-hidden="true" />
                          <span className="text-xs">SafeTag QR</span>
                        </div>
                      )}
                      <Badge variant={badgeVariant} className="absolute right-3 top-3 rounded-lg px-2.5 py-1 text-xs font-semibold shadow-sm">
                        {statusInfo?.label ?? item.status}
                      </Badge>
                    </div>
                    <CardContent className="flex items-center justify-between gap-3 p-4">
                      <div className="min-w-0">
                        <p className="truncate font-semibold leading-5 text-foreground">{item.name}</p>
                        <p className="mt-1 text-sm text-muted-foreground">{categoryLabel(item.category)}</p>
                      </div>
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground transition-colors group-hover:bg-primary/10 group-hover:text-primary">
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </span>
                    </CardContent>
                  </Card>
                </Link>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
