import { useQuery } from "@tanstack/react-query"
import { Link } from "wouter"
import {
  Package,
  AlertTriangle,
  CheckCircle2,
  QrCode,
  ArrowRight,
  Scan,
} from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { PageHeader } from "@/components/ui/page-header"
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
  const { data: items = [], isLoading: isItemsLoading, isError: itemsError, refetch: refetchItems } = useItems()
  const { data: scanCount = 0, isLoading: isScanCountLoading, isError: scanCountError, refetch: refetchScanCount } = useQuery({
    queryKey: ["dashboard-scan-count", user?.id],
    queryFn: fetchDashboardScanCount,
    enabled: !!user,
  })

  const lostItems = items.filter((i) => i.status === "lost")
  const stats = [
    { title: t("등록된 물건"), value: items.length, isLoading: isItemsLoading, hasError: itemsError, icon: Package, color: "bg-primary/10 text-primary", description: t("내가 등록한 물건") },
    { title: t("분실 중"), value: lostItems.length, isLoading: isItemsLoading, hasError: itemsError, icon: AlertTriangle, color: "bg-destructive/10 text-destructive", description: t("확인이 필요한 물건") },
    { title: t("찾은 물건"), value: items.filter((i) => i.status === "recovered").length, isLoading: isItemsLoading, hasError: itemsError, icon: CheckCircle2, color: "bg-success/10 text-success", description: t("회수 완료") },
    { title: t("QR 스캔"), value: scanCount, isLoading: isScanCountLoading, hasError: scanCountError, icon: Scan, color: "bg-warning/10 text-warning", description: t("누적 스캔 횟수") },
  ]

  return (
    <div className="dashboard-home-page w-full min-w-0 space-y-6 pt-0 sm:space-y-7 lg:space-y-8 animate-fade-in">
      <PageHeader
        title={t("안녕하세요") + ", " + displayName + "님 👋"}
        description={t("SafeTag에서 내 물건과 분실물 정보를 한눈에 관리하세요.")}
      />

      {(itemsError || scanCountError) && (
        <div role="alert" className="flex min-w-0 flex-col gap-3 rounded-2xl border border-destructive/20 bg-destructive/[0.04] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-foreground">일부 대시보드 데이터를 불러오지 못했습니다.</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">표시되지 않는 값은 0이 아니라 ‘—’로 표시됩니다. 연결을 확인하고 다시 시도해주세요.</p>
          </div>
          <Button type="button" variant="outline" size="sm" className="shrink-0" onClick={() => { if (itemsError) void refetchItems(); if (scanCountError) void refetchScanCount() }}>
            다시 불러오기
          </Button>
        </div>
      )}

      <Link href="/qr-order" className="dashboard-qr-cta ui-focus-card group block rounded-2xl border border-primary/15 bg-primary/[0.035] p-4 transition-colors hover:bg-primary/[0.07] sm:p-5">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <p className="text-sm font-semibold tracking-tight text-foreground sm:text-base">SafeTag QR 스티커가 필요하신가요?</p>
            <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">실물 QR 스티커를 주문해 소중한 물건에 부착해 보세요.</p>
          </div>
          <div className="flex shrink-0 items-center gap-2 rounded-xl bg-primary px-3.5 py-2.5 text-sm font-semibold text-primary-foreground transition-transform group-hover:translate-x-0.5 sm:px-4">
            QR 구매 <ArrowRight className="h-4 w-4" />
          </div>
        </div>
      </Link>

      {lostItems.length > 0 && (
        <div className="flex items-start gap-3 rounded-2xl border border-destructive/20 bg-destructive/[0.04] p-4 sm:p-5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
            <AlertTriangle className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1 pt-0.5">
            <p className="text-sm font-semibold text-foreground">분실 상태인 물건이 있어요</p>
            <p className="mt-1 break-words text-sm leading-relaxed text-muted-foreground">{lostItems.map((i) => i.name).join(", ")}의 QR 스캔을 기다리고 있습니다.</p>
          </div>
          <Link href="/dashboard/items"><Button variant="outline" size="sm" className="shrink-0 text-xs">확인하기</Button></Link>
        </div>
      )}

      <section aria-label="내 물건 통계" className="space-y-3">
        <div className="flex items-end justify-between gap-3">
          <h2 className="text-base font-bold tracking-tight sm:text-lg">내 물건 현황</h2>
          <span className="text-xs text-muted-foreground">실시간 요약</span>
        </div>
        <div className="dashboard-stat-grid">
          {isItemsLoading
            ? Array.from({ length: 4 }).map((_, i) => (
                <Card key={i} className="overflow-hidden rounded-2xl"><CardContent className="min-h-[142px] space-y-4 p-4 sm:min-h-[154px] sm:p-5"><Skeleton className="h-9 w-9 rounded-xl" /><Skeleton className="h-3 w-20" /><Skeleton className="h-8 w-12" /></CardContent></Card>
              ))
            : stats.map((stat) => {
                const Icon = stat.icon
                return (
                  <Card key={stat.title} className="dashboard-stat-card ui-focus-card h-full overflow-hidden rounded-2xl border-border/70 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
                    <CardContent className="flex min-h-[132px] flex-col justify-between gap-4 p-4 sm:min-h-[144px] sm:p-5">
                      <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                        <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${stat.color}`}>
                          <Icon className="h-[18px] w-[18px]" strokeWidth={2} />
                        </div>
                        <p className="dashboard-stat-label min-w-0 text-xs font-semibold leading-snug text-muted-foreground sm:text-sm">{stat.title}</p>
                      </div>
                      <div className="flex min-w-0 items-end justify-between gap-2">
                        <div className="min-w-0">
                          <p className="dashboard-stat-value text-3xl font-bold leading-none tracking-tight tabular-nums text-foreground sm:text-[2rem]">{stat.isLoading || stat.hasError ? "—" : stat.value}</p>
                          <p className="dashboard-stat-description text-[11px] leading-snug text-muted-foreground sm:text-xs">{stat.description}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )
              })}
        </div>
      </section>

      <section className="space-y-3 sm:space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h2 className="text-base font-bold tracking-tight sm:text-lg">{t("최근 등록 물건")}</h2>
            <p className="text-xs text-muted-foreground">최근에 등록한 물건을 확인하세요.</p>
          </div>
          <Link href="/dashboard/items" className="shrink-0">
            <Button variant="ghost" size="sm" className="gap-1 rounded-lg px-2 text-xs text-muted-foreground hover:text-foreground sm:px-3">{t("전체 보기")} <ArrowRight className="h-3.5 w-3.5" /></Button>
          </Link>
        </div>
        {isItemsLoading ? (
          <div className="dashboard-recent-grid grid grid-cols-1 gap-3 sm:gap-4">
            {Array.from({ length: 3 }).map((_, i) => <Card key={i} className="overflow-hidden rounded-2xl"><Skeleton className="h-28 w-full rounded-none sm:h-32" /><CardContent className="space-y-3 p-4"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-3 w-1/3" /></CardContent></Card>)}
          </div>
        ) : itemsError ? (
          <Card className="rounded-2xl border-dashed border-destructive/30">
            <CardContent className="p-6 text-center">
              <p className="text-sm font-semibold">물건 목록을 표시할 수 없습니다.</p>
              <p className="mt-1 text-xs text-muted-foreground">위의 ‘다시 불러오기’를 눌러 다시 시도해주세요.</p>
            </CardContent>
          </Card>
        ) : items.length === 0 ? (
          <Card className="rounded-2xl border-dashed">
            <CardContent className="flex flex-col items-center gap-3 p-8 text-center sm:p-10">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-muted"><Package className="h-6 w-6 text-muted-foreground" /></div>
              <div className="space-y-1"><p className="text-sm font-semibold">{t("등록된 물건이 없습니다.")}</p><p className="text-xs text-muted-foreground">물건을 등록하면 이곳에서 바로 확인할 수 있어요.</p></div>
              <Link href="/dashboard/items"><Button size="sm" className="mt-1 rounded-xl">물건 등록하기 <ArrowRight className="ml-1 h-4 w-4" /></Button></Link>
            </CardContent>
          </Card>
        ) : (
          <div className="dashboard-recent-grid grid grid-cols-1 gap-3 sm:gap-4">
            {items.slice(0, 3).map((item) => {
              const statusInfo = ITEM_STATUSES[item.status]
              const badgeVariant = item.status === "active" ? "success" : item.status === "lost" ? "destructive" : "default"
              return (
                <Link key={item.id} href={`/dashboard/items?item=${encodeURIComponent(item.id)}&view=qr`} className="group block min-w-0">
                  <Card className="h-full cursor-pointer overflow-hidden rounded-2xl border-border/70 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/25 hover:shadow-md">
                    <div className="flex h-28 items-center justify-center overflow-hidden bg-muted/40 sm:h-32">
                      {item.imageUrl ? <img src={item.imageUrl} alt={item.name} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]" /> : <QrCode className="h-10 w-10 text-muted-foreground/35" />}
                    </div>
                    <CardContent className="space-y-3 p-4">
                      <div className="flex min-w-0 items-start justify-between gap-3">
                        <div className="min-w-0 flex-1 space-y-1">
                          <p className="truncate text-sm font-semibold leading-5">{item.name}</p>
                          <p className="text-xs text-muted-foreground">{categoryLabel(item.category)}</p>
                        </div>
                        <Badge variant={badgeVariant} className="shrink-0 rounded-md px-2 py-1 text-[11px] font-medium">{statusInfo?.label ?? item.status}</Badge>
                      </div>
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
