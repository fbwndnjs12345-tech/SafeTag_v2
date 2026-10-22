import { useQuery } from "@tanstack/react-query"
import { Link } from "wouter"
import { ArrowLeft, Bell, Clock, ExternalLink, MapPin, Scan, RefreshCw } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { EmptyState } from "@/components/ui/feedback"
import { PageHeader } from "@/components/ui/page-header"
import { useAuth } from "@/hooks/use-auth"
import { fetchDashboardActivity } from "@/lib/items"

function getActivityIcon(type: string) {
  return type === "scan"
    ? { icon: Scan, color: "bg-primary/10 text-primary" }
    : { icon: Bell, color: "bg-warning/10 text-warning" }
}

function formatDate(dateStr: string) {
  const date = new Date(dateStr)
  return date.toLocaleString("ko-KR", {
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
}

function mapUrl(latitude: number, longitude: number) {
  return `https://www.google.com/maps?q=${latitude},${longitude}`
}

export default function DashboardActivityPage() {
  const { user } = useAuth()
  const { data: activity = [], isLoading, isError, refetch } = useQuery({
    queryKey: ["dashboard-activity-all", user?.id],
    queryFn: () => fetchDashboardActivity(),
    enabled: !!user,
  })

  return (
    <div className="mx-auto max-w-4xl space-y-6 animate-fade-in">
      <PageHeader
        title="전체 활동"
        description="내 물건과 관련된 전체 활동 내역입니다."
        actions={
          <Link href="/dashboard">
            <Button variant="ghost" size="icon" aria-label="대시보드로 돌아가기">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
        }
      />

      {isError && (
        <div role="alert" className="flex min-w-0 flex-col gap-3 rounded-2xl border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive sm:flex-row sm:items-center sm:justify-between">
          <p>활동 내역을 불러오지 못했습니다. 연결 상태를 확인한 뒤 다시 시도해주세요.</p>
          <Button type="button" variant="outline" size="sm" className="shrink-0" onClick={() => void refetch()}>
            <RefreshCw className="mr-2 h-4 w-4" /> 다시 불러오기
          </Button>
        </div>
      )}

      {isLoading ? (
        <Card>
          <CardContent className="p-0">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className={`flex items-start gap-4 p-4 ${index < 5 ? "border-b border-border" : ""}`}>
                <Skeleton className="h-10 w-10 shrink-0 rounded-xl" />
                <div className="min-w-0 flex-1 space-y-2">
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-3 w-full" />
                  <Skeleton className="h-3 w-32" />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : isError ? null : activity.length === 0 ? (
        <Card>
          <CardContent className="p-8">
            <EmptyState
              icon={<Bell className="h-8 w-8" />}
              title="아직 활동 내역이 없습니다."
              description="QR 스캔이나 알림 같은 실제 활동이 생기면 여기에 표시됩니다."
            />
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            {activity.map((entry, index) => {
              const { icon: Icon, color } = getActivityIcon(entry.type)
              const hasLocation = entry.type === "scan" && Number.isFinite(entry.latitude) && Number.isFinite(entry.longitude)
              return (
                <div key={entry.id} className={`flex items-start gap-4 p-4 sm:p-5 ${index < activity.length - 1 ? "border-b border-border" : ""}`}>
                  <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${color}`}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{entry.itemName}</p>
                    <p className="mt-1 text-sm text-muted-foreground break-words">{entry.message}</p>
                    <div className="mt-2 flex items-center gap-1 text-xs text-muted-foreground">
                      <Clock className="h-3 w-3" />
                      <span>{formatDate(entry.createdAt)}</span>
                    </div>
                    {entry.type === "scan" && (
                      hasLocation ? (
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                            <MapPin className="h-3.5 w-3.5" />
                            스캔 위치가 저장되었습니다{entry.accuracy !== null ? ` · 정확도 약 ${Math.round(entry.accuracy)}m` : ""}
                          </span>
                          <a
                            href={mapUrl(entry.latitude as number, entry.longitude as number)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-border bg-background px-2.5 text-xs font-semibold text-primary transition-colors hover:bg-muted"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            스캔 위치 보기
                          </a>
                        </div>
                      ) : (
                        <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                          <MapPin className="h-3.5 w-3.5" />
                          위치 정보 없음
                        </p>
                      )
                    )}
                  </div>
                </div>
              )
            })}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
