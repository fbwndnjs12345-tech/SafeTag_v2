import { useMemo } from "react"
import { Wrench } from "lucide-react"
import type { ServiceFeatureState } from "@/lib/service-features"

export default function ServiceUnavailable({ feature }: { feature: ServiceFeatureState }) {
  const expectedEnd = useMemo(() => {
    if (!feature.expected_recovery_at) return ""
    const date = new Date(feature.expected_recovery_at)
    if (Number.isNaN(date.getTime())) return ""
    return new Intl.DateTimeFormat("ko-KR", {
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(date)
  }, [feature.expected_recovery_at])

  const message = feature.maintenance_message?.trim() || "현재 이 기능을 점검하고 있습니다. 잠시 후 다시 이용해주세요."

  return (
    <main className="min-h-screen w-full bg-background px-5 py-10 text-foreground sm:px-8">
      <div className="mx-auto flex min-h-[calc(100vh-5rem)] w-full max-w-2xl items-center justify-center">
        <section className="w-full rounded-3xl border border-border bg-card p-7 text-center shadow-sm sm:p-10">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Wrench className="h-7 w-7" aria-hidden="true" />
          </div>
          <p className="mt-5 text-sm font-semibold text-primary">SafeTag</p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">서비스 점검 중입니다</h1>
          <p className="mt-2 text-sm font-medium text-foreground">{feature.feature_name}</p>
          <div className="mx-auto mt-5 max-w-xl whitespace-pre-line text-sm leading-7 text-muted-foreground sm:text-base">
            {message}
          </div>
          {expectedEnd ? (
            <div className="mx-auto mt-7 max-w-md rounded-2xl bg-muted/50 px-5 py-4">
              <p className="text-xs font-medium text-muted-foreground">예상 복구</p>
              <p className="mt-1 text-sm font-semibold">{expectedEnd}</p>
            </div>
          ) : null}
          <p className="mt-7 text-sm text-muted-foreground">
            잠시 후 다시 이용해주세요.
          </p>
        </section>
      </div>
    </main>
  )
}
