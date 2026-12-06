import { useEffect, useMemo, useRef, useState } from "react"
import { Link } from "wouter"
import { Briefcase, Smartphone, Wallet, Key, Trophy, Tag, MapPin, Clock3, ChevronRight, Loader2 } from "lucide-react"
import { useItems } from "@/hooks/use-items"
import { MobileNav } from "@/components/layout/mobile-nav"
import { fetchItemScans, type ScanRecord } from "@/lib/scans"
import type { Item } from "@/types"
import { ITEM_CATEGORIES } from "@/constants"

declare global { interface Window { kakao?: any } }

type Point = { item: Item; scan: ScanRecord }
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
const relativeTime = (value: string) => {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60000))
  if (minutes < 1) return "방금 전"
  if (minutes < 60) return `${minutes}분 전`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}시간 전`
  const days = Math.floor(hours / 24)
  return days < 7 ? `${days}일 전` : new Date(value).toLocaleDateString("ko-KR")
}

export default function DashboardMapPage() {
  const { data: items = [], isLoading: itemsLoading } = useItems()
  const [points, setPoints] = useState<Point[]>([])
  const [loadingScans, setLoadingScans] = useState(true)
  const [mapError, setMapError] = useState("")
  const [selected, setSelected] = useState<Point | null>(null)
  const [addressByScan, setAddressByScan] = useState<Record<string,string>>({})
  const mapElement = useRef<HTMLDivElement | null>(null)
  const mapInstance = useRef<any>(null)
  const markers = useRef<any[]>([])
  const itemKey = useMemo(() => items.map(item => item.id).sort().join("|"), [items])

  useEffect(() => {
    let cancelled = false
    async function load() {
      if (itemsLoading) return
      setLoadingScans(true)
      try {
        const results = await Promise.all(items.map(async item => {
          const scans = await fetchItemScans(item.id)
          const latest = [...scans]
            .filter(scan => scan.latitude != null && scan.longitude != null)
            .sort((a,b) => b.created_at.localeCompare(a.created_at))[0]
          return latest ? { item, scan: latest } : null
        }))
        if (!cancelled) {
          const next = results.filter((point): point is Point => point !== null)
          setPoints(next)
          setSelected(current => current ? next.find(point => point.item.id === current.item.id) ?? null : next[0] ?? null)
        }
      } catch (error) {
        if (!cancelled) setMapError(error instanceof Error ? error.message : "스캔 위치를 불러오지 못했습니다.")
      } finally { if (!cancelled) setLoadingScans(false) }
    }
    void load()
    return () => { cancelled = true }
  }, [itemKey, itemsLoading])

  useEffect(() => {
    if (!mapElement.current || loadingScans || itemsLoading) return
    let cancelled = false
    void loadKakaoMap().then(maps => {
      if (cancelled || !mapElement.current) return
      const first = points[0]
      const center = first ? new maps.LatLng(first.scan.latitude, first.scan.longitude) : new maps.LatLng(37.5665,126.9780)
      const map = new maps.Map(mapElement.current, { center, level: points.length ? 8 : 10 })
      mapInstance.current = map
      if (points.length > 1) {
        const bounds = new maps.LatLngBounds()
        points.forEach(point => bounds.extend(new maps.LatLng(point.scan.latitude, point.scan.longitude)))
        map.setBounds(bounds, 52, 52, 52, 52)
      }
      markers.current.forEach(marker => marker.setMap(null))
      markers.current = points.map(point => {
        const position = new maps.LatLng(point.scan.latitude, point.scan.longitude)
        const marker = new maps.Marker({ map, position, title: point.item.name })
        maps.event.addListener(marker, "click", () => {
          setSelected(point)
          map.panTo(position)
        })
        return marker
      })
      if (first) setSelected(current => current ?? first)
    }).catch(error => { if (!cancelled) setMapError(error instanceof Error ? error.message : "카카오맵을 표시하지 못했습니다.") })
    return () => {
      cancelled = true
      markers.current.forEach(marker => marker.setMap(null))
      markers.current = []
      mapInstance.current = null
    }
  }, [points, loadingScans, itemsLoading])

  useEffect(() => {
    let cancelled = false
    if (!points.length) return
    void loadKakaoMap().then(maps => {
      if (cancelled || !maps.services?.Geocoder) return
      const geocoder = new maps.services.Geocoder()
      points.forEach(point => {
        if (addressByScan[point.scan.id]) return
        geocoder.coord2RegionCode(point.scan.longitude, point.scan.latitude, (result: any[], status: string) => {
          if (cancelled || status !== maps.services.Status.OK || !result?.length) return
          const region = result.find(entry => entry.region_type === "H") ?? result[0]
          const address = [region.region_1depth_name, region.region_2depth_name, region.region_3depth_name].filter(Boolean).join(" ")
          if (address) setAddressByScan(previous => ({ ...previous, [point.scan.id]: address }))
        })
      })
    }).catch(() => undefined)
    return () => { cancelled = true }
  }, [points, addressByScan])
  useEffect(() => {
    if (!selected || !mapInstance.current || !window.kakao?.maps) return
    mapInstance.current.panTo(new window.kakao.maps.LatLng(selected.scan.latitude, selected.scan.longitude))
  }, [selected])

  const SelectedIcon = selected ? categoryIcon(selected.item.category) : MapPin

  return <><main style={{minHeight:"100dvh",background:"#F2F4F6",paddingBottom:"calc(84px + env(safe-area-inset-bottom))",fontFamily:"Pretendard Variable, Pretendard, Inter, sans-serif",color:"#191F28"}}>
    <header style={{height:56,maxWidth:480,margin:"0 auto",padding:"0 20px",display:"flex",alignItems:"center",justifyContent:"space-between"}}>
      <div><h1 style={{margin:0,fontSize:21,fontWeight:800}}>위치</h1><p style={{margin:"3px 0 0",fontSize:11,color:"#8B95A1"}}>소지품의 가장 최근 스캔 위치</p></div>
      <span style={{fontSize:12,fontWeight:700,color:"#3182F6"}}>{points.length}개 위치</span>
    </header>
    <section style={{position:"relative",height:"62dvh",minHeight:360,maxHeight:680,background:"#E8EDF3"}}>
      <div ref={mapElement} aria-label="소지품 최근 스캔 위치 지도" style={{width:"100%",height:"100%"}}/>
      {(itemsLoading || loadingScans) && <div style={{position:"absolute",inset:0,display:"flex",alignItems:"center",justifyContent:"center",background:"rgba(242,244,246,.8)",gap:9,fontSize:13,color:"#667085"}}><Loader2 size={18} className="animate-spin"/>최근 스캔 위치를 불러오는 중</div>}
      {mapError && <div role="alert" style={{position:"absolute",left:16,right:16,top:16,padding:14,borderRadius:14,background:"#FFF0F1",color:"#D92D3A",fontSize:13}}>{mapError}</div>}
      {!itemsLoading && !loadingScans && points.length===0 && !mapError && <div style={{position:"absolute",left:20,right:20,bottom:20,padding:16,borderRadius:16,background:"#FFFFFF",fontSize:13,color:"#667085",textAlign:"center"}}>아직 위치가 확인된 스캔 기록이 없어요.</div>}
    </section>
    <section style={{maxWidth:480,margin:"-18px auto 0",position:"relative",zIndex:2,padding:"0 16px"}}>
      {selected ? <article style={{display:"flex",alignItems:"center",gap:12,padding:16,borderRadius:20,background:"#FFFFFF",boxShadow:"0 4px 18px rgba(16,24,40,.08)"}}>
        <span style={{width:48,height:48,borderRadius:14,background:"#F2F4F6",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,overflow:"hidden"}}>{selected.item.imageUrl?<img src={selected.item.imageUrl} alt="" style={{width:"100%",height:"100%",objectFit:"cover"}}/>:<SelectedIcon size={22} color="#667085"/>}</span>
        <span style={{flex:1,minWidth:0}}><strong style={{display:"block",fontSize:15,fontWeight:750,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{selected.item.name}</strong><span style={{display:"flex",alignItems:"center",gap:5,marginTop:5,fontSize:12,color:"#667085"}}><MapPin size={13}/>{addressByScan[selected.scan.id] || selected.scan.location || "주소 확인 중"}</span><span style={{display:"flex",alignItems:"center",gap:5,marginTop:3,fontSize:11,color:"#98A2B3"}}><Clock3 size={12}/>{relativeTime(selected.scan.created_at)}</span></span>
        <Link href={`/items/${selected.item.id}/scans`} aria-label="스캔 기록 보기" style={{color:"#3182F6",display:"flex",alignItems:"center"}}><ChevronRight size={20}/></Link>
      </article> : <div style={{padding:16,borderRadius:20,background:"#FFFFFF",textAlign:"center",fontSize:13,color:"#8B95A1"}}>지도에서 핀을 선택하면 소지품 정보가 표시돼요.</div>}
      {points.length>1 && <div style={{display:"flex",gap:8,overflowX:"auto",padding:"14px 0 4px"}}>{points.map(point=>{const active=selected?.item.id===point.item.id;const Icon=categoryIcon(point.item.category);return <button key={point.item.id} type="button" onClick={()=>setSelected(point)} style={{display:"flex",alignItems:"center",gap:7,flexShrink:0,padding:"9px 12px",borderRadius:999,border:active?"1px solid #3182F6":"1px solid #E5E8EB",background:active?"#E8F3FF":"#FFFFFF",color:active?"#1B64DA":"#475467",fontSize:12,fontWeight:650}}><Icon size={15}/>{point.item.name}</button>})}</div>}
    </section>
    <div style={{maxWidth:480,margin:"18px auto 0",padding:"0 20px",fontSize:11,color:"#98A2B3",lineHeight:1.6}}>지도에는 각 소지품별 가장 최근에 위치가 확인된 스캔만 표시됩니다. 실제 위치와 차이가 있을 수 있어요.</div>
  </main>
  <MobileNav />
  </>
}
