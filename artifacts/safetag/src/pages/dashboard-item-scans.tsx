import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Link, useParams } from "wouter"
import { ArrowLeft, Clock3, Loader2, MapPin, MoreVertical, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { StatusAlert } from "@/components/ui/feedback"
import { useItem } from "@/hooks/use-items"
import { deleteOwnedScan, fetchItemScans, type ScanRecord } from "@/lib/scans"

declare global {
  interface Window { kakao?: any }
}

const formatDateTime = (iso: string) => new Date(iso).toLocaleString("ko-KR", {
  year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
})

const formatAccuracy = (accuracy: number | null) => accuracy == null ? "정확도 정보 없음" : `위치 정확도 약 ${Math.round(accuracy)}m`

let kakaoMapsPromise: Promise<any> | null = null
function loadKakaoMaps() {
  const key = import.meta.env.VITE_KAKAO_MAPS_API_KEY as string | undefined
  if (!key) return Promise.reject(new Error("VITE_KAKAO_MAPS_API_KEY가 설정되지 않았습니다."))
  if (window.kakao?.maps) return Promise.resolve(window.kakao.maps)
  if (kakaoMapsPromise) return kakaoMapsPromise
  kakaoMapsPromise = new Promise((resolve, reject) => {
    const finish = () => {
      if (!window.kakao?.maps?.load) { reject(new Error("Kakao Map SDK를 불러오지 못했습니다.")); return }
      window.kakao.maps.load(() => resolve(window.kakao.maps))
    }
    const existing = document.querySelector('script[data-safetag-kakao-maps]') as HTMLScriptElement | null
    if (existing) {
      if (window.kakao?.maps?.load) finish()
      else {
        existing.addEventListener("load", finish, { once: true })
        existing.addEventListener("error", () => reject(new Error("Kakao Map SDK를 불러오지 못했습니다.")), { once: true })
      }
      return
    }
    const script = document.createElement("script")
    script.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(key)}&autoload=false&libraries=services`
    script.async = true
    script.dataset.safetagKakaoMaps = "true"
    script.onload = finish
    script.onerror = () => reject(new Error("Kakao Map SDK를 불러오지 못했습니다."))
    document.head.appendChild(script)
  })
  return kakaoMapsPromise
}

export default function DashboardItemScansPage() {
  const { id } = useParams<{ id: string }>()
  const { data: item, isLoading: itemLoading, isError: itemError } = useItem(id)
  const [scans, setScans] = useState<ScanRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [sort, setSort] = useState<"latest" | "oldest">("latest")
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [mapError, setMapError] = useState<string | null>(null)
  const [addresses, setAddresses] = useState<Record<string, string>>({})
  const mapRef = useRef<HTMLDivElement | null>(null)
  const mapInstance = useRef<any>(null)
  const markersRef = useRef<any[]>([])
  const mapDragListenerRef = useRef<any>(null)
  const mapBoundsRef = useRef<any>(null)
  const geocoderRef = useRef<any>(null)

  const loadScans = useCallback(async () => {
    if (!id) return
    setLoading(true)
    setLoadError(null)
    try { setScans(await fetchItemScans(id)) } catch (error) { setLoadError(error instanceof Error ? error.message : "스캔 기록을 불러오지 못했습니다.") } finally { setLoading(false) }
  }, [id])

  useEffect(() => { void loadScans() }, [loadScans])

  const chronological = useMemo(() => [...scans].sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id)), [scans])
  const sequenceById = useMemo(() => new Map(chronological.map((scan, index) => [scan.id, index + 1])), [chronological])
  const visibleScans = useMemo(() => sort === "latest" ? [...chronological].reverse() : chronological, [chronological, sort])
  const locatedScans = useMemo(() => chronological.filter((scan) => scan.latitude != null && scan.longitude != null), [chronological])
  const selectedScan = scans.find((scan) => scan.id === selectedId) ?? null

  const reverseGeocode = useCallback(async (position: { lat: number; lng: number }) => {
    if (!geocoderRef.current) return null
    return await new Promise<string | null>((resolve) => {
      const coords = new window.kakao.maps.LatLng(position.lat, position.lng)
      geocoderRef.current.coord2Address(coords.getLng(), coords.getLat(), (result: any[], status: number) => {
        if (status === window.kakao.maps.services.Status.OK && result?.[0]) {
          resolve(result[0].road_address?.address_name ?? result[0].address?.address_name ?? null)
        } else resolve(null)
      })
    })
  }, [])

  useEffect(() => {
    if (!mapRef.current || itemLoading || itemError || !item) return
    let cancelled = false
    void loadKakaoMaps().then((maps) => {
      if (cancelled || !mapRef.current) return
      const center = locatedScans[locatedScans.length - 1]
      const map = new maps.Map(mapRef.current, {
        center: center ? new maps.LatLng(center.latitude, center.longitude) : new maps.LatLng(37.5665, 126.9780),
        level: center ? 5 : 12,
      })
      map.setMaxLevel(13)
      mapInstance.current = map
      geocoderRef.current = new maps.services.Geocoder()

      if (locatedScans.length > 0) {
        const bounds = new maps.LatLngBounds()
        locatedScans.forEach((scan) => bounds.extend(new maps.LatLng(scan.latitude, scan.longitude)))
        if (locatedScans.length === 1) {
          const scan = locatedScans[0]
          const padding = 0.01
          bounds.extend(new maps.LatLng(scan.latitude - padding, scan.longitude - padding))
          bounds.extend(new maps.LatLng(scan.latitude + padding, scan.longitude + padding))
          mapBoundsRef.current = new maps.LatLngBounds(bounds.getSouthWest(), bounds.getNorthEast())
          map.setBounds(bounds, 48, 48, 48, 48)
        } else {
          const sw = bounds.getSouthWest()
          const ne = bounds.getNorthEast()
          const latPadding = Math.max((ne.getLat() - sw.getLat()) * 0.15, 0.01)
          const lngPadding = Math.max((ne.getLng() - sw.getLng()) * 0.15, 0.01)
          const restrictedBounds = new maps.LatLngBounds(
            new maps.LatLng(sw.getLat() - latPadding, sw.getLng() - lngPadding),
            new maps.LatLng(ne.getLat() + latPadding, ne.getLng() + lngPadding),
          )
          mapBoundsRef.current = restrictedBounds
          map.setBounds(restrictedBounds, 48, 48, 48, 48)
        }
        const clampMapCenter = () => {
          const allowedBounds = mapBoundsRef.current
          if (!allowedBounds) return
          const center = map.getCenter()
          const southWest = allowedBounds.getSouthWest()
          const northEast = allowedBounds.getNorthEast()
          const clampedLat = Math.min(Math.max(center.getLat(), southWest.getLat()), northEast.getLat())
          const clampedLng = Math.min(Math.max(center.getLng(), southWest.getLng()), northEast.getLng())
          if (clampedLat !== center.getLat() || clampedLng !== center.getLng()) map.setCenter(new maps.LatLng(clampedLat, clampedLng))
        }
        mapDragListenerRef.current = maps.event.addListener(map, "dragend", clampMapCenter)
      } else mapBoundsRef.current = null
    }).catch((error) => { if (!cancelled) setMapError(error instanceof Error ? error.message : "Kakao Map을 불러오지 못했습니다.") })
    return () => {
      cancelled = true
      if (mapDragListenerRef.current && window.kakao?.maps) {
        window.kakao.maps.event.removeListener(mapDragListenerRef.current)
        mapDragListenerRef.current = null
      }
    }
  }, [item, itemError, itemLoading, locatedScans])

  useEffect(() => {
    let cancelled = false
    const hydrateAddresses = async () => {
      const missing = locatedScans.filter((scan) => !scan.location && !addresses[scan.id])
      for (const scan of missing) {
        const address = await reverseGeocode({ lat: scan.latitude, lng: scan.longitude })
        if (!cancelled && address) setAddresses((current) => ({ ...current, [scan.id]: address }))
      }
    }
    if (locatedScans.length) void hydrateAddresses()
    return () => { cancelled = true }
  }, [locatedScans, reverseGeocode, addresses])

  useEffect(() => {
    const map = mapInstance.current
    if (!map || !window.kakao?.maps) return
    markersRef.current.forEach((marker) => marker.setMap(null))
    markersRef.current = []
    locatedScans.forEach((scan) => {
      const position = new window.kakao.maps.LatLng(scan.latitude, scan.longitude)
      const number = sequenceById.get(scan.id) ?? ""
      const content = `<div style="display:flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:50%;background:#111827;color:#fff;font-size:12px;font-weight:700;border:2px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.22);cursor:pointer;">${number}</div>`
      const marker = new window.kakao.maps.CustomOverlay({ map, position, content, yAnchor: 1, clickable: true })
      window.kakao.maps.event.addListener(marker, "click", () => setSelectedId(scan.id))
      markersRef.current.push(marker)
    })
  }, [locatedScans, sequenceById, addresses])

  useEffect(() => {
    const map = mapInstance.current
    if (!map || !window.kakao?.maps || !selectedScan || selectedScan.latitude == null || selectedScan.longitude == null) return
    map.panTo(new window.kakao.maps.LatLng(selectedScan.latitude, selectedScan.longitude))
  }, [selectedScan])

  const handleSelect = async (scan: ScanRecord) => {
    setSelectedId(scan.id)
    if (!scan.location && !addresses[scan.id] && scan.latitude != null && scan.longitude != null) {
      const address = await reverseGeocode({ lat: scan.latitude, lng: scan.longitude })
      if (address) setAddresses((current) => ({ ...current, [scan.id]: address }))
    }
  }

  const handleDelete = async () => {
    if (!deleteId) return
    setSaving(true)
    try {
      await deleteOwnedScan(deleteId)
      setScans((current) => current.filter((scan) => scan.id !== deleteId))
      if (selectedId === deleteId) setSelectedId(null)
      setDeleteId(null)
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "스캔 기록 삭제에 실패했습니다.")
    } finally { setSaving(false) }
  }

  if (itemLoading || loading) return <div className="max-w-6xl mx-auto space-y-6 animate-fade-in"><Skeleton className="h-8 w-56" /><Skeleton className="h-[420px] w-full rounded-2xl" /><Skeleton className="h-32 w-full rounded-2xl" /></div>
  if (itemError || !item) return <div className="max-w-2xl mx-auto"><StatusAlert variant="error" title="물건을 찾을 수 없습니다">삭제되었거나 접근 권한이 없는 물건입니다.</StatusAlert><Link href="/dashboard/items" className="inline-block mt-4"><Button variant="outline" className="gap-2"><ArrowLeft className="h-4 w-4" />내 물건으로 돌아가기</Button></Link></div>

  return (
    <div className="max-w-6xl mx-auto space-y-6 animate-fade-in">
      <div className="flex items-center gap-3">
        <Link href={`/dashboard/items/${item.id}/qr`}><Button variant="ghost" size="icon" className="rounded-xl"><ArrowLeft className="h-5 w-5" /></Button></Link>
        <div className="min-w-0"><h1 className="text-2xl font-extrabold truncate">{item.name} 스캔 위치</h1><p className="text-sm text-muted-foreground">QR 코드가 스캔된 위치와 시간을 확인하세요.</p></div>
      </div>

      {(loadError || mapError) && <StatusAlert variant="error" title="정보를 불러오지 못했습니다">{loadError ?? mapError}</StatusAlert>}

      <Card className="overflow-hidden border-primary/10">
        <CardHeader className="pb-3"><div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"><div><CardTitle className="flex items-center gap-2"><MapPin className="h-4 w-4 text-primary" />QR 스캔 위치</CardTitle><CardDescription className="mt-1">위치정보가 제공된 스캔 {locatedScans.length}회 · 전체 스캔 {scans.length}회</CardDescription></div>{scans.length > 1 && <div className="flex rounded-xl bg-muted p-1 self-start"><button type="button" onClick={() => setSort("latest")} className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${sort === "latest" ? "bg-background shadow-sm" : "text-muted-foreground"}`}>최신순</button><button type="button" onClick={() => setSort("oldest")} className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${sort === "oldest" ? "bg-background shadow-sm" : "text-muted-foreground"}`}>오래된순</button></div>}</div></CardHeader>
        <CardContent className="p-0">
          {locatedScans.length > 0 ? <div className="relative h-[420px] md:h-[520px] w-full"><div ref={mapRef} className="h-full w-full" />{selectedScan && selectedScan.latitude != null && selectedScan.longitude != null && <div className="absolute bottom-4 left-4 right-4 md:left-auto md:w-80 rounded-2xl border border-border bg-card/95 p-4 shadow-soft-lg backdrop-blur-sm"><div className="flex items-start justify-between gap-3"><div><p className="text-sm font-bold">QR 스캔 #{sequenceById.get(selectedScan.id)}</p><p className="mt-1 text-xs text-muted-foreground flex items-center gap-1"><Clock3 className="h-3.5 w-3.5" />{formatDateTime(selectedScan.created_at)}</p></div><Badge variant="secondary">위치 있음</Badge></div><p className="mt-3 text-sm break-words">{selectedScan.location ?? addresses[selectedScan.id] ?? "주소를 확인하는 중..."}</p><p className="mt-1 text-xs text-muted-foreground">{formatAccuracy(selectedScan.accuracy)}</p><p className="mt-2 text-[11px] text-muted-foreground">{selectedScan.latitude.toFixed(6)}, {selectedScan.longitude.toFixed(6)}</p></div>}</div> : <div className="px-6 py-16 text-center"><div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-muted"><MapPin className="h-6 w-6 text-muted-foreground" /></div><p className="mt-4 font-semibold">{scans.length ? "스캔 기록은 있지만 위치정보가 제공된 기록이 없습니다." : "아직 기록된 스캔 위치가 없습니다."}</p><p className="mt-1 text-sm text-muted-foreground">QR 코드가 스캔되고 위치정보 제공이 허용되면 스캔 위치가 이곳에 표시됩니다.</p></div>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">스캔 기록</CardTitle><CardDescription>핀 번호는 가장 오래된 스캔부터 순서대로 표시됩니다.</CardDescription></CardHeader>
        <CardContent className="space-y-2">
          {visibleScans.length === 0 ? <p className="py-8 text-center text-sm text-muted-foreground">아직 스캔 기록이 없습니다.</p> : visibleScans.map((scan) => {
            const hasLocation = scan.latitude != null && scan.longitude != null
            return <div key={scan.id} className={`relative w-full rounded-2xl border p-4 transition-colors hover:bg-muted/50 ${selectedId === scan.id ? "border-primary/40 bg-primary/5" : "border-border"}`}><button type="button" onClick={() => void handleSelect(scan)} className="w-full pr-10 text-left"><div className="flex items-start gap-3"><div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary text-xs font-bold text-white">{String(sequenceById.get(scan.id) ?? 0).padStart(2, "0")}</div><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><p className="text-sm font-semibold">{formatDateTime(scan.created_at)}</p><Badge variant={hasLocation ? "secondary" : "outline"}>{hasLocation ? "위치 있음" : "위치 정보 없음"}</Badge></div><p className="mt-1 text-xs text-muted-foreground break-words">{hasLocation ? (scan.location ?? addresses[scan.id] ?? "위치 정보를 확인하는 중...") : "위치 정보 없음"}</p></div></div></button><DropdownMenu><DropdownMenuTrigger asChild><Button type="button" variant="ghost" size="icon" aria-label="스캔 기록 메뉴" className="absolute right-2 top-2 h-9 w-9 rounded-xl"><MoreVertical className="h-4 w-4" /></Button></DropdownMenuTrigger><DropdownMenuContent align="end" sideOffset={6} className="w-32"><DropdownMenuItem asChild><Link href={`/dashboard/items/${item.id}/scans/${scan.id}/edit`} className="cursor-pointer">편집</Link></DropdownMenuItem><DropdownMenuItem onSelect={() => setDeleteId(scan.id)} className="cursor-pointer text-destructive focus:text-destructive"><Trash2 className="mr-2 h-4 w-4" />삭제</DropdownMenuItem></DropdownMenuContent></DropdownMenu></div>
          })}
        </CardContent>
      </Card>

      <AlertDialog open={!!deleteId} onOpenChange={(open) => { if (!open && !saving) setDeleteId(null) }}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>스캔 기록을 삭제하시겠습니까?</AlertDialogTitle><AlertDialogDescription>삭제한 기록은 복구할 수 없습니다.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel disabled={saving}>취소</AlertDialogCancel><AlertDialogAction onClick={() => void handleDelete()} disabled={saving} className="bg-destructive text-white hover:bg-destructive/90">{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "삭제"}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
    </div>
  )
}
