import { useEffect, useMemo, useState } from "react"
import { Activity, MessageSquare, Package, Users, ScanLine, ArrowUpRight, TrendingUp } from "lucide-react"
import { Link } from "wouter"
import { supabase } from "@/lib/supabase"
import AdminLayout from "@/components/admin/admin-layout"
import { formatAdminEmail } from "@/lib/admin-utils"
import { openAdminInspector } from "@/components/admin/admin-inspector-events"
import { getAdminCount, useAdminItems, useAdminMessages, useAdminScans, useAdminUsers } from "@/hooks/use-admin-data"
import { useAdminOperationsSummary } from "@/hooks/use-admin-operations"

type TrendPoint={day:string;label:string;scans:number;users:number}
const cardStyle:React.CSSProperties={background:"#FFFFFF",border:"1px solid #E5E8EB",borderRadius:16,padding:20,minWidth:0}
const muted="#667085"
function pct(today:number,yesterday:number){if(yesterday===0)return today===0?0:100;return Math.round(((today-yesterday)/yesterday)*100)}
export default function AdminDashboardPage(){
  const [counts,setCounts]=useState<Record<string,number>>({})
  const [daily,setDaily]=useState({usersToday:0,usersYesterday:0,scansToday:0,scansYesterday:0})
  const [trend,setTrend]=useState<TrendPoint[]>([])
  const [categories,setCategories]=useState<Array<{name:string;count:number;percent:number}>>([])
  const [error,setError]=useState("")
  const [revealEmails,setRevealEmails]=useState(false)
  useEffect(()=>{const handler=(event:Event)=>setRevealEmails((event as CustomEvent<boolean>).detail===true);window.addEventListener("safetag:admin-email-visibility",handler);return()=>window.removeEventListener("safetag:admin-email-visibility",handler)},[])
  
  const [anomalies,setAnomalies]=useState<Array<{kind:string;item_id:string;count:number;scan_id?:string}>>([])
  const users=useAdminUsers(5),items=useAdminItems(5),scans=useAdminScans(5),messages=useAdminMessages(5),ops=useAdminOperationsSummary()
  useEffect(()=>{
    let active=true
    Promise.all(["users","items","scans"].map(async key=>[key,await getAdminCount(key as "users"|"items"|"scans") ] as const)).then(values=>{if(active)setCounts(Object.fromEntries(values))}).catch(()=>{if(active)setError("일부 통계 데이터를 불러오지 못했습니다.")})
    const today=new Date();today.setHours(0,0,0,0)
    const start=new Date(today);start.setDate(start.getDate()-6)
    const yesterday=new Date(today);yesterday.setDate(yesterday.getDate()-1)
    Promise.all([
      supabase.from("users").select("created_at").gte("created_at",start.toISOString()),
      supabase.from("scans").select("created_at").gte("created_at",start.toISOString()),
      supabase.from("items").select("category"),
      supabase.from("users").select("id",{count:"exact",head:true}).gte("created_at",today.toISOString()),
      supabase.from("users").select("id",{count:"exact",head:true}).gte("created_at",yesterday.toISOString()).lt("created_at",today.toISOString()),
      supabase.from("scans").select("id",{count:"exact",head:true}).gte("created_at",today.toISOString()),
      supabase.from("scans").select("id",{count:"exact",head:true}).gte("created_at",yesterday.toISOString()).lt("created_at",today.toISOString()),
    ]).then(([u,s,it,ut,uy,st,sy])=>{
      if(!active)return
      const failed=[u,s,it,ut,uy,st,sy].some(x=>x.error);if(failed){setError("추세 통계 일부를 불러오지 못했습니다.");return}
      const days=Array.from({length:7},(_,i)=>{const d=new Date(start);d.setDate(start.getDate()+i);const key=d.toISOString().slice(0,10);return{day:key,label:`${d.getMonth()+1}/${d.getDate()}`,scans:0,users:0}})
      const map=new Map(days.map(d=>[d.day,d]))
      ;(u.data??[]).forEach(row=>{const point=map.get(String(row.created_at).slice(0,10));if(point)point.users++})
      ;(s.data??[]).forEach(row=>{const point=map.get(String(row.created_at).slice(0,10));if(point)point.scans++})
      setTrend(days);setDaily({usersToday:ut.count??0,usersYesterday:uy.count??0,scansToday:st.count??0,scansYesterday:sy.count??0})
      const grouped=new Map<string,number>();(it.data??[]).forEach(row=>{const key=row.category||"etc";grouped.set(key,(grouped.get(key)??0)+1)})
      const total=(it.data??[]).length
      setCategories([...grouped.entries()].map(([name,count])=>({name,count,percent:total?Math.round(count/total*100):0})).sort((a,b)=>b.count-a.count))
    }).catch(()=>{if(active)setError("통계 데이터를 불러오지 못했습니다.")})
    return()=>{active=false}
  },[])
  const maxValue=Math.max(1,...trend.map(x=>Math.max(x.scans,x.users)))
  const points=useMemo(()=>trend.map((d,i)=>({x:40+i*88,y:174-(d.users/maxValue)*130})),[trend,maxValue])
  const path=points.map((p,i)=>`${i===0?"M":"L"} ${p.x} ${p.y}`).join(" ")
  const pending=(ops.data.support_open??0)+(ops.data.reports_open??0)
  const loading=users.loading||items.loading||scans.loading||messages.loading
  const fmt=(value:number)=>new Intl.NumberFormat("ko-KR").format(value)
  return <AdminLayout><div style={{display:"flex",flexDirection:"column",gap:22,color:"#191F28"}}><style>{`@media(max-width:900px){.admin-kpi-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important}.admin-chart-grid{grid-template-columns:1fr!important}.admin-activity-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important}}@media(max-width:520px){.admin-activity-grid{grid-template-columns:1fr 1fr!important}}`}</style>
    <div style={{display:"flex",justifyContent:"space-between",gap:12,alignItems:"start"}}><div><h1 style={{fontSize:25,fontWeight:800,letterSpacing:"-.04em"}}>대시보드</h1><p style={{fontSize:13,color:muted,marginTop:5}}>SafeTag 서비스 운영 현황과 최근 활동을 확인합니다.</p></div><button type="button" onClick={()=>void navigator.clipboard.writeText(`SafeTag 주간 운영 브리핑\
가입자 ${counts.users??0}명 · 등록 물건 ${counts.items??0}개 · 누적 QR 스캔 ${counts.scans??0}건\
최근 7일 신규 가입 ${trend.reduce((a,x)=>a+x.users,0)}명 · QR 스캔 ${trend.reduce((a,x)=>a+x.scans,0)}건\
미답변 문의 ${ops.data.support_open??0}건 · 미처리 신고 ${ops.data.reports_open??0}건\
이상 징후 ${anomalies.length}건`)} style={{border:"1px solid #D0D5DD",borderRadius:9,padding:"8px 11px",fontSize:11,whiteSpace:"nowrap"}}>주간 운영 브리핑 복사</button></div>
    {pending>0&&<Link href="/admin/support" style={{display:"block",padding:13,borderRadius:12,background:"#FFF0F1",border:"1px solid #FDA29B",color:"#B42318",fontSize:12,fontWeight:750,textDecoration:"none"}}>긴급 처리 필요 · 미답변 문의 {ops.data.support_open??0}건 / 미처리 신고 {ops.data.reports_open??0}건 — 즉시 확인</Link>}{anomalies.length>0&&<section style={{...cardStyle,borderColor:"#FDB022",background:"#FFFAEB"}}><b style={{fontSize:13,color:"#B54708"}}>이상 징후 감지 · 최근 24시간</b>{anomalies.map((a,i)=><div key={i} style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:10,paddingTop:10}}><span style={{fontSize:12,color:"#7A2E0E"}}>{a.kind} · 물건 {a.item_id.slice(0,8)} · {a.count}건</span><button type="button" onClick={async()=>{if(!a.scan_id||!window.confirm("관련 대화방을 즉시 차단하시겠습니까?"))return;const {error}=await supabase.rpc("admin_block_scan_conversation",{p_conversation_id:a.scan_id,p_reason:"이상 징후 자동 탐지 후 관리자 격리"});if(error)setError(error.message);else setAnomalies(v=>v.filter(x=>x.scan_id!==a.scan_id&&x.item_id!==a.item_id))}} style={{border:"1px solid #F79009",borderRadius:8,padding:"6px 9px",fontSize:11,color:"#B54708"}}>즉시 격리</button></div>)}</section>}{error&&<div role="status" style={{padding:12,borderRadius:10,background:"#FFF0F1",color:"#D93645",fontSize:12}}>{error}</div>}
    <section className="admin-kpi-grid" style={{display:"grid",gridTemplateColumns:"repeat(4, minmax(0, 1fr))",gap:14}}>
      {[
        {label:"전체 가입자",value:counts.users??0,icon:Users,delta:pct(daily.usersToday,daily.usersYesterday),sub:`오늘 신규 ${daily.usersToday}명`},
        {label:"등록 소지품",value:counts.items??0,icon:Package,delta:null,sub:`최근 등록 ${items.data.length}건 확인`},
        {label:"누적 QR 스캔",value:counts.scans??0,icon:Activity,delta:pct(daily.scansToday,daily.scansYesterday),sub:`오늘 ${daily.scansToday}건 · 전일 ${daily.scansYesterday}건`},
        {label:"미처리 문의·신고",value:pending,icon:MessageSquare,delta:null,sub:`문의 ${ops.data.support_open??0}건 · 신고 ${ops.data.reports_open??0}건`},
      ].map(card=><div key={card.label} style={cardStyle}><div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8}}><span style={{fontSize:12,fontWeight:650,color:muted}}>{card.label}</span><card.icon size={18} color="#98A2B3"/></div><div style={{fontSize:29,fontWeight:800,letterSpacing:"-.04em",marginTop:14}}>{loading?"—":fmt(card.value)}</div><div style={{fontSize:11,color:muted,marginTop:8}}>{card.delta!==null?<span style={{color:card.delta>0?"#16834A":card.delta<0?"#D97706":muted,fontWeight:700}}>{card.delta>0?"+":""}{card.delta}% · </span>:null}{card.sub}</div><svg viewBox="0 0 84 22" aria-hidden="true" style={{width:84,height:22,marginTop:8}}><polyline fill="none" stroke="#3182F6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" points={trend.map((d,i)=>{const values=card.label==="전체 가입자"?trend.map(x=>x.users):trend.map(x=>x.scans);const max=Math.max(1,...values);return `${i*14},${20-(values[i]/max)*17}`}).join(" ")}/></svg></div>)}
    </section>
    <section className="admin-chart-grid" style={{display:"grid",gridTemplateColumns:"minmax(0, 2fr) minmax(250px, 1fr)",gap:16}}>
      <div style={cardStyle}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8,marginBottom:14}}><div><h2 style={{fontSize:15,fontWeight:750}}>최근 7일 운영 추세</h2><p style={{fontSize:11,color:muted,marginTop:4}}>일별 QR 스캔 및 신규 가입</p></div><div style={{display:"flex",gap:12,fontSize:11,color:muted}}><span><i style={{display:"inline-block",width:8,height:8,borderRadius:2,background:"#3182F6",marginRight:5}}/>스캔</span><span><i style={{display:"inline-block",width:8,height:8,borderRadius:99,background:"#12B76A",marginRight:5}}/>가입</span></div></div>
        <svg viewBox="0 0 610 220" role="img" aria-label="최근 7일 스캔 및 신규 가입 추세 차트" style={{width:"100%",height:"auto",overflow:"visible"}}>
          {[0,1,2,3].map(i=><g key={i}><line x1="32" x2="600" y1={174-i*43} y2={174-i*43} stroke="#EAECF0" strokeDasharray="3 4"/><text x="22" y={178-i*43} textAnchor="end" fontSize="9" fill="#98A2B3">{Math.round(maxValue*i/3)}</text></g>)}
          {trend.map((d,i)=>{const x=40+i*88;const h=d.scans/maxValue*130;return <g key={d.day}><rect x={x-9} y={174-h} width="18" height={h} rx="4" fill="#3182F6" opacity=".78"><title>{d.day} · 스캔 {d.scans}건</title></rect><text x={x} y="194" textAnchor="middle" fontSize="9" fill="#98A2B3">{i%2===0||i===6?d.label:""}</text><rect x={x-16} y="8" width="32" height="170" fill="transparent"><title>{d.day} · 스캔 {d.scans}건 · 신규 가입 {d.users}명</title></rect></g>})}
          <path d={path} fill="none" stroke="#12B76A" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
          {points.map((p,i)=><circle key={i} cx={p.x} cy={p.y} r="3.5" fill="#FFFFFF" stroke="#12B76A" strokeWidth="2"><title>{trend[i]?.day} · 신규 가입 {trend[i]?.users}명</title></circle>)}
        </svg>
      </div>
      <div style={cardStyle}><h2 style={{fontSize:15,fontWeight:750}}>등록 카테고리 비중</h2><p style={{fontSize:11,color:muted,marginTop:4,marginBottom:18}}>전체 등록 소지품 기준</p>
        {categories.length?categories.slice(0,7).map((c,i)=><div key={c.name} style={{marginBottom:14}}><div style={{display:"flex",justifyContent:"space-between",fontSize:11,marginBottom:6}}><span>{({"bag":"가방","electronics":"전자기기","wallet":"지갑·카드","keys":"열쇠·차키","sports":"스포츠 용품","pet":"반려용품","etc":"기타"} as Record<string,string>)[c.name]??c.name}</span><b>{c.percent}%</b></div><div style={{height:7,borderRadius:9,background:"#F2F4F7",overflow:"hidden"}}><div style={{height:"100%",width:`${c.percent}%`,background:["#3182F6","#12B76A","#F79009","#7A5AF8","#06AED4","#F04452","#98A2B3"][i],borderRadius:9}}/></div></div>):<p style={{fontSize:12,color:muted}}>등록 데이터가 없습니다.</p>}
      </div>
    </section>
    <section style={cardStyle}><div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:14}}><div><h2 style={{fontSize:15,fontWeight:750}}>긴급 처리 대기열</h2><p style={{fontSize:11,color:muted,marginTop:4}}>운영자 확인이 필요한 항목</p></div><span style={{background:"#FFF0F1",color:"#D93645",borderRadius:99,padding:"5px 10px",fontSize:11,fontWeight:750}}>{pending}건 대기</span></div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:10}}>
        <Link href="/admin/support" style={{textDecoration:"none",padding:15,borderRadius:12,background:"#FFF7F7",color:"#191F28"}}><div style={{fontSize:12,color:muted}}>미답변 고객센터 문의</div><div style={{fontSize:23,fontWeight:800,color:"#D93645",marginTop:5}}>{ops.data.support_open??0}건</div><div style={{fontSize:11,color:"#3182F6",marginTop:8}}>문의 확인 <ArrowUpRight size={13} style={{display:"inline"}}/></div></Link>
        <Link href="/admin/reports" style={{textDecoration:"none",padding:15,borderRadius:12,background:"#FFF7F7",color:"#191F28"}}><div style={{fontSize:12,color:muted}}>미처리 신고</div><div style={{fontSize:23,fontWeight:800,color:"#D93645",marginTop:5}}>{ops.data.reports_open??0}건</div><div style={{fontSize:11,color:"#3182F6",marginTop:8}}>신고 확인 <ArrowUpRight size={13} style={{display:"inline"}}/></div></Link>
      </div>
    </section>
    <section><div style={{display:"flex",alignItems:"center",gap:7,marginBottom:12}}><TrendingUp size={17} color="#667085"/><h2 style={{fontSize:15,fontWeight:750}}>최근 활동</h2><span style={{fontSize:11,color:muted}}>4개 영역 요약</span></div>
      <div className="admin-activity-grid" style={{display:"grid",gridTemplateColumns:"repeat(4,minmax(0,1fr))",gap:12}}>
        <ActivityCard title="최근 가입" loading={users.loading} rows={users.data.map(x=>({title:x.full_name||x.email,sub:formatAdminEmail(x.email,revealEmails),date:x.created_at,onClick:()=>openAdminInspector({kind:"user",id:x.id})}))}/>
        <ActivityCard title="최근 등록 물건" loading={items.loading} rows={items.data.map(x=>({title:x.name,sub:({"active":"보호 중","lost":"분실 중"} as Record<string,string>)[x.status]??x.status,date:x.created_at,onClick:()=>openAdminInspector({kind:"item",id:x.id})}))}/>
        <ActivityCard title="최근 스캔" loading={scans.loading} href="/admin/scans" rows={scans.data.map(x=>({title:x.location||"위치 정보 없음",sub:`물품 ${x.item_id.slice(0,8)}`,date:x.created_at}))}/>
        <ActivityCard title="최근 메시지" loading={messages.loading} href="/admin/messages" rows={messages.data.map(x=>({title:x.content,sub:`스캔 ${x.scan_id.slice(0,8)}`,date:x.created_at}))}/>
      </div>
    </section>
  </div></AdminLayout>
}
function ActivityCard({title,loading,rows,href}:{title:string;loading:boolean;rows:Array<{title:string;sub:string;date:string;onClick?:()=>void}>;href?:string}){
 const content=<div style={{...cardStyle,padding:0,overflow:"hidden",height:"100%"}}><div style={{padding:"13px 14px",borderBottom:"1px solid #EAECF0",fontSize:12,fontWeight:750}}>{title}</div>{loading?<p style={{padding:14,fontSize:11,color:muted}}>불러오는 중...</p>:rows.length?rows.slice(0,4).map((r,i)=><div key={i} style={{padding:"11px 14px",borderBottom:i===3?"none":"1px solid #F2F4F7"}}><button type="button" onClick={r.onClick} style={{fontSize:11,fontWeight:650,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",textAlign:"left"}}>{r.title}</button><button type="button" onClick={r.onClick} style={{display:"block",fontSize:10,color:muted,marginTop:4,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",textAlign:"left"}}>{r.sub}</button></div>):<p style={{padding:14,fontSize:11,color:muted}}>활동 없음</p>}</div>
 return href?<Link href={href} style={{display:"block",textDecoration:"none",color:"inherit"}}>{content}</Link>:content
}
