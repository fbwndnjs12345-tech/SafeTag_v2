import { useEffect, useMemo, useRef, useState } from "react"
import { Link } from "wouter"
import { Briefcase, Smartphone, Wallet, Key, Trophy, Package, MapPin, Clock3, ChevronRight, Loader2, LocateFixed, Plus, Minus } from "lucide-react"
import { useItems } from "@/hooks/use-items"
import { MobileNav } from "@/components/layout/mobile-nav"
import { fetchItemScans, type ScanRecord } from "@/lib/scans"
import type { Item } from "@/types"
import { formatDateTime } from "@/lib/date-format"

declare global { interface Window { kakao?: any } }

let kakaoMapPromise: Promise<any> | null = null
function loadKakaoMap() {
  const key = import.meta.env.VITE_KAKAO_MAPS_API_KEY as string | undefined
  if (!key) return Promise.reject(new Error("카카오맵 설정을 확인할 수 없습니다."))
  if (window.kakao?.maps) return Promise.resolve(window.kakao.maps)
  if (kakaoMapPromise) return kakaoMapPromise
  kakaoMapPromise = new Promise((resolve, reject) => {
    const finish = () => {
      if (!window.kakao?.maps?.load) return reject(new Error("카카오맵을 불러오지 못했습니다."))
      window.kakao.maps.load(() => resolve(window.kakao.maps))
    }
    const existing = document.querySelector('script[data-safetag-kakao-maps]') as HTMLScriptElement | null
    if (existing) {
      if (window.kakao?.maps?.load) finish()
      else { existing.addEventListener("load", finish, { once: true }); existing.addEventListener("error", () => reject(new Error("카카오맵을 불러오지 못했습니다.")), { once: true }) }
      return
    }
    const script = document.createElement("script")
    script.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(key)}&autoload=false&libraries=services`
    script.async = true
    script.dataset.safetagKakaoMaps = "true"
    script.onload = finish
    script.onerror = () => reject(new Error("카카오맵을 불러오지 못했습니다."))
    document.head.appendChild(script)
  })
  return kakaoMapPromise
}
const categoryIcon = (category: string) => {
  const value = category.toLowerCase()
  if (/electronics|phone|tablet/.test(value)) return Smartphone
  if (/bag|backpack/.test(value)) return Briefcase
  if (/wallet/.test(value)) return Wallet
  if (/key/.test(value)) return Key
  if (/sports|bicycle/.test(value)) return Trophy
  return Package
}
const fullTime = formatDateTime
type ScanPoint = { scan: ScanRecord; address: string }

export default function DashboardMapPage() {
  const { data: items = [], isLoading: itemsLoading } = useItems()
  const [selectedItem, setSelectedItem] = useState<Item | null>(null)
  const [scanPoints, setScanPoints] = useState<ScanPoint[]>([])
  const [loadingScans, setLoadingScans] = useState(false)
  const [mapError, setMapError] = useState("")
  const [addressLoading, setAddressLoading] = useState(false)
  const [mapReady, setMapReady] = useState(false)
  const mapElement = useRef<HTMLDivElement | null>(null)
  const mapInstance = useRef<any>(null)
  const markerOverlays = useRef<any[]>([])
  const selectedItemId = selectedItem?.id ?? ""
  const hasLocatedScans = scanPoints.some(point => point.scan.latitude != null && point.scan.longitude != null)
  const itemKey = useMemo(() => items.map(item => item.id).sort().join("|"), [items])

  useEffect(() => {
    if (itemsLoading || selectedItem || items.length === 0) return
    let active = true
    void Promise.all(items.map(async item => {
      try {
        const scans = await fetchItemScans(item.id)
        const latest = scans.reduce<ScanRecord | null>((best, scan) => !best || scan.created_at > best.created_at ? scan : best, null)
        return { item, latest }
      } catch { return { item, latest: null } }
    })).then(results => {
      if (!active) return
      const candidates = results.filter((entry): entry is { item: Item; latest: ScanRecord } => !!entry.latest)
      candidates.sort((a,b)=>b.latest.created_at.localeCompare(a.latest.created_at))
      setSelectedItem(candidates[0]?.item ?? null)
    })
    return () => { active = false }
  }, [items, itemsLoading, selectedItem])

  // Entering the location session always starts with a clean map: no selected item and no pins.
  useEffect(() => {
    let cancelled = false
    void loadKakaoMap().then(maps => {
      if (cancelled || !mapElement.current) return
      mapInstance.current = new maps.Map(mapElement.current, {
        center: new maps.LatLng(37.5665, 126.9780),
        level: 8,
      })
      setMapReady(true)
    }).catch(error => { if (!cancelled) setMapError(error instanceof Error ? error.message : "지도를 불러오지 못했습니다.") })
    return () => {
      cancelled = true
      markerOverlays.current.forEach(overlay => overlay.setMap(null))
      markerOverlays.current = []
      mapInstance.current = null
    }
  }, [])

  // Selecting an item loads only that item's complete scan history.
  useEffect(() => {
    let cancelled = false
    markerOverlays.current.forEach(overlay => overlay.setMap(null))
    markerOverlays.current = []
    setScanPoints([])
    setMapError("")
    if (!selectedItemId) return
    setLoadingScans(true)
    void fetchItemScans(selectedItemId).then(async scans => {
      if (cancelled) return
      const ordered = scans.slice().sort((a,b) => b.created_at.localeCompare(a.created_at))
      const located = ordered.filter(scan => scan.latitude != null && scan.longitude != null)
      setScanPoints(ordered.map(scan => ({ scan, address: scan.latitude == null || scan.longitude == null ? "GPS 위치 미포함 스캔" : scan.location?.trim() || "" })))
      setLoadingScans(false)
      if (!located.length) { mapInstance.current?.relayout?.(); return }
      try {
        const maps = await loadKakaoMap()
        if (cancelled || !mapInstance.current) return
        const geocoder = maps.services?.Geocoder ? new maps.services.Geocoder() : null
        if (!geocoder) return
        setAddressLoading(true)
        const resolved = await Promise.all(located.map(scan => new Promise<string>(resolve => {
          geocoder.coord2Address(scan.longitude, scan.latitude, (result: any[], status: string) => {
            if (status === maps.services.Status.OK && result?.[0]) {
              const entry = result[0]
              resolve(entry.road_address?.address_name || entry.address?.address_name || scan.location?.trim() || "주소 정보 없음")
            } else resolve(scan.location?.trim() || "주소 정보 없음")
          })
        })))
        if (!cancelled) setScanPoints(ordered.map(scan => {
          const index = located.findIndex(entry => entry.id === scan.id)
          return { scan, address: index < 0 ? "GPS 위치 미포함 스캔" : resolved[index] }
        }))
      } catch { /* Stored location text remains the fallback. */ }
      finally { if (!cancelled) setAddressLoading(false) }
    }).catch(error => {
      if (!cancelled) { setMapError(error instanceof Error ? error.message : "스캔 기록을 불러오지 못했습니다."); setLoadingScans(false) }
    })
    return () => { cancelled = true }
  }, [selectedItemId, itemKey])

  // Pins are rendered only for the currently selected item.
  useEffect(() => {
    const map = mapInstance.current
    const maps = window.kakao?.maps
    if (!map || !maps || !mapReady) return
    markerOverlays.current.forEach(overlay => overlay.setMap(null))
    markerOverlays.current = []
    if (!selectedItem || !scanPoints.length) return
    map.relayout?.()
    const bounds = new maps.LatLngBounds()
    const newestLocatedScanId = scanPoints.find(point => point.scan.latitude != null && point.scan.longitude != null)?.scan.id
    scanPoints.forEach((point,index) => {
      const latitude = point.scan.latitude
      const longitude = point.scan.longitude
      if (latitude == null || longitude == null) return
      const duplicateIndex = scanPoints.slice(0,index).filter(previous => previous.scan.latitude != null && previous.scan.longitude != null && Math.abs(previous.scan.latitude-latitude) < 0.000001 && Math.abs(previous.scan.longitude-longitude) < 0.000001).length
      const offsetRadius = duplicateIndex === 0 ? 0 : 0.00008 * Math.ceil(duplicateIndex / 6)
      const offsetAngle = duplicateIndex * 2.399963
      const position = new maps.LatLng(latitude + Math.sin(offsetAngle)*offsetRadius, longitude + Math.cos(offsetAngle)*offsetRadius)
      const newest = point.scan.id === newestLocatedScanId
      bounds.extend(position)
      const content = document.createElement("div")
      content.style.cssText = (newest?"width:86px;height:68px;":"width:46px;height:54px;") + "display:flex;flex-direction:column;align-items:center;justify-content:flex-start;filter:drop-shadow(0 2px 4px rgba(0,0,0,.24));" + (newest ? "animation:safetag-map-pulse 1.8s ease-out infinite;" : "")
      content.innerHTML = `${newest?'<span style="margin-bottom:3px;padding:3px 7px;border-radius:999px;background:#155EEF;color:#fff;font:700 10px Pretendard,Arial,sans-serif;white-space:nowrap">최근 스캔</span>':""}<div style="width:${newest?40:30}px;height:${newest?40:30}px;border-radius:50% 50% 50% 4px;transform:rotate(-45deg);background:#3182F6;border:2px solid #fff;display:flex;align-items:center;justify-content:center;color:#fff;font:800 12px Pretendard,Arial,sans-serif"><span style="transform:rotate(45deg)">${index+1}</span></div>`
      const overlay = new maps.CustomOverlay({ map, position, content, yAnchor:1, zIndex:100+index })
      markerOverlays.current.push(overlay)
    })
    const locatedPoints = scanPoints.flatMap(point => { const latitude = point.scan.latitude; const longitude = point.scan.longitude; return latitude == null || longitude == null ? [] : [{ ...point, scan: { ...point.scan, latitude, longitude } }] })
    if (locatedPoints.length === 1) { map.setCenter(new maps.LatLng(locatedPoints[0].scan.latitude,locatedPoints[0].scan.longitude)); map.setLevel(5) }
    else if (locatedPoints.length > 1) map.setBounds(bounds, 64, 44, 190, 44)
  }, [selectedItemId, scanPoints, selectedItem, mapReady])

  const clearSelection = () => {
    markerOverlays.current.forEach(overlay => overlay.setMap(null))
    markerOverlays.current = []
    setSelectedItem(null)
    setScanPoints([])
    setMapError("")
    if (mapInstance.current && window.kakao?.maps) {
      mapInstance.current.setCenter(new window.kakao.maps.LatLng(37.5665,126.9780))
      mapInstance.current.setLevel(8)
    }
  }

  return <><style>{`@keyframes safetag-map-pulse{0%{transform:scale(.9);opacity:1}50%{transform:scale(1.08);opacity:1}100%{transform:scale(.9);opacity:1}}`}</style><main style={{minHeight:"100dvh",background:"hsl(var(--background))",paddingBottom:"calc(84px + env(safe-area-inset-bottom))",fontFamily:"Pretendard Variable, Pretendard, Inter, sans-serif",color:"hsl(var(--foreground))"}}>
    <header style={{maxWidth:480,margin:"0 auto",padding:"12px 20px 14px",display:"flex",alignItems:"center",gap:12}}>
      <div style={{flex:1,minWidth:0}}><h1 style={{margin:0,fontSize:22,fontWeight:750}}>위치</h1><p style={{margin:"3px 0 0",fontSize:11.5,color:"hsl(var(--muted-foreground))"}}>최근 스캔 위치와 기록을 확인합니다</p></div>
    </header>

    <section style={{maxWidth:480,margin:"0 auto",padding:"0 16px 14px"}}>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"0 4px 9px"}}>
        <strong style={{fontSize:13.5,fontWeight:750}}>내 소지품</strong>
        <span style={{fontSize:11.5,color:"hsl(var(--muted-foreground))"}}>{items.length}개</span>
      </div>
      {itemsLoading ? <div style={{padding:18,borderRadius:16,background:"hsl(var(--card))",fontSize:13,color:"hsl(var(--muted-foreground))"}}>소지품을 불러오는 중...</div> : items.length===0 ? <div style={{padding:20,borderRadius:16,background:"hsl(var(--card))",textAlign:"center",fontSize:13,color:"hsl(var(--muted-foreground))"}}>등록된 소지품이 없습니다.</div> : <div style={{display:"flex",gap:9,overflowX:"auto",paddingBottom:3}}>
        {items.map(item=>{const active=selectedItemId===item.id;const Icon=categoryIcon(item.category);return <button key={item.id} type="button" aria-pressed={active} onClick={()=>setSelectedItem(active?null:item)} style={{minWidth:150,maxWidth:210,flex:"0 0 auto",display:"flex",alignItems:"center",gap:10,padding:"11px 13px",borderRadius:15,border:active?"1.5px solid hsl(var(--primary))":"1px solid hsl(var(--border))",background:active?"hsl(var(--accent))":"hsl(var(--card))",color:active?"hsl(var(--primary))":"hsl(var(--foreground))",textAlign:"left",boxShadow:active?"0 3px 10px rgba(49,130,246,.10)":"none"}}>
          <span style={{width:38,height:38,borderRadius:11,background:active?"hsl(var(--accent))":"hsl(var(--muted))",display:"grid",placeItems:"center",overflow:"hidden",flexShrink:0}}>{item.imageUrl?<img src={item.imageUrl} alt="" style={{width:"100%",height:"100%",objectFit:"cover"}}/>:<Icon size={19}/>}</span>
          <span style={{minWidth:0,flex:1}}><strong style={{display:"block",fontSize:13,fontWeight:750,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{item.name}</strong><span style={{display:"block",fontSize:10.5,color:"hsl(var(--muted-foreground))",marginTop:3}}>{active?"선택됨":"위치 기록 보기"}</span></span>
          <ChevronRight size={16} style={{flexShrink:0,transform:active?"rotate(90deg)":"none"}}/>
        </button>})}
      </div>}
    </section>

    <section style={{position:"relative",height:"48dvh",minHeight:310,maxHeight:540,background:"hsl(var(--muted))",overflow:"hidden"}}>
      <div ref={mapElement} aria-label="선택한 소지품의 스캔 위치 지도" style={{width:"100%",height:"100%",display:hasLocatedScans?"block":"none"}}/>
      {(itemsLoading || loadingScans) && <div role="status" aria-label="위치 기록 불러오는 중" style={{position:"absolute",top:12,left:12,width:30,height:30,borderRadius:999,display:"grid",placeItems:"center",background:"rgba(255,255,255,.94)",color:"#3182F6"}}><Loader2 size={16} className="animate-spin"/></div>}
      {hasLocatedScans && <div style={{position:"absolute",right:12,bottom:14,display:"flex",flexDirection:"column",gap:7}}>
        <button type="button" aria-label="내 위치로 이동" onClick={()=>{if(!navigator.geolocation||!mapInstance.current||!window.kakao?.maps)return;navigator.geolocation.getCurrentPosition(position=>{mapInstance.current.setCenter(new window.kakao.maps.LatLng(position.coords.latitude,position.coords.longitude));mapInstance.current.setLevel(4)},()=>setMapError("현재 위치를 확인할 수 없습니다."),{enableHighAccuracy:true,timeout:10000})}} style={{width:42,height:42,border:0,borderRadius:12,background:"hsl(var(--card))",color:"hsl(var(--foreground))",display:"grid",placeItems:"center",boxShadow:"0 2px 8px rgba(16,24,40,.16)"}}><LocateFixed size={19}/></button>
        <button type="button" aria-label="확대" onClick={()=>mapInstance.current?.setLevel(Math.max(1,mapInstance.current.getLevel()-1))} style={{width:42,height:42,border:0,borderRadius:12,background:"hsl(var(--card))",color:"hsl(var(--foreground))",display:"grid",placeItems:"center",boxShadow:"0 2px 8px rgba(16,24,40,.16)"}}><Plus size={19}/></button>
        <button type="button" aria-label="축소" onClick={()=>mapInstance.current?.setLevel(Math.min(14,mapInstance.current.getLevel()+1))} style={{width:42,height:42,border:0,borderRadius:12,background:"hsl(var(--card))",color:"hsl(var(--foreground))",display:"grid",placeItems:"center",boxShadow:"0 2px 8px rgba(16,24,40,.16)"}}><Minus size={19}/></button>
      </div>}
      {!itemsLoading&&!loadingScans&&(!selectedItem||!hasLocatedScans)&&!mapError&&<div style={{position:"absolute",left:24,right:24,bottom:18,padding:"15px 16px",borderRadius:15,background:"rgba(255,255,255,.96)",textAlign:"center",boxShadow:"0 3px 12px rgba(16,24,40,.08)"}}><strong style={{display:"block",fontSize:13.5,color:"hsl(var(--foreground))"}}>{selectedItem?"위치가 포함된 스캔 기록이 없습니다":"표시할 스캔 위치가 없습니다"}</strong><span style={{display:"block",fontSize:11.5,color:"hsl(var(--muted-foreground))",marginTop:4}}>{selectedItem?"GPS 위치가 저장된 스캔이 발생하면 지도에 표시됩니다":"최근 스캔이 있는 소지품을 자동으로 선택합니다"}</span></div>}
      {mapError&&<div role="alert" style={{position:"absolute",left:16,right:16,top:16,padding:13,borderRadius:13,background:"hsl(var(--destructive) / .10)",color:"hsl(var(--destructive))",fontSize:12.5}}>{mapError}</div>}
    </section>

    <section style={{maxWidth:480,margin:"0 auto",padding:"17px 18px 26px"}}>
      {!selectedItem ? <div style={{padding:"13px 4px",fontSize:12,color:"hsl(var(--muted-foreground))",textAlign:"center"}}>물품을 선택하면 해당 물품의 스캔 시간과 주소가 여기에 표시됩니다.</div> : <>
        <div style={{display:"flex",alignItems:"center",gap:11,marginBottom:14}}>
          <span style={{width:44,height:44,borderRadius:13,background:"hsl(var(--card))",overflow:"hidden",display:"grid",placeItems:"center",flexShrink:0}}>{selectedItem.imageUrl?<img src={selectedItem.imageUrl} alt="" style={{width:"100%",height:"100%",objectFit:"cover"}}/>:(()=>{const Icon=categoryIcon(selectedItem.category);return <Icon size={21} color="#667085"/>})()}</span>
          <span style={{minWidth:0,flex:1}}><strong style={{display:"block",fontSize:16,fontWeight:800}}>{selectedItem.name}</strong><span style={{display:"block",fontSize:11.5,color:"hsl(var(--muted-foreground))",marginTop:3}}>전체 스캔 {scanPoints.length}건 · 지도 핀 {scanPoints.filter(point=>point.scan.latitude!=null&&point.scan.longitude!=null).length}개</span></span>
          {addressLoading&&<span style={{fontSize:10.5,color:"hsl(var(--muted-foreground))"}}>주소 확인 중</span>}
        </div>
        {scanPoints.length===0&&!loadingScans ? <div style={{padding:20,borderRadius:16,background:"hsl(var(--card))",textAlign:"center",fontSize:13,color:"hsl(var(--muted-foreground))"}}>이 물품에는 위치가 저장된 스캔 기록이 없습니다.</div> :
          <div style={{display:"flex",flexDirection:"column",gap:9}}>
            {scanPoints.slice().reverse().map((point,index)=>{const number=scanPoints.length-index;return <article key={point.scan.id} role="button" tabIndex={0} onClick={()=>{if(point.scan.latitude!=null&&point.scan.longitude!=null&&mapInstance.current&&window.kakao?.maps){mapInstance.current.setCenter(new window.kakao.maps.LatLng(point.scan.latitude,point.scan.longitude));mapInstance.current.setLevel(4)}}} onKeyDown={event=>{if((event.key==="Enter"||event.key===" ")&&point.scan.latitude!=null&&point.scan.longitude!=null&&mapInstance.current&&window.kakao?.maps){event.preventDefault();mapInstance.current.setCenter(new window.kakao.maps.LatLng(point.scan.latitude,point.scan.longitude));mapInstance.current.setLevel(4)}}} style={{display:"flex",gap:12,padding:"14px",borderRadius:16,background:"hsl(var(--card))",boxShadow:"0 1px 3px rgba(16,24,40,.04)",cursor:point.scan.latitude!=null&&point.scan.longitude!=null?"pointer":"default"}}>
              <span style={{width:31,height:31,borderRadius:11,background:"#3182F6",color:"#fff",display:"grid",placeItems:"center",fontSize:13,fontWeight:800,flexShrink:0}}>{number}</span>
              <span style={{minWidth:0,flex:1}}><strong style={{display:"block",fontSize:12.5,fontWeight:750,color:"hsl(var(--foreground))"}}>{fullTime(point.scan.created_at)}</strong><span style={{display:"flex",alignItems:"flex-start",gap:5,marginTop:6,fontSize:12,color:"hsl(var(--muted-foreground))",lineHeight:1.45}}><MapPin size={14} style={{flexShrink:0,marginTop:1}}/>{point.address||"주소 정보 없음"}</span><a href={`https://map.kakao.com/link/map/${encodeURIComponent(selectedItem.name)},${point.scan.latitude},${point.scan.longitude}`} target="_blank" rel="noopener noreferrer" style={{display:"inline-flex",alignItems:"center",gap:4,marginTop:7,fontSize:11.5,fontWeight:700,color:"hsl(var(--primary))",textDecoration:"none"}}>이 위치 지도에서 보기 <ChevronRight size={13}/></a></span>
            </article>})}
          </div>}
      </>}
    </section>
  </main><MobileNav/></>
}
