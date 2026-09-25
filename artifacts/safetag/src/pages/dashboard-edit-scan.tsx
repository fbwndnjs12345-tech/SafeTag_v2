import { useEffect, useMemo, useState } from "react"
import { Link, useLocation, useParams } from "wouter"
import { useSearch } from "wouter/use-browser-location"
import { ArrowLeft, Clock3, Loader2, MapPin } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { StatusAlert } from "@/components/ui/feedback"
import { useToast } from "@/hooks/use-toast"
import { useItem } from "@/hooks/use-items"
import { fetchItemScans, updateOwnedScanDetails, type ScanRecord } from "@/lib/scans"

const formatLocalDateTimeInput = (iso: string) => {
  const date = new Date(iso)
  const pad = (value: number) => String(value).padStart(2, "0")
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

const formatDateTime = (iso: string) => new Date(iso).toLocaleString("ko-KR", {
  year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
})

export default function DashboardEditScanPage() {
  const { id: routeId, scanId: routeScanId } = useParams<{ id: string; scanId: string }>()
  const search = useSearch()
  const searchParams = new URLSearchParams(search)
  const id = routeId ?? searchParams.get("item") ?? undefined
  const scanId = routeScanId ?? searchParams.get("scan") ?? undefined
  const [, navigate] = useLocation()
  const { toast } = useToast()
  const { data: item, isLoading: itemLoading, isError: itemError } = useItem(id)
  const [scans, setScans] = useState<ScanRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [note, setNote] = useState("")
  const [createdAt, setCreatedAt] = useState("")
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setLoading(true)
    void fetchItemScans(id).then((data) => {
      if (cancelled) return
      setScans(data)
      setError(null)
    }).catch((loadError) => {
      if (!cancelled) setError(loadError instanceof Error ? loadError.message : "스캔 기록을 불러오지 못했습니다.")
    }).finally(() => {
      if (!cancelled) setLoading(false)
    })
    return () => { cancelled = true }
  }, [id])

  const scan = useMemo(() => scans.find((record) => record.id === scanId) ?? null, [scans, scanId])

  useEffect(() => {
    if (!scan) return
    setNote(scan.note ?? "")
    setCreatedAt(formatLocalDateTimeInput(scan.created_at))
  }, [scan])

  const handleSave = async () => {
    if (!scan || !id) return
    if (!createdAt) {
      setError("스캔 시간을 입력해주세요.")
      return
    }
    const parsedDate = new Date(createdAt)
    if (Number.isNaN(parsedDate.getTime())) {
      setError("올바른 스캔 시간을 입력해주세요.")
      return
    }

    setSaving(true)
    setError(null)
    try {
      await updateOwnedScanDetails(scan.id, note.trim() || null, parsedDate.toISOString())
      toast({ title: "스캔 기록이 저장되었습니다." })
      navigate(`/dashboard/items?item=${encodeURIComponent(id)}&view=scans`)
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "스캔 기록 저장에 실패했습니다.")
    } finally {
      setSaving(false)
    }
  }

  if (itemLoading || loading) return <div className="max-w-3xl mx-auto space-y-6 animate-fade-in"><Skeleton className="h-8 w-48" /><Skeleton className="h-80 w-full rounded-2xl" /></div>
  if (itemError || !item) return <div className="max-w-2xl mx-auto"><StatusAlert variant="error" title="물건을 찾을 수 없습니다">삭제되었거나 접근 권한이 없는 물건입니다.</StatusAlert></div>
  if (error && !scan) return <div className="max-w-2xl mx-auto space-y-4"><StatusAlert variant="error" title="스캔 기록을 불러올 수 없습니다">{error}</StatusAlert><Link href={`/dashboard/items?item=${encodeURIComponent(item.id)}&view=scans`}><Button variant="outline" className="gap-2"><ArrowLeft className="h-4 w-4" />스캔 위치로 돌아가기</Button></Link></div>
  if (!scan) return <div className="max-w-2xl mx-auto space-y-4"><StatusAlert variant="error" title="스캔 기록을 찾을 수 없습니다">삭제되었거나 접근 권한이 없는 스캔 기록입니다.</StatusAlert><Link href={`/dashboard/items?item=${encodeURIComponent(item.id)}&view=scans`}><Button variant="outline" className="gap-2"><ArrowLeft className="h-4 w-4" />스캔 위치로 돌아가기</Button></Link></div>

  const locationText = scan.location ?? "주소 정보 없음"
  const coordinates = scan.latitude != null && scan.longitude != null ? `${scan.latitude.toFixed(6)}, ${scan.longitude.toFixed(6)}` : "좌표 정보 없음"
  const accuracy = scan.accuracy == null ? "정확도 정보 없음" : `약 ${Math.round(scan.accuracy)}m`

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-fade-in px-0 sm:px-2">
      <div className="flex items-center gap-3">
        <Link href={`/dashboard/items?item=${encodeURIComponent(item.id)}&view=scans`}><Button variant="ghost" size="icon" className="rounded-xl"><ArrowLeft className="h-5 w-5" /></Button></Link>
        <div className="min-w-0"><p className="text-xs text-muted-foreground">{item.name}</p><h1 className="text-2xl font-extrabold truncate">스캔 기록 편집</h1></div>
      </div>

      {error && <StatusAlert variant="error" title="저장할 수 없습니다">{error}</StatusAlert>}

      <Card>
        <CardHeader><CardTitle className="text-base">수정 가능한 정보</CardTitle><CardDescription>스캔 기록의 메모와 스캔 시간을 수정할 수 있습니다. 위치 정보는 스캔 당시 기록으로 유지됩니다.</CardDescription></CardHeader>
        <CardContent className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="scan-note">메모</Label>
            <Input id="scan-note" value={note} onChange={(event) => setNote(event.target.value)} maxLength={500} placeholder="이 스캔 기록에 남길 메모" className="h-11 w-full" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="scan-created-at">스캔 시간</Label>
            <div className="relative"><Clock3 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input id="scan-created-at" type="datetime-local" value={createdAt} onChange={(event) => setCreatedAt(event.target.value)} className="h-11 w-full pl-10" /></div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2 text-base"><MapPin className="h-4 w-4 text-primary" />스캔 위치</CardTitle><CardDescription>위치 정보는 읽기 전용입니다.</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-xl bg-muted/50 p-4"><p className="text-sm font-medium break-words">{locationText}</p><p className="mt-2 text-xs text-muted-foreground">좌표: {coordinates}</p><p className="mt-1 text-xs text-muted-foreground">정확도: {accuracy}</p></div>
          <p className="text-xs text-muted-foreground">현재 스캔 위치를 확인할 수만 있으며, 이 페이지에서는 지도 클릭이나 핀 이동으로 위치를 변경할 수 없습니다.</p>
          <div className="rounded-xl border border-border/70 p-4"><p className="text-xs text-muted-foreground">현재 기록된 스캔 시간</p><p className="mt-1 text-sm font-medium">{formatDateTime(scan.created_at)}</p></div>
        </CardContent>
      </Card>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Link href={`/dashboard/items?item=${encodeURIComponent(item.id)}&view=scans`} className="sm:w-28"><Button variant="outline" className="h-11 w-full" disabled={saving}>취소</Button></Link>
        <Button className="h-11 sm:w-32" onClick={() => void handleSave()} disabled={saving}>{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "저장"}</Button>
      </div>
    </div>
  )
}
