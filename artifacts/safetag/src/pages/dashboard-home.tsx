import { useQuery } from "@tanstack/react-query"
import { Link } from "wouter"
import {
  Package, AlertTriangle, CheckCircle2, QrCode, ArrowUpRight, Scan,
  Plus, ShoppingBag, ArrowRight, ShieldCheck, Sparkles,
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
  const { data: items = [], isLoading: isItemsLoading } = useItems()
  const { data: scanCount = 0 } = useQuery({
    queryKey: ["dashboard-scan-count", user?.id],
    queryFn: fetchDashboardScanCount,
    enabled: !!user,
  })

  const lostItems = items.filter((i) => i.status === "lost")
  const recoveredCount = items.filter((i) => i.status === "recovered").length
  const stats = [
    { title: t("등록된 물건"), value: items.length, icon: Package, tone: "blue", description: t("내가 등록한 물건") },
    { title: t("분실 중"), value: lostItems.length, icon: AlertTriangle, tone: "amber", description: t("확인이 필요한 물건") },
    { title: t("찾은 물건"), value: recoveredCount, icon: CheckCircle2, tone: "green", description: t("회수 완료") },
    { title: t("QR 스캔"), value: scanCount, icon: Scan, tone: "violet", description: t("누적 스캔 횟수") },
  ]

  return (
    <div className="dashboard-home-page mx-auto w-full max-w-6xl space-y-7 pb-3 pt-1 sm:space-y-9 sm:pt-2 animate-fade-in">
      <PageHeader
        title={t("안녕하세요") + ", " + displayName + "님 👋"}
        description={t("SafeTag에서 내 물건과 분실물 정보를 한눈에 관리하세요.")}
      />

      <section className="relative isolate overflow-hidden rounded-[1.75rem] bg-slate-950 px-5 py-6 text-white shadow-sm sm:px-8 sm:py-8 lg:px-10 lg:py-9">
        <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-20 -z-10 h-64 w-64 rounded-full bg-blue-500/30 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-28 right-1/3 -z-10 h-56 w-56 rounded-full bg-cyan-400/15 blur-3xl" />
        <div className="grid items-center gap-6 md:grid-cols-[minmax(0,1fr)_auto] md:gap-8">
          <div className="max-w-xl space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold text-blue-100">
              <ShieldCheck className="h-3.5 w-3.5" /> SafeTag 보호 센터
            </div>
            <h2 className="max-w-lg text-balance text-2xl font-bold leading-tight tracking-tight text-white sm:text-3xl lg:text-4xl">
              소중한 물건을 더 안전하게 관리하세요.
            </h2>
            <p className="max-w-lg text-sm leading-6 text-slate-300 sm:text-base">
              물건에 QR을 연결해 두면, 분실했을 때 발견자가 안전하게 연락할 수 있어요.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link href="/dashboard/items">
                <Button className="h-11 rounded-xl bg-white px-4 font-semibold text-slate-950 hover:bg-slate-100">
                  <Plus className="mr-2 h-4 w-4" /> 물건 등록하기
                </Button>
              </Link>
              <Link href="/qr-order">
                <Button variant="outline" className="h-11 rounded-xl border-white/25 bg-white/5 px-4 text-white hover:bg-white/10 hover:text-white">
                  QR 스티커 구매 <ArrowUpRight className="ml-2 h-4 w-4" />
                </Button>
              </Link>
            </div>
          </div>
          <div className="hidden h-36 w-36 items-center justify-center rounded-[2rem] border border-white/10 bg-white/[0.06] md:flex lg:h-44 lg:w-44">
            <div className="flex h-24 w-24 items-center justify-center rounded-3xl bg-white text-slate-950 shadow-xl lg:h-28 lg:w-28">
              <QrCode className="h-16 w-16 lg:h-[4.5rem] lg:w-[4.5rem]" strokeWidth={1.5} />
            </div>
          </div>
        </div>
      </section>

      {lostItems.length > 0 && (
        <section className="flex flex-col gap-3 rounded-2xl border border-amber-300/70 bg-amber-50 p-4 dark:border-amber-900 dark:bg-amber-950/30 sm:flex-row sm:items-center sm:p-5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-amber-950 dark:text-amber-100">분실 상태인 물건이 있어요</p>
            <p className="mt-1 break-words text-sm leading-5 text-amber-900/80 dark:text-amber-200/80">
              {lostItems.map((i) => i.name).join(", ")}의 상태와 QR 정보를 확인해 주세요.
            </p>
          </div>
          <Link href="/dashboard/items" className="shrink-0">
            <Button variant="outline" size="sm" className="h-9 rounded-lg border-amber-300 bg-white text-amber-950 hover:bg-amber-100 dark:border-amber-800 dark:bg-transparent dark:text-amber-100">
              확인하기 <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
            </Button>
          </Link>
        </section>
      )}

      <section className="space-y-4" aria-label="내 물건 통계">
        <div className="flex items-end justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">OVERVIEW</p>
            <h2 className="text-lg font-bold tracking-tight sm:text-xl">내 물건 현황</h2>
          </div>
          <span className="pb-0.5 text-xs text-muted-foreground">현재 계정 기준</span>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
          {isItemsLoading
            ? Array.from({ length: 4 }).map((_, i) => (
                <Card key={i} className="rounded-2xl"><CardContent className="space-y-4 p-4 sm:p-5"><Skeleton className="h-10 w-10 rounded-xl" /><Skeleton className="h-3 w-20" /><Skeleton className="h-8 w-12" /></CardContent></Card>
              ))
            : stats.map((stat) => {
                const Icon = stat.icon
                const toneClass = stat.tone === "blue" ? "bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300" : stat.tone === "amber" ? "bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300" : stat.tone === "green" ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300" : "bg-violet-50 text-violet-700 dark:bg-violet-950/50 dark:text-violet-300"
                return (
                  <Card key={stat.title} className="group h-full rounded-2xl border-border/70 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
                    <CardContent className="flex h-full min-h-[142px] flex-col justify-between gap-5 p-4 sm:min-h-[160px] sm:p-5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold leading-snug text-muted-foreground sm:text-sm">{stat.title}</span>
                        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${toneClass}`}><Icon className="h-[19px] w-[19px]" strokeWidth={2} /></span>
                      </div>
                      <div className="flex items-end justify-between gap-2">
                        <div>
                          <p className="text-3xl font-bold leading-none tracking-tight tabular-nums sm:text-4xl">{stat.value}</p>
                          <p className="mt-2 text-xs leading-4 text-muted-foreground">{stat.description}</p>
                        </div>
                        <ArrowUpRight className="mb-1 h-4 w-4 text-muted-foreground/50 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                      </div>
                    </CardContent>
                  </Card>
                )
              })}
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-end justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">YOUR ITEMS</p>
            <h2 className="text-lg font-bold tracking-tight sm:text-xl">{t("최근 등록 물건")}</h2>
            <p className="text-sm leading-5 text-muted-foreground">등록한 물건과 연결된 QR 상태를 확인하세요.</p>
          </div>
          <Link href="/dashboard/items" className="shrink-0">
            <Button variant="ghost" size="sm" className="h-9 gap-1 rounded-lg px-2 text-xs sm:px-3">{t("전체 보기")} <ArrowRight className="h-3.5 w-3.5" /></Button>
          </Link>
        </div>
        {isItemsLoading ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 sm:gap-4">
            {Array.from({ length: 3 }).map((_, i) => <Card key={i} className="rounded-2xl"><Skeleton className="h-28 w-full rounded-t-2xl rounded-b-none sm:h-32" /><CardContent className="space-y-3 p-4"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-3 w-1/3" /></CardContent></Card>)}
          </div>
        ) : items.length === 0 ? (
          <Card className="rounded-2xl border-dashed shadow-none">
            <CardContent className="flex flex-col items-center gap-4 p-8 text-center sm:p-10">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/8 text-primary"><Package className="h-7 w-7" /></div>
              <div className="max-w-sm space-y-1.5"><p className="text-base font-bold">{t("등록된 물건이 없습니다.")}</p><p className="text-sm leading-5 text-muted-foreground">첫 물건을 등록하고 QR로 안전하게 연결해 보세요.</p></div>
              <Link href="/dashboard/items"><Button className="h-10 rounded-xl px-4">첫 물건 등록하기 <ArrowRight className="ml-2 h-4 w-4" /></Button></Link>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 sm:gap-4">
            {items.slice(0, 3).map((item) => {
              const statusInfo = ITEM_STATUSES[item.status]
              const badgeVariant = item.status === "active" ? "success" : item.status === "lost" ? "destructive" : "default"
              return (
                <Link key={item.id} href={`/dashboard/items?item=${encodeURIComponent(item.id)}&view=qr`} className="group block min-w-0">
                  <Card className="h-full overflow-hidden rounded-2xl border-border/70 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-md">
                    <div className="flex h-32 items-center justify-center overflow-hidden bg-muted/50 sm:h-36">
                      {item.imageUrl ? <img src={item.imageUrl} alt={item.name} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]" /> : <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-background text-muted-foreground/50"><QrCode className="h-8 w-8" /></div>}
                    </div>
                    <CardContent className="space-y-3 p-4">
                      <div className="flex min-w-0 items-start justify-between gap-3">
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <p className="truncate text-sm font-bold leading-5">{item.name}</p>
                          <p className="text-xs text-muted-foreground">{categoryLabel(item.category)}</p>
                        </div>
                        <Badge variant={badgeVariant} className="shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold">{statusInfo?.label ?? item.status}</Badge>
                      </div>
                      <div className="flex items-center justify-between border-t border-border/70 pt-3 text-xs font-medium text-muted-foreground">
                        <span className="inline-flex items-center gap-1.5"><QrCode className="h-3.5 w-3.5" /> QR 정보 보기</span>
                        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              )
            })}
          </div>
        )}
      </section>

      <Link href="/qr-order" className="group flex items-center gap-4 rounded-2xl border border-border/70 bg-card p-4 transition-colors hover:border-primary/30 sm:p-5">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/8 text-primary"><ShoppingBag className="h-5 w-5" /></div>
        <div className="min-w-0 flex-1"><p className="text-sm font-bold">실물 QR 스티커로 더 편리하게</p><p className="mt-1 text-xs leading-5 text-muted-foreground">스티커를 주문해 물건에 부착하면 발견자가 더 쉽게 연락할 수 있어요.</p></div>
        <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
      </Link>
    </div>
  )
}
