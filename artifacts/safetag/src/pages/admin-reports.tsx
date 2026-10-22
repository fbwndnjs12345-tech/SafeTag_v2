import { useEffect, useState } from "react"
import { RefreshCw, Save } from "lucide-react"
import AdminLayout from "@/components/admin/admin-layout"
import { Button } from "@/components/ui/button"
import { useToast } from "@/hooks/use-toast"
import { updateAdminReport, useAdminReports, type AdminReport } from "@/hooks/use-admin-operations"

const labels: Record<string, string> = {
  open: "미처리",
  reviewing: "검토 중",
  resolved: "처리 완료",
  dismissed: "기각",
}

export default function AdminReportsPage() {
  const [search, setSearch] = useState("")
  const [status, setStatus] = useState("")
  const q = useAdminReports(search, status)
  const { toast } = useToast()

  return (
    <AdminLayout>
      <div className="mx-auto w-full max-w-6xl min-w-0 space-y-5">
        <header className="flex min-w-0 flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold tracking-tight">신고 관리</h1>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">접수된 신고를 확인하고 처리 상태를 기록합니다.</p>
          </div>
          <Button type="button" variant="outline" onClick={() => void q.reload()} disabled={q.loading} className="shrink-0 gap-2">
            <RefreshCw className={`h-4 w-4 ${q.loading ? "animate-spin" : ""}`} />
            새로고침
          </Button>
        </header>

        <div className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_12rem]">
          <input aria-label="신고 검색" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="신고 ID / 이메일 / 내용 검색" className="h-11 w-full min-w-0 rounded-xl border bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
          <select aria-label="신고 처리 상태 필터" value={status} onChange={(e) => setStatus(e.target.value)} className="h-11 w-full min-w-0 rounded-xl border bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <option value="">전체 상태</option>
            {Object.entries(labels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </div>

        <section aria-label="신고 목록" aria-busy={q.loading} className="min-w-0 overflow-hidden rounded-2xl border bg-card">
          {q.loading ? (
            <p role="status" className="p-6 text-sm text-muted-foreground">신고 내역을 불러오는 중입니다…</p>
          ) : q.error ? (
            <div className="p-6">
              <p role="alert" className="text-sm text-destructive">신고 내역을 불러오지 못했습니다.</p>
              <p className="mt-1 break-words text-xs text-muted-foreground">{q.error.message}</p>
              <Button type="button" variant="outline" size="sm" className="mt-3" onClick={() => void q.reload()}>다시 시도</Button>
            </div>
          ) : q.data.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm font-semibold">신고 내역이 없습니다.</p>
              <p className="mt-1 text-xs text-muted-foreground">검색어나 상태 필터를 변경해 보세요.</p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {q.data.map((report) => (
                <ReportRow key={report.id} row={report} onUpdate={async (nextStatus, note) => {
                  try {
                    await updateAdminReport(report.id, nextStatus, note)
                    await q.reload()
                    toast({ title: "신고 처리 내용을 저장했습니다." })
                  } catch (error) {
                    toast({ title: "저장하지 못했습니다.", description: error instanceof Error ? error.message : "잠시 후 다시 시도해주세요.", variant: "destructive" })
                    throw error
                  }
                }} />
              ))}
            </div>
          )}
        </section>
      </div>
    </AdminLayout>
  )
}

function ReportRow({ row, onUpdate }: { row: AdminReport; onUpdate: (status: string, note: string) => Promise<void> }) {
  const [note, setNote] = useState(row.admin_note ?? "")
  const [status, setStatus] = useState(row.status)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setNote(row.admin_note ?? "")
    setStatus(row.status)
  }, [row.admin_note, row.status])

  const save = async (nextStatus = status) => {
    if (saving) return
    setSaving(true)
    try {
      await onUpdate(nextStatus, note)
      setStatus(nextStatus)
    } catch {
      // The parent displays a contextual error notification; preserve local edits for retry.
    } finally {
      setSaving(false)
    }
  }

  return (
    <article className="min-w-0 p-4 sm:p-5">
      <div className="flex min-w-0 flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div className="min-w-0 flex-1">
          <p className="break-words font-semibold">{row.id} · {row.report_type}</p>
          <p className="mt-1 break-words text-sm text-muted-foreground">{row.email} · {new Date(row.created_at).toLocaleString("ko-KR")}</p>
          <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed">{row.message}</p>
          {row.page_url && <p className="mt-2 break-all text-xs text-muted-foreground">{row.page_url}</p>}
        </div>
        <label className="flex w-full min-w-0 flex-col gap-1 text-xs font-medium text-muted-foreground sm:w-40">
          처리 상태
          <select aria-label={`신고 ${row.id} 처리 상태`} value={status} disabled={saving} onChange={(e) => { const next = e.target.value; setStatus(next); void save(next) }} className="h-10 w-full min-w-0 rounded-lg border bg-background px-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60">
            {Object.entries(labels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
      </div>
      <div className="mt-3 flex min-w-0 flex-col gap-2 sm:flex-row">
        <input aria-label={`신고 ${row.id} 관리자 메모`} value={note} onChange={(e) => setNote(e.target.value)} placeholder="관리자 처리 메모" disabled={saving} className="h-11 w-full min-w-0 flex-1 rounded-lg border bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60" />
        <Button type="button" variant="outline" disabled={saving} onClick={() => void save()} className="h-11 shrink-0 gap-2">
          <Save className={`h-4 w-4 ${saving ? "animate-pulse" : ""}`} />
          {saving ? "저장 중…" : "메모 저장"}
        </Button>
      </div>
    </article>
  )
}
