import { useEffect, useMemo, useRef, useState } from "react"
import { Briefcase, Smartphone, Wallet, Key, Trophy, Tag, MapPin, ChevronRight, Loader2 } from "lucide-react"
import { useItems } from "@/hooks/use-items"
import { MobileNav } from "@/components/layout/mobile-nav"
import { fetchItemScans, type ScanRecord } from "@/lib/scans"
import type { Item } from "@/types"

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
  return Tag
}
const fullTime = (value: string) => new Date(value).toLocaleString("ko-KR", { year:"numeric", month:"long", day:"numeric", weekday:"short", hour:"2-digit", minute:"2-digit" })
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
  const itemKey = useMemo(() => items.map(item => item.id).sort().join("|"), [items])

  // Entering the location session always starts with a clean map: no selected item and no pins.
  useEffect(() => {
    let cancelled = false
    void loadKakaoMap().then(maps => {
      if (cancelled || !mapElement.current) return
      mapInstance.current = new maps.Map(mapElement.current, {
        center: new maps.LatLng(0, 0),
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

  // Select the item containing the newest scan when the root map first opens.
  useEffect(() => {
    if (itemsLoading || selectedItem || items.length === 0) return
    let cancelled = false
    void Promise.all(items.map(async item => {
      try {
        const scans = await fetchItemScans(item.id)
        const latest = scans.reduce<ScanRecord | null>((current, scan) =>
          !current || scan.created_at > current.created_at ? scan : current, null)
        return latest ? { item, latest } : null
      } catch {
        return null
      }
    })).then(results => {
      if (cancelled) return
      const mostRecent = results
        .filter((result): result is { item: Item; latest: ScanRecord } => result !== null)
        .sort((a, b) => b.latest.created_at.localeCompare(a.latest.created_at))[0]
      if (mostRecent) setSelectedItem(mostRecent.item)
    })
    return () => { cancelled = true }
  }, [items, itemsLoading, selectedItem])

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
      const orderedScans = scans.slice().sort((a,b) => a.created_at.localeCompare(b.created_at))
      const located = orderedScans.filter(scan => scan.latitude != null && scan.longitude != null)
      setScanPoints(orderedScans.map(scan => ({
        scan,
        address: scan.latitude == null || scan.longitude == null ? "GPS 위치 미제공 스캔" : scan.location?.trim() || "주소 정보 없음",
      })))
      setLoadingScans(false)
      if (!located.length) return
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
        if (!cancelled) setScanPoints(current => current.map(point => {
          if (point.scan.latitude == null || point.scan.longitude == null) return point
          const index = located.findIndex(scan => scan.id === point.scan.id)
          return { ...point, address: index >= 0 ? resolved[index] : point.address }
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
    const locatedPoints = scanPoints.filter(point => point.scan.latitude != null && point.scan.longitude != null)
    if (!locatedPoints.length) return
    const latestLocatedId = locatedPoints[locatedPoints.length - 1].scan.id
    locatedPoints.forEach((point,index) => {
      const position = new maps.LatLng(point.scan.latitude, point.scan.longitude)
      const isLatest = point.scan.id === latestLocatedId
      const markerSize = isLatest ? 38 : 30
      const content = document.createElement("div")
      content.style.cssText = `width:${markerSize+4}px;height:${markerSize+12}px;display:flex;align-items:flex-start;justify-content:center;filter:drop-shadow(0 2px 4px rgba(0,0,0,.24));`
      content.innerHTML = `<div style="width:${markerSize}px;height:${markerSize}px;border-radius:50% 50% 50% 4px;transform:rotate(-45deg);background:${isLatest ? "#E04444" : "#3182F6"};border:${isLatest ? 3 : 2}px solid #fff;display:flex;align-items:center;justify-content:center;color:#fff;font:800 12px Pretendard,Arial,sans-serif"><span style="transform:rotate(45deg)">${index+1}</span></div>`
      const overlay = new maps.CustomOverlay({ map, position, content, yAnchor:1, zIndex:isLatest ? 1000 : 100+index })
      markerOverlays.current.push(overlay)
    })
    const latest = locatedPoints[locatedPoints.length - 1]
    map.panTo(new maps.LatLng(latest.scan.latitude, latest.scan.longitude))
    map.setLevel(5)
  }, [selectedItemId, scanPoints, selectedItem, mapReady])


  return <><main style={{minHeight:"100dvh",background:"#F2F4F6",paddingBottom:"calc(84px + env(safe-area-inset-bottom))",fontFamily:"Pretendard Variable, Pretendard, Inter, sans-serif",color:"#191F28"}}>
    <header style={{maxWidth:480,margin:"0 auto",padding:"12px 20px 14px",display:"flex",alignItems:"center",gap:12}}>
      <div style={{flex:1,minWidth:0}}><h1 style={{margin:0,fontSize:21,fontWeight:800}}>위치</h1><p style={{margin:"3px 0 0",fontSize:11.5,color:"#8B95A1"}}>소지품의 최근 스캔 위치와 기록을 확인합니다</p></div>
    </header>

    <section style={{maxWidth:480,margin:"0 auto",padding:"0 16px 14px"}}>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"0 4px 9px"}}>
        <strong style={{fontSize:13.5,fontWeight:750}}>내 소지품</strong>
        <span style={{fontSize:11.5,color:"#8B95A1"}}>{items.length}개</span>
      </div>
      {itemsLoading ? <div style={{padding:18,borderRadius:16,background:"#fff",fontSize:13,color:"#8B95A1"}}>소지품을 불러오는 중...</div> : items.length===0 ? <div style={{padding:20,borderRadius:16,background:"#fff",textAlign:"center",fontSize:13,color:"#8B95A1"}}>등록된 소지품이 없습니다.</div> : <div style={{display:"flex",gap:9,overflowX:"auto",paddingBottom:3}}>
        {items.map(item=>{const active=selectedItemId===item.id;const Icon=categoryIcon(item.category);return <button key={item.id} type="button" aria-pressed={active} onClick={()=>setSelectedItem(active?null:item)} style={{minWidth:150,maxWidth:210,flex:"0 0 auto",display:"flex",alignItems:"center",gap:10,padding:"11px 13px",borderRadius:15,border:active?"1.5px solid #3182F6":"1px solid #E5E8EB",background:active?"#EAF3FF":"#fff",color:active?"#1D64D8":"#344054",textAlign:"left",boxShadow:active?"0 3px 10px rgba(49,130,246,.10)":"none"}}>
          <span style={{width:38,height:38,borderRadius:11,background:active?"#D8E9FF":"#F2F4F6",display:"grid",placeItems:"center",overflow:"hidden",flexShrink:0}}>{item.imageUrl?<img src={item.imageUrl} alt="" style={{width:"100%",height:"100%",objectFit:"cover"}} loading="lazy" onError={(event) => { event.currentTarget.style.visibility = "hidden"; }}/>:<Icon size={19}/>}</span>
          <span style={{minWidth:0,flex:1}}><strong style={{display:"block",fontSize:13,fontWeight:750,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{item.name}</strong><span style={{display:"block",fontSize:10.5,color:"#8B95A1",marginTop:3}}>{active?"선택됨":"위치 기록 보기"}</span></span>
          <ChevronRight size={16} style={{flexShrink:0,transform:active?"rotate(90deg)":"none"}}/>
        </button>})}
      </div>}
    </section>

    <section style={{position:"relative",height:"48dvh",minHeight:310,maxHeight:540,background:"#E8EDF3",overflow:"hidden"}}>
      <div ref={mapElement} aria-label="선택한 소지품의 스캔 위치 지도" className="w-full" style={{width:"100%",minWidth:0,height:"100%"}}/>
      {(itemsLoading || loadingScans) && <div style={{position:"absolute",inset:0,display:"flex",alignItems:"center",justifyContent:"center",background:"rgba(242,244,246,.78)",gap:9,fontSize:13,color:"#667085"}}><Loader2 size={18} className="animate-spin"/>위치 기록을 불러오는 중</div>}
      {!itemsLoading&&!loadingScans&&!selectedItem&&!mapError&&<div style={{position:"absolute",left:24,right:24,bottom:18,padding:"15px 16px",borderRadius:15,background:"rgba(255,255,255,.96)",textAlign:"center",boxShadow:"0 3px 12px rgba(16,24,40,.08)"}}><strong style={{display:"block",fontSize:13.5,color:"#344054"}}>아직 표시된 위치가 없습니다</strong><span style={{display:"block",fontSize:11.5,color:"#8B95A1",marginTop:4}}>위에서 물품 이름을 선택하면 스캔 위치가 번호로 표시됩니다</span></div>}
      {mapError&&<div role="alert" style={{position:"absolute",left:16,right:16,top:16,padding:13,borderRadius:13,background:"#FFF0F1",color:"#D92D3A",fontSize:12.5}}>{mapError}</div>}
    </section>

    <section style={{maxWidth:480,margin:"0 auto",padding:"17px 18px 26px"}}>
      {!selectedItem ? <div style={{padding:"13px 4px",fontSize:12,color:"#8B95A1",textAlign:"center"}}>물품을 선택하면 해당 물품의 스캔 시간과 주소가 여기에 표시됩니다.</div> : <>
        <div style={{display:"flex",alignItems:"center",gap:11,marginBottom:14}}>
          <span style={{width:44,height:44,borderRadius:13,background:"#fff",overflow:"hidden",display:"grid",placeItems:"center",flexShrink:0}}>{selectedItem.imageUrl?<img src={selectedItem.imageUrl} alt="" style={{width:"100%",height:"100%",objectFit:"cover"}} loading="lazy" onError={(event) => { event.currentTarget.style.visibility = "hidden"; }}/>:(()=>{const Icon=categoryIcon(selectedItem.category);return <Icon size={21} color="#667085"/>})()}</span>
          <span style={{minWidth:0,flex:1}}><strong style={{display:"block",fontSize:16,fontWeight:800}}>{selectedItem.name}</strong><span style={{display:"block",fontSize:11.5,color:"#8B95A1",marginTop:3}}>스캔 기록 {scanPoints.length}건</span></span>
          {addressLoading&&<span style={{fontSize:10.5,color:"#8B95A1"}}>주소 확인 중</span>}
        </div>
        {scanPoints.length===0&&!loadingScans ? <div style={{padding:20,borderRadius:16,background:"#fff",textAlign:"center",fontSize:13,color:"#8B95A1"}}>이 물품에는 위치가 저장된 스캔 기록이 없습니다.</div> :
          <div style={{display:"flex",flexDirection:"column",gap:9}}>
            {scanPoints.slice().reverse().map((point,index)=>{const number=scanPoints.length-index;return <article key={point.scan.id} style={{display:"flex",gap:12,padding:"14px",borderRadius:16,background:"#fff",boxShadow:"0 1px 3px rgba(16,24,40,.04)"}}>
              <span style={{width:31,height:31,borderRadius:11,background:"#3182F6",color:"#fff",display:"grid",placeItems:"center",fontSize:13,fontWeight:800,flexShrink:0}}>{number}</span>
              <span style={{minWidth:0,flex:1}}><strong style={{display:"block",fontSize:12.5,fontWeight:750,color:"#344054"}}>{fullTime(point.scan.created_at)}</strong><span style={{display:"flex",alignItems:"flex-start",gap:5,marginTop:6,fontSize:12,color:"#667085",lineHeight:1.45}}><MapPin size={14} style={{flexShrink:0,marginTop:1}}/>{point.address || "GPS 위치 미제공 스캔"}</span>{point.scan.latitude != null && point.scan.longitude != null && <a href={`https://map.kakao.com/link/map/${encodeURIComponent(selectedItem.name)},${point.scan.latitude},${point.scan.longitude}`} target="_blank" rel="noopener noreferrer" style={{display:"inline-flex",alignItems:"center",gap:4,marginTop:7,fontSize:11.5,fontWeight:700,color:"#3182F6",textDecoration:"none"}}>이 위치 지도에서 보기 <ChevronRight size={13}/></a>}</span>
            </article>})}
          </div>}
      </>}
    </section>
  </main><MobileNav/></>
}
