import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Link, useParams, useSearch } from "wouter"
import { ArrowLeft, Clock3, Loader2, MapPin, MoreVertical, Pencil, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { StatusAlert } from "@/components/ui/feedback"
import { useItem } from "@/hooks/use-items"
import { useToast } from "@/hooks/use-toast"
import { deleteOwnedScan, fetchItemScans, type ScanRecord } from "@/lib/scans"
import { formatDateTime as formatDateTimeShared } from "@/lib/format-utils"

declare global {
  interface Window { kakao?: any }
}

const formatDateTime = (iso: string) => formatDateTimeShared(iso)
const coordinateLabel = (scan: ScanRecord) => scan.latitude != null && scan.longitude != null ? `좌표 ${scan.latitude.toFixed(4)}, ${scan.longitude.toFixed(4)}` : "위치 정보 없음"

const formatAccuracy = (_accuracy: number | null) => ""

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
  const { id: routeId } = useParams<{ id: string }>(); const search = useSearch(); const id = routeId ?? new URLSearchParams(search).get("item") ?? undefined
  const { toast } = useToast()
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
  const [addressFailures, setAddressFailures] = useState<Record<string, boolean>>({})
  const [mapReady, setMapReady] = useState(false)
  const mapRef = useRef<HTMLDivElement | null>(null)
  const mapInstance = useRef<any>(null)
  const markersRef = useRef<any[]>([])
  const mapDragStartListenerRef = useRef<any>(null)
  const mapDragListenerRef = useRef<any>(null)
  const mapPointerStartRef = useRef<{ x: number; y: number } | null>(null)
  const mapWasDraggedRef = useRef(false)
  const mapDomCleanupRef = useRef<(() => void) | null>(null)
  const mapBoundsRef = useRef<any>(null)
  const geocoderRef = useRef<any>(null)

  const loadScans = useCallback(async () => {
    if (!id) return
    setLoading(true)
    setLoadError(null)
    try { setScans(await fetchItemScans(id)) } catch (error) { setLoadError(error instanceof Error ? error.message : "스캔 기록을 불러오지 못했습니다.") } finally { setLoading(false) }
  }, [id])

  useEffect(() => { void loadScans() }, [loadScans])

  const allScans = useMemo(() => [...scans].sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id)), [scans])
  const visibleScans = useMemo(() => { const located = allScans.filter(scan => scan.latitude != null && scan.longitude != null); return sort === "latest" ? located.reverse() : located }, [allScans, sort])
  const missingScans = useMemo(() => allScans.filter(scan => scan.latitude == null || scan.longitude == null), [allScans])
  const sequenceById = useMemo(() => new Map(visibleScans.map((scan, index) => [scan.id, index + 1])), [visibleScans])
  const locatedScans = useMemo(() => allScans.filter((scan): scan is ScanRecord & { latitude: number; longitude: number } => scan.latitude != null && scan.longitude != null), [allScans])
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
    setMapReady(false)
    mapInstance.current = null
    mapDomCleanupRef.current?.()
    mapDomCleanupRef.current = null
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
      setMapReady(true)

      const clampMapCenter = () => {
        const allowedBounds = mapBoundsRef.current
        if (!allowedBounds) return
        const centerPosition = map.getCenter()
        const southWest = allowedBounds.getSouthWest()
        const northEast = allowedBounds.getNorthEast()
        const clampedLat = Math.min(Math.max(centerPosition.getLat(), southWest.getLat()), northEast.getLat())
        const clampedLng = Math.min(Math.max(centerPosition.getLng(), southWest.getLng()), northEast.getLng())
        if (clampedLat !== centerPosition.getLat() || clampedLng !== centerPosition.getLng()) map.setCenter(new maps.LatLng(clampedLat, clampedLng))
      }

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
        mapDragStartListenerRef.current = maps.event.addListener(map, "dragstart", () => {
          mapWasDraggedRef.current = true
        })
        mapDragListenerRef.current = maps.event.addListener(map, "dragend", () => {
          mapWasDraggedRef.current = true
          clampMapCenter()
        })
      } else {
        mapBoundsRef.current = null
      }

      const mapElement = mapRef.current
      const handlePointerDown = (event: PointerEvent) => {
        mapPointerStartRef.current = { x: event.clientX, y: event.clientY }
        mapWasDraggedRef.current = false
      }
      const handlePointerMove = (event: PointerEvent) => {
        const start = mapPointerStartRef.current
        if (!start) return
        if (Math.hypot(event.clientX - start.x, event.clientY - start.y) >= 6) {
          mapWasDraggedRef.current = true
        }
      }
      const handlePointerUp = () => {
        mapPointerStartRef.current = null
      }
      const handlePointerCancel = () => {
        mapPointerStartRef.current = null
        mapWasDraggedRef.current = true
      }
      mapElement.addEventListener("pointerdown", handlePointerDown, true)
      mapElement.addEventListener("pointermove", handlePointerMove, true)
      mapElement.addEventListener("pointerup", handlePointerUp, true)
      mapElement.addEventListener("pointercancel", handlePointerCancel, true)
      mapDomCleanupRef.current = () => {
        mapElement.removeEventListener("pointerdown", handlePointerDown, true)
        mapElement.removeEventListener("pointermove", handlePointerMove, true)
        mapElement.removeEventListener("pointerup", handlePointerUp, true)
        mapElement.removeEventListener("pointercancel", handlePointerCancel, true)
      }
    }).catch((error) => { if (!cancelled) setMapError(error instanceof Error ? error.message : "Kakao Map을 불러오지 못했습니다.") })
    return () => {
      cancelled = true
      mapDomCleanupRef.current?.()
      mapDomCleanupRef.current = null
      setMapReady(false)
      markersRef.current.forEach((marker) => marker.setMap(null))
      markersRef.current = []
      mapInstance.current = null
      if (window.kakao?.maps) {
        for (const ref of [mapDragStartListenerRef, mapDragListenerRef]) {
          if (ref.current) {
            window.kakao.maps.event.removeListener(ref.current)
            ref.current = null
          }
        }
      }
    }
  }, [item, itemError, itemLoading, locatedScans])

  useEffect(() => {
    let cancelled = false
    const hydrateAddresses = async () => {
      const missing = locatedScans.filter((scan) => !scan.location && !addresses[scan.id] && !addressFailures[scan.id])
      for (const scan of missing) {
        const address = await reverseGeocode({ lat: scan.latitude, lng: scan.longitude })
        if (!cancelled) {
          if (address) setAddresses((current) => ({ ...current, [scan.id]: address }))
          else setAddressFailures((current) => ({ ...current, [scan.id]: true }))
        }
      }
    }
    if (locatedScans.length) void hydrateAddresses()
    return () => { cancelled = true }
  }, [locatedScans, reverseGeocode, addresses, addressFailures])

  useEffect(() => {
    const map = mapInstance.current
    if (!mapReady || !map || !window.kakao?.maps) return
    markersRef.current.forEach((marker) => marker.setMap(null))
    markersRef.current = []
    locatedScans.forEach((scan) => {
      const position = new window.kakao.maps.LatLng(scan.latitude, scan.longitude)
      const number = sequenceById.get(scan.id) ?? ""
      const radius = Math.max(40, scan.accuracy ?? 100)
      const accuracyCircle = new window.kakao.maps.Circle({ center: position, radius, strokeWeight: 1, strokeColor: "#3182F6", strokeOpacity: 0.35, fillColor: "#3182F6", fillOpacity: 0.15 })
      accuracyCircle.setMap(map)
      markersRef.current.push(accuracyCircle)
      const markerContent = document.createElement("div")
      markerContent.style.cssText = "display:flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:50%;background:#111827;color:#fff;font-size:12px;font-weight:700;border:2px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.22);cursor:pointer;"
      markerContent.textContent = String(number)
      markerContent.addEventListener("click", (event) => {
        event.stopPropagation()
        if (mapWasDraggedRef.current) {
          mapWasDraggedRef.current = false
          return
        }
        mapWasDraggedRef.current = false
        setSelectedId(scan.id)
      })
      const marker = new window.kakao.maps.CustomOverlay({ map, position, content: markerContent, yAnchor: 1, clickable: true })
      markersRef.current.push(marker)
    })
  }, [mapReady, locatedScans, sequenceById])

  useEffect(() => {
    const map = mapInstance.current
    if (!map || !window.kakao?.maps || !selectedScan || selectedScan.latitude == null || selectedScan.longitude == null) return
    map.panTo(new window.kakao.maps.LatLng(selectedScan.latitude, selectedScan.longitude))
    map.setLevel(3, { animate: true })
  }, [selectedScan])

  const handleSelect = async (scan: ScanRecord) => {
    setSelectedId(scan.id)
    if (scan.latitude != null && scan.longitude != null && mapInstance.current && window.kakao?.maps) {
      mapInstance.current.panTo(new window.kakao.maps.LatLng(scan.latitude, scan.longitude))
      mapInstance.current.setLevel(3, { animate: true })
    }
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
      toast({ title: "스캔 기록이 삭제되었습니다." })
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "스캔 기록 삭제에 실패했습니다.")
    } finally { setSaving(false) }
  }

  if (itemLoading || loading) return <div className="max-w-6xl mx-auto space-y-5 animate-fade-in"><Skeleton className="h-9 w-64" /><div className="grid gap-4 lg:grid-cols-[minmax(0,1.65fr)_minmax(320px,0.85fr)]"><Skeleton className="h-[430px] rounded-3xl" /><Skeleton className="h-[430px] rounded-3xl" /></div></div>
  if (itemError || !item) return <div className="max-w-2xl mx-auto"><StatusAlert variant="error" title="물건을 찾을 수 없습니다">삭제되었거나 접근 권한이 없는 물건입니다.</StatusAlert><Link href="/items" className="inline-block mt-4"><Button variant="outline" className="gap-2"><ArrowLeft className="h-4 w-4" />내 물건으로 돌아가기</Button></Link></div>

  return (
    <div className="mx-auto w-full max-w-7xl space-y-5 px-1 animate-fade-in sm:px-0">
      <div className="flex items-center gap-3">
        <Link href="/items"><Button variant="ghost" size="icon" className="h-10 w-10 shrink-0 rounded-xl"><ArrowLeft className="h-5 w-5" /></Button></Link>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate text-xl font-extrabold tracking-tight sm:text-2xl">{item.name}</h1>
            <Badge variant="secondary" className="shrink-0 rounded-full">스캔 위치</Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">QR 코드가 스캔된 위치와 시간을 한눈에 확인하세요.</p>
        </div>
      </div>

      {(loadError || mapError) && <StatusAlert variant="error" title="정보를 불러오지 못했습니다">{loadError ?? mapError}</StatusAlert>}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.65fr)_minmax(320px,0.85fr)] lg:items-stretch">
        <Card className="overflow-hidden rounded-3xl border-primary/10 shadow-sm">
          <CardHeader className="border-b border-border/60 bg-muted/20 px-4 py-4 sm:px-5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <CardTitle className="flex items-center gap-2 text-base sm:text-lg"><MapPin className="h-4 w-4 text-primary" />QR 스캔 위치</CardTitle>
                <CardDescription className="mt-1 truncate">위치 {locatedScans.length}회 · 전체 스캔 {allScans.length}회</CardDescription>
              </div>
              <div className="shrink-0 rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs font-medium text-muted-foreground">{locatedScans.length ? `최근 ${formatDateTime(locatedScans[locatedScans.length - 1].created_at)}` : "위치 기록 없음"}</div>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {locatedScans.length > 0 ? (
              <div className="relative isolate h-[420px] w-full sm:h-[480px] lg:h-[560px]">
                <div ref={mapRef} className="safetag-scan-map relative z-0 h-full w-full" />
                <div className="pointer-events-none absolute left-3 right-3 top-3 z-10 flex justify-center sm:left-auto sm:right-4 sm:justify-end"><span className="rounded-full border border-white/70 bg-white/90 px-3 py-2 text-[11px] font-medium text-slate-700 shadow-sm backdrop-blur">주변 환경에 따라 실제 위치와 약간의 차이가 있을 수 있어요</span></div>
                {selectedScan && selectedScan.latitude != null && selectedScan.longitude != null && (
                  <div className="pointer-events-auto absolute bottom-3 left-3 right-3 z-20 rounded-2xl border border-border/70 bg-card/95 p-4 shadow-soft-lg backdrop-blur-md sm:bottom-4 sm:left-4 sm:right-auto sm:w-[340px]">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0"><p className="text-sm font-bold">QR 스캔 #{sequenceById.get(selectedScan.id)}</p><p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground"><Clock3 className="h-3.5 w-3.5" />{formatDateTime(selectedScan.created_at)}</p></div>
                      <Badge variant="secondary" className="shrink-0 rounded-full">위치 있음</Badge>
                    </div>
                    <p className="mt-3 break-words text-sm leading-5">{selectedScan.location ?? addresses[selectedScan.id] ?? coordinateLabel(selectedScan)}</p>
                    
                    <p className="mt-2 text-[11px] text-muted-foreground">{selectedScan.latitude.toFixed(4)}, {selectedScan.longitude.toFixed(4)}</p>
                    {addressFailures[selectedScan.id] && <div className="mt-2 flex flex-wrap items-center gap-2"><span className="text-[11px] text-muted-foreground">주소 변환에 실패해 좌표로 표시하고 있습니다.</span><Button type="button" variant="outline" size="sm" className="h-8 rounded-lg text-xs" onClick={() => setAddressFailures(current => ({ ...current, [selectedScan.id]: false }))}>주소 다시 확인</Button></div>}
                  </div>
                )}
              </div>
            ) : (
              <div className="flex min-h-[420px] items-center justify-center px-6 py-12 text-center">
                <div className="max-w-md">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-muted"><MapPin className="h-6 w-6 text-muted-foreground" /></div>
                  <p className="mt-4 font-semibold">{scans.length ? "스캔 기록은 있지만 위치정보가 제공된 기록이 없습니다." : "아직 기록된 스캔 위치가 없습니다."}</p>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">QR 코드가 스캔되고 위치정보 제공이 허용되면 스캔 위치가 이곳에 표시됩니다.</p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="rounded-3xl border-border/80 shadow-sm">
          <CardHeader className="border-b border-border/60 px-4 py-4 sm:px-5">
            <div className="flex items-center justify-between gap-3">
              <div><CardTitle className="text-base sm:text-lg">스캔 기록</CardTitle><CardDescription className="mt-1">최신순에서는 가장 최근 스캔이 01번으로 표시됩니다.</CardDescription></div>
              {scans.length > 1 && <div className="flex shrink-0 rounded-xl bg-muted p-1"><button type="button" onClick={() => setSort("latest")} className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${sort === "latest" ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>최신순</button><button type="button" onClick={() => setSort("oldest")} className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${sort === "oldest" ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>오래된순</button></div>}
            </div>
          </CardHeader>
          <CardContent className="p-3 sm:p-4">
            {visibleScans.length === 0 ? <div className="py-12 text-center text-sm text-muted-foreground">{scans.length ? "위치 정보가 있는 스캔이 없습니다." : "아직 스캔 기록이 없습니다."}</div> : (
              <div className="space-y-1">
                {visibleScans.map((scan, index) => {
                  const hasLocation = scan.latitude != null && scan.longitude != null
                  const sequence = sequenceById.get(scan.id) ?? 0
                  return (
                    <div key={scan.id} className="relative pl-11">
                      {index < visibleScans.length - 1 && <div className="absolute bottom-[-4px] left-[15px] top-9 w-px bg-border" />}
                      <div className={`relative w-full rounded-2xl border transition-colors hover:bg-muted/50 ${selectedId === scan.id ? "border-primary/40 bg-primary/5" : "border-transparent"}`}>
                        <button type="button" onClick={() => void handleSelect(scan)} className="w-full rounded-2xl p-3.5 pr-14 text-left">
                          <div className={`absolute -left-11 top-3 flex h-8 w-8 items-center justify-center rounded-xl text-[11px] font-bold ${selectedId === scan.id ? "bg-primary text-primary-foreground" : "bg-muted text-foreground"}`}>{String(sequence).padStart(2, "0")}</div>
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-sm font-semibold">{formatDateTime(scan.created_at)}</p>
                              <p className="mt-1 truncate text-xs text-muted-foreground">{hasLocation ? (scan.location ?? addresses[scan.id] ?? coordinateLabel(scan)) : "위치 정보 없음"}</p>
                            </div>
                            <Badge variant={hasLocation ? "secondary" : "outline"} className="shrink-0 rounded-full text-[10px]">{hasLocation ? "위치 있음" : "위치 없음"}</Badge>
                          </div>
                          
                        </button>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button type="button" variant="ghost" size="icon" aria-label="스캔 기록 메뉴" className="absolute right-2 top-2 h-10 w-10 rounded-xl">
                              <MoreVertical className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" sideOffset={6} className="w-32">
                            <DropdownMenuItem asChild><Link href={`/items?item=${encodeURIComponent(item.id)}&scan=${encodeURIComponent(scan.id)}&view=scan-edit`} className="cursor-pointer"><Pencil className="mr-2 h-4 w-4" />편집</Link></DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => setDeleteId(scan.id)} className="cursor-pointer text-destructive focus:text-destructive"><Trash2 className="mr-2 h-4 w-4" />삭제</DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
            {missingScans.length > 0 && <details className="mt-3 overflow-hidden rounded-2xl border border-border/70 bg-muted/20">
              <summary className="cursor-pointer list-none px-4 py-3 text-sm font-semibold text-muted-foreground">위치 미확인 스캔 {missingScans.length}건 보기 ∨</summary>
              <div className="divide-y divide-border/60 border-t border-border/60">
                {(sort === "latest" ? [...missingScans].reverse() : missingScans).map(scan => <div key={scan.id} className="flex items-center justify-between gap-3 px-4 py-3"><div className="min-w-0"><p className="text-sm font-medium">{formatDateTime(scan.created_at)}</p><p className="mt-1 text-xs text-muted-foreground">GPS 위치 미포함 스캔</p></div><Badge variant="outline" className="shrink-0">위치 없음</Badge></div>)}
              </div>
            </details>}
          </CardContent>
        </Card>
      </div>

      <AlertDialog open={!!deleteId} onOpenChange={(open) => { if (!open && !saving) setDeleteId(null) }}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>스캔 기록을 삭제하시겠습니까?</AlertDialogTitle><AlertDialogDescription>삭제한 기록은 복구할 수 없습니다.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel disabled={saving}>취소</AlertDialogCancel><AlertDialogAction onClick={() => void handleDelete()} disabled={saving} className="bg-destructive text-white hover:bg-destructive/90">{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "삭제"}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
    </div>
  )
}
