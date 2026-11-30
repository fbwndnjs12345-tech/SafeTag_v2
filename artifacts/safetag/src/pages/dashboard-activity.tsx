import { useEffect, useMemo, useRef, useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useLocation } from "wouter"
import { useTheme } from "next-themes"
import { ArrowLeft, Bell, CheckCheck, Clock3, Headphones, MapPin, MessageCircle, Package, ScanLine } from "lucide-react"
import { useAuth } from "@/hooks/use-auth"
import { fetchDashboardActivity } from "@/lib/items"
import { formatRelativeTime } from "@/lib/format-utils"
import { supabase } from "@/lib/supabase"
import { ErrorDiagnosticView } from "@/components/error-diagnostic-view"

type Filter = "all" | "scan" | "messages"
const ACTIVITY_VISITED_KEY = "safetag_activity_visited_user"
const ACTIVITY_CLEARED_KEY = "safetag_activity_cleared_notifications"
const ACTIVITY_SEEN_AT_KEY = "safetag_activity_seen_at"
const mapUrl = (lat:number,lng:number) => `https://www.google.com/maps?q=${lat},${lng}`

export default function DashboardActivityPage(){
  const {user}=useAuth()
  const {resolvedTheme,theme}=useTheme()
  const dark=(resolvedTheme??theme)==="dark"
  const [,setLocation]=useLocation()
  const client=useQueryClient()
  const [filter,setFilter]=useState<Filter>("all")
  const [clearedIds,setClearedIds]=useState<string[]>(() => {
    try { const parsed:unknown=JSON.parse(window.localStorage.getItem(ACTIVITY_CLEARED_KEY)??"[]"); return Array.isArray(parsed)?parsed.filter((id):id is string=>typeof id==="string"):[] } catch { return [] }
  })
  const [hasVisitedBefore,setHasVisitedBefore]=useState(false)
  const entryHandledRef=useRef(false)
  const {data:activity=[],isLoading,isError,error:activityError,refetch}=useQuery({queryKey:["dashboard-activity-all",user?.id],queryFn:()=>fetchDashboardActivity(),enabled:!!user})
  const colors=useMemo(()=>({page:dark?"#101013":"#F2F4F6",card:dark?"#1C1C22":"#FFFFFF",ink:dark?"#F4F4F6":"#191F28",muted:dark?"#A1A1AA":"#6B7684",line:dark?"#2C2C35":"#F0F2F4"}),[dark])
  const deduplicatedActivity = useMemo(() => {
    const seen = new Map<string, typeof activity[number]>()
    const result: typeof activity = []
    for (const entry of activity) {
      const message = entry.message ?? ""
      const normalizedType = String(entry.type ?? "").toLowerCase()
      const isAdminSignup = normalizedType === "signup" || normalizedType === "user_registered" ||
        /님이\\s*SafeTag에\\s*가입했습니다/.test(message)
      if (isAdminSignup) continue
      if (entry.type === "scan") {
        const date = new Date(entry.createdAt)
        const minute = Number.isNaN(date.getTime()) ? "" :
          `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")} ${String(date.getHours()).padStart(2,"0")}:${String(date.getMinutes()).padStart(2,"0")}`
        const key = `${entry.itemId ?? "unknown"}|${normalizedType}|${minute}`
        if (seen.has(key)) continue
        seen.set(key, entry)
      }
      result.push(entry)
    }
    return result
  }, [activity])
  const visibleActivity=deduplicatedActivity.filter(entry=>!(entry.type==="notification"&&clearedIds.includes(entry.id)))
  const filtered=visibleActivity.filter(entry=>filter==="all"||(filter==="scan"?entry.type==="scan":entry.type==="notification"))
  const hasReadNotifications=visibleActivity.some(entry=>entry.type==="notification"&&entry.read===true)
  const persistClearedIds=(ids:string[])=>{setClearedIds(ids);try{window.localStorage.setItem(ACTIVITY_CLEARED_KEY,JSON.stringify(ids))}catch{/* Keep current-session clearing when storage is unavailable. */}}
  const clearReadNotifications=()=>{const ids=activity.filter(entry=>entry.type==="notification"&&entry.read===true).map(entry=>entry.id);persistClearedIds(Array.from(new Set([...clearedIds,...ids])))}
  useEffect(()=>{
    if(!user||isLoading||isError||entryHandledRef.current)return
    entryHandledRef.current=true
    let previouslyVisited=false
    try {
      previouslyVisited=window.localStorage.getItem(ACTIVITY_VISITED_KEY)===user.id
      window.localStorage.setItem(ACTIVITY_VISITED_KEY,user.id)
      window.localStorage.setItem(ACTIVITY_SEEN_AT_KEY,new Date().toISOString())
    } catch {/* Continue with in-memory visit state. */}
    setHasVisitedBefore(previouslyVisited)
    if(previouslyVisited){
      const alreadyRead=activity.filter(entry=>entry.type==="notification"&&entry.read===true).map(entry=>entry.id)
      if(alreadyRead.length) persistClearedIds(Array.from(new Set([...clearedIds,...alreadyRead])))
    }
    const markSeen=async()=>{
      const {error}=await supabase.from("notifications").update({read:true}).eq("user_id",user.id).eq("read",false)
      if(error){console.error("[SafeTag] Failed to mark activity notifications as read",error);return}
      await client.invalidateQueries({queryKey:["dashboard-activity-all",user.id]})
      await client.invalidateQueries({queryKey:["notifications"]})
    }
    void markSeen()
  },[user,isLoading,isError,activity,client])
  const openEntry=(entry:typeof activity[number])=>{if(entry.type==="scan")setLocation(entry.itemId?`/items/${entry.itemId}`:"/dashboard");else setLocation(/문의|고객센터|답변/.test(entry.message)?"/support":"/messages")}
  const iconFor=(entry:typeof activity[number])=>entry.type==="scan"?<ScanLine size={18}/>:/메시지/.test(entry.message)?<MessageCircle size={18}/>:/문의|답변|고객센터/.test(entry.message)?<Headphones size={18}/>:<Bell size={18}/>
  const iconStyle=(entry:typeof activity[number])=>entry.type==="scan"?{backgroundColor:dark?"#18304A":"#E8F3FF",color:"#3182F6"}:/메시지/.test(entry.message)?{backgroundColor:dark?"#123629":"#E6F9F0",color:"#00B06B"}:{backgroundColor:dark?"#303039":"#EEF0F3",color:dark?"#C4C4CC":"#596579"}
  return <div style={{minHeight:"100dvh",backgroundColor:colors.page,color:colors.ink,fontFamily:"Pretendard Variable, Pretendard, sans-serif",paddingBottom:"calc(88px + env(safe-area-inset-bottom))"}}>
    <header style={{position:"sticky",top:0,zIndex:30,height:"56px",padding:"calc(10px + env(safe-area-inset-top)) 24px 8px",display:"flex",alignItems:"center",justifyContent:"space-between",backgroundColor:dark?"rgba(16,16,19,.94)":"rgba(242,244,246,.94)",backdropFilter:"blur(14px)",boxSizing:"content-box"}}>
      <div style={{display:"flex",alignItems:"center",gap:10,minWidth:0}}><button type="button" onClick={()=>setLocation("/dashboard")} aria-label="뒤로가기" style={{width:32,height:36,display:"grid",placeItems:"center",border:0,borderRadius:10,background:"transparent",color:colors.ink,cursor:"pointer"}}><ArrowLeft size={21}/></button><h1 style={{margin:0,fontSize:20,fontWeight:800,color:colors.ink,letterSpacing:"-0.03em"}}>알림</h1></div>
      {hasReadNotifications&&<button type="button" onClick={clearReadNotifications} style={{border:0,background:"transparent",padding:"8px 0 8px 12px",fontSize:13,fontWeight:600,color:"#3182F6",cursor:"pointer",whiteSpace:"nowrap"}}>확인한 알림 비우기</button>}
    </header>
    <main style={{width:"100%",maxWidth:720,margin:"0 auto",padding:"12px 20px 28px",boxSizing:"border-box"}}>
      <div style={{display:"flex",gap:7,overflowX:"auto",paddingBottom:14}}>
        {([["all","전체"],["scan","QR 스캔"],["messages","메시지 · 문의"]] as Array<[Filter,string]>).map(([key,label])=><button key={key} type="button" aria-pressed={filter===key} onClick={()=>setFilter(key)} style={{border:0,borderRadius:9999,padding:"9px 15px",backgroundColor:filter===key?(dark?"#F4F4F6":"#191F28"):(dark?"#25252D":"#FFFFFF"),color:filter===key?(dark?"#191F28":"#FFFFFF"):colors.muted,fontSize:12.5,fontWeight:filter===key?750:600,whiteSpace:"nowrap",cursor:"pointer"}}>{label}</button>)}
      </div>
      {isError?<ErrorDiagnosticView error={activityError} onRetry={()=>void refetch()} />:isLoading?<div aria-label="알림 불러오는 중" style={{display:"flex",flexDirection:"column",gap:10}}><style>{`@keyframes safetagActivityShimmer{0%{background-position:100% 0}100%{background-position:-100% 0}}`}</style>{[0,1,2].map(i=><div key={i} style={{height:88,borderRadius:20,background:dark?"linear-gradient(90deg,#1C1C22 25%,#26262E 50%,#1C1C22 75%)":"linear-gradient(90deg,#EAECEF 25%,#F5F6F8 50%,#EAECEF 75%)",backgroundSize:"200% 100%",animation:"safetagActivityShimmer 1.35s ease-in-out infinite"}} />)}</div>:filtered.length===0?<div style={{display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",textAlign:"center",padding:"56px 24px",backgroundColor:dark?"#1C1C22":"#FFFFFF",borderRadius:"20px",margin:"8px 20px"}}><div style={{width:"52px",height:"52px",borderRadius:"9999px",backgroundColor:dark?"#25252D":"#F2F4F6",display:"flex",alignItems:"center",justifyContent:"center",marginBottom:"14px"}}><Bell size={24} color="#8B95A1"/></div><p style={{margin:"0",fontSize:14,fontWeight:700}}>표시할 알림이 없습니다.</p><p style={{margin:"6px 0 0",fontSize:12.5,color:colors.muted}}>새로운 활동이 생기면 여기에 표시됩니다.</p></div>:
      <section style={{borderRadius:22,overflow:"hidden",backgroundColor:colors.card}}>
        {filtered.map((entry,index)=>{const hasLocation=entry.type==="scan"&&entry.latitude!==null&&entry.longitude!==null;return <div key={entry.id} style={{display:"flex",gap:12,padding:"16px 18px",borderBottom:index===filtered.length-1?"none":`1px solid ${colors.line}`,alignItems:"flex-start"}}>
          <div style={{width:40,height:40,flexShrink:0,borderRadius:20,display:"grid",placeItems:"center",...iconStyle(entry)}}>{iconFor(entry)}</div>
          <div style={{minWidth:0,flex:1}}>
            <button type="button" onClick={()=>openEntry(entry)} style={{display:"block",width:"100%",padding:0,border:0,background:"transparent",textAlign:"left",color:colors.ink,cursor:"pointer"}}>
              <div style={{fontSize:14.5,fontWeight:750,lineHeight:1.4}}>{entry.itemName||(/메시지/.test(entry.message)?"새 메시지":"알림")}</div>
              <div style={{marginTop:3,fontSize:13.5,lineHeight:1.5,color:colors.muted,overflowWrap:"anywhere"}}>{entry.message}</div>
              <div style={{display:"flex",alignItems:"center",gap:5,marginTop:4,fontSize:12,color:"#8B95A1",fontVariantNumeric:"tabular-nums"}}><Clock3 size={12}/>{formatRelativeTime(entry.createdAt)}</div>
            </button>
            {hasLocation&&<a href={mapUrl(entry.latitude!,entry.longitude!)} target="_blank" rel="noopener noreferrer" onClick={e=>e.stopPropagation()} style={{display:"inline-flex",alignItems:"center",gap:4,marginTop:8,fontSize:12.5,fontWeight:700,color:"#3182F6",textDecoration:"none"}}><MapPin size={13}/>스캔 위치 확인하기 &gt;</a>}
          </div>
        </div>})}
      </section>}
    </main>
  </div>
}
