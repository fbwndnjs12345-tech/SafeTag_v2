import { Link, useLocation } from "wouter"
import { LayoutDashboard, Users, Package, QrCode, ScanLine, MessageSquare, Settings, LogOut, Menu, X, ShieldCheck, Wrench, Flag, ScrollText, Bell, ChevronLeft, ChevronRight, Search, Command, Building2 } from "lucide-react"
import { useEffect, useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { SafeTagLogo } from "@/components/ui/safetag-logo"
import { useAdminAuth } from "@/hooks/use-admin-auth"
import { useAdminPermissions, type AdminPermission } from "@/hooks/use-admin-permissions"
import { useAdminOperationsSummary } from "@/hooks/use-admin-operations"
import { supabase } from "@/lib/supabase"
import AdminEntityInspector from "@/components/admin/admin-entity-inspector"
import type { AdminInspectorTarget } from "@/components/admin/admin-inspector-events"
import type { AdminUndoAction } from "@/components/admin/admin-undo-events"

const navGroups = [
  { label:"운영", items:[{href:"/admin",label:"대시보드",icon:LayoutDashboard,permission:"dashboard.view" as AdminPermission}] },
  { label:"조직 운영", items:[{href:"/admin/organizations",label:"워크스페이스 관리",icon:Building2,permission:"organizations.view" as AdminPermission}] },
  { label:"회원 · 자산", items:[
    {href:"/admin/users",label:"사용자 관리",icon:Users,permission:"users.view" as AdminPermission},
    {href:"/admin/items",label:"등록 물건",icon:Package,permission:"items.view" as AdminPermission},
    {href:"/admin/qr-stickers",label:"QR 스티커 관리",icon:QrCode,permission:"qr.view" as AdminPermission},
  ]},
  { label:"활동 · 지원", items:[
    {href:"/admin/scans",label:"스캔 기록",icon:ScanLine,permission:"scans.view" as AdminPermission},
    {href:"/admin/messages",label:"습득 메시지",icon:MessageSquare,permission:"messages.view" as AdminPermission},
    {href:"/admin/support",label:"고객센터 문의",icon:Bell,permission:"messages.manage" as AdminPermission,badge:"support"},
    {href:"/admin/reports",label:"신고 접수",icon:Flag,permission:"reports.view" as AdminPermission,badge:"reports"},
  ]},
  { label:"시스템", items:[
    {href:"/admin/maintenance",label:"서비스 점검",icon:Wrench,permission:"maintenance.view" as AdminPermission},
    {href:"/admin/admins",label:"관리자 계정",icon:ShieldCheck,permission:"admins.view" as AdminPermission},
    {href:"/admin/audit-logs",label:"감사 로그",icon:ScrollText,permission:"audit.view" as AdminPermission},
    {href:"/admin/settings",label:"환경 설정",icon:Settings,permission:"settings.view" as AdminPermission},
    {href:"/admin/notifications",label:"알림 · 공지",icon:Bell,permission:"settings.view" as AdminPermission},
  ]},
]
const navStyle:React.CSSProperties={display:"flex",alignItems:"center",gap:12,minHeight:42,padding:"9px 12px",borderRadius:12,fontSize:13,fontWeight:600,textDecoration:"none",whiteSpace:"nowrap",overflow:"hidden"}
type SearchHit={label:string;detail:string;href:string}
export default function AdminLayout({children}:{children:React.ReactNode}){
  const [location,setLocation]=useLocation()
  const {user,signOut}=useAdminAuth()
  const {hasPermission}=useAdminPermissions()
  const ops=useAdminOperationsSummary()
  const [collapsed,setCollapsed]=useState(false)
  const [mobileOpen,setMobileOpen]=useState(false)
  const [searchOpen,setSearchOpen]=useState(false)
  const [searchTerm,setSearchTerm]=useState("")
  const [hits,setHits]=useState<SearchHit[]>([])
  const [searching,setSearching]=useState(false)
  const [bellOpen,setBellOpen]=useState(false)
  const [revealEmails,setRevealEmails]=useState(false)
  const [maintenance,setMaintenance]=useState(false)
  const [inspector,setInspector]=useState<AdminInspectorTarget|null>(null)
  const [undoAction,setUndoAction]=useState<AdminUndoAction|null>(null)
  const [undoRemaining,setUndoRemaining]=useState(5)
  const width=collapsed?64:240
  const supportCount=ops.data.support_open??0
  const reportCount=ops.data.reports_open??0
  const visibleGroups=useMemo(()=>navGroups.map(group=>({...group,items:group.items.filter(item=>hasPermission(item.permission))})).filter(group=>group.items.length),[hasPermission])
  const currentPage=navGroups.flatMap(g=>g.items).find(i=>i.href==="/admin"?location==="/admin":location.startsWith(i.href))?.label??"상세"
  useEffect(()=>{document.title=`SafeTag Admin - ${currentPage}`},[currentPage])
  useEffect(()=>{const handler=(event:Event)=>{const target=(event as CustomEvent<AdminInspectorTarget>).detail;if(target?.id&&target.kind)setInspector(target)};window.addEventListener("safetag:admin-inspector",handler);return()=>window.removeEventListener("safetag:admin-inspector",handler)},[])
  useEffect(()=>{const handler=(event:Event)=>{setUndoAction((event as CustomEvent<AdminUndoAction>).detail);setUndoRemaining(5)};window.addEventListener("safetag:admin-undo",handler);return()=>window.removeEventListener("safetag:admin-undo",handler)},[])
  useEffect(()=>{if(!undoAction)return;const timer=window.setInterval(()=>setUndoRemaining(v=>{if(v<=0.1){window.clearInterval(timer);setUndoAction(null);return 0}return Math.max(0,v-0.1)}),100);return()=>window.clearInterval(timer)},[undoAction])
  useEffect(()=>{setMobileOpen(false);setBellOpen(false)},[location])
  useEffect(()=>{const timer=window.setInterval(()=>void ops.reload(),30000);return()=>window.clearInterval(timer)},[ops.reload])
  useEffect(()=>{let active=true;const refresh=()=>{void supabase.rpc("get_maintenance_state").then(({data})=>{if(active)setMaintenance(data?.enabled===true)})};refresh();const timer=window.setInterval(refresh,15000);return()=>{active=false;window.clearInterval(timer)}},[location])
  useEffect(()=>{
    const handler=(event:KeyboardEvent)=>{if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==="k"){event.preventDefault();setSearchOpen(true)}if(event.key==="Escape"){setSearchOpen(false);setBellOpen(false);setMobileOpen(false)}}
    window.addEventListener("keydown",handler);return()=>window.removeEventListener("keydown",handler)
  },[])
  useEffect(()=>{
    if(!searchOpen||!searchTerm.trim()){setHits([]);return}
    let cancelled=false
    const timer=window.setTimeout(async()=>{
      setSearching(true)
      const term=searchTerm.trim()
      const [users,items]=await Promise.all([
        supabase.from("users").select("id,full_name,email").or(`email.ilike.%${term.replace(/[,()]/g," ")}%,full_name.ilike.%${term.replace(/[,()]/g," ")}%`).limit(4),
        supabase.from("items").select("id,name").ilike("name",`%${term.replace(/[%_,]/g," ")}%`).limit(4),
      ])
      if(!cancelled){setHits([...((users.data??[]).map((x:any)=>({label:x.full_name||x.email,detail:x.email,href:`/admin/users/${x.id}`}))),...((items.data??[]).map((x:any)=>({label:x.name,detail:"등록 물건",href:`/admin/items/${x.id}`})))]);setSearching(false)}
    },250)
    return()=>{cancelled=true;window.clearTimeout(timer)}
  },[searchTerm,searchOpen])
  const logout=async()=>{await signOut();window.location.assign(`${import.meta.env.BASE_URL}admin/login`)}
  const renderLink=(item:any,mobile=false)=>{
    const Icon=item.icon;const active=item.href==="/admin"?location==="/admin":location.startsWith(item.href)
    const count=item.badge==="support"?supportCount:item.badge==="reports"?reportCount:0
    return <Link key={item.href} href={item.href} onClick={mobile?()=>setMobileOpen(false):undefined} aria-current={active?"page":undefined} title={collapsed&&!mobile?item.label:undefined} style={{...navStyle,justifyContent:collapsed&&!mobile?"center":"flex-start",backgroundColor:active?"#EAF2FF":"transparent",color:active?"#2167D5":"#4E5968"}}>
      <Icon size={18} style={{flexShrink:0}}/>{(!collapsed||mobile)&&<span style={{flex:1,minWidth:0,overflow:"hidden",textOverflow:"ellipsis"}}>{item.label}</span>}
      {count>0&&(!collapsed||mobile)&&<span aria-label={count+"건 미처리"} style={{backgroundColor:"#F04452",color:"#FFFFFF",borderRadius:"9999px",padding:"1px 7px",fontSize:"11px",fontWeight:700}}>{count>99?"99+":count}</span>}
      {count>0&&collapsed&&!mobile&&<span style={{position:"absolute",marginLeft:28,marginTop:-24,width:7,height:7,borderRadius:99,backgroundColor:"#F04452"}}/>}
    </Link>
  }
  const navigation=(mobile=false)=><nav aria-label="관리자 메뉴" style={{flex:1,overflowY:"auto",padding:12}}>{visibleGroups.map((group,index)=><div key={group.label} style={{marginTop:index===0?0:20}}>{(!collapsed||mobile)&&<p style={{padding:"0 12px 8px",fontSize:10,fontWeight:800,letterSpacing:".06em",color:"#9AA3AF"}}>{group.label}</p>}{group.items.map(item=>renderLink(item,mobile))}</div>)}</nav>
  const sidebar=(mobile=false)=><>
    <div style={{height:64,flexShrink:0,display:"flex",alignItems:"center",justifyContent:collapsed&&!mobile?"center":"space-between",padding:mobile?"0 16px":collapsed?"0 12px":"0 16px",borderBottom:"1px solid #E5E8EB"}}>
      <div style={{display:"flex",alignItems:"center",gap:9}}><SafeTagLogo className="h-9 w-9 rounded-xl bg-white p-1"/>{(!collapsed||mobile)&&<div><div style={{fontSize:16,fontWeight:800,color:"#191F28"}}>SafeTag</div><span style={{fontSize:9,fontWeight:800,color:"#3182F6",letterSpacing:".08em"}}>ADMIN CONSOLE</span></div>}</div>
      {mobile?<Button variant="ghost" size="icon" onClick={()=>setMobileOpen(false)} aria-label="메뉴 닫기"><X size={18}/></Button>:<Button variant="ghost" size="icon" onClick={()=>setCollapsed(v=>!v)} aria-label={collapsed?"사이드바 펼치기":"사이드바 접기"}>{collapsed?<ChevronRight size={17}/>:<ChevronLeft size={17}/>}</Button>}
    </div>
    {navigation(mobile)}
    <div style={{borderTop:"1px solid #E5E8EB",padding:12}}>
      {(!collapsed||mobile)&&<div title={user?.email??""} style={{fontSize:11,color:"#8B95A1",padding:"5px 10px",textOverflow:"ellipsis",overflow:"hidden",whiteSpace:"nowrap"}}>{user?.email??"관리자 계정"}</div>}
      <button onClick={logout} style={{...navStyle,width:"100%",border:0,background:"transparent",color:"#596575",cursor:"pointer",justifyContent:collapsed&&!mobile?"center":"flex-start"}}><LogOut size={17}/>{(!collapsed||mobile)&&"로그아웃"}</button>
    </div>
  </>
  return <div style={{minHeight:"100vh",backgroundColor:"#F5F7FA",color:"#191F28"}}>
    <aside className="hidden md:flex" style={{position:"fixed",inset:"0 auto 0 0",zIndex:40,width,background:"#FFFFFF",borderRight:"1px solid #E5E8EB",flexDirection:"column",transition:"width 160ms ease"}}>{sidebar()}</aside>
    {mobileOpen&&<div className="md:hidden" onClick={()=>setMobileOpen(false)} style={{position:"fixed",inset:0,zIndex:49,background:"rgba(15,23,42,.35)"}}/>}
    <aside className="md:hidden" style={{position:"fixed",inset:"0 auto 0 0",zIndex:50,width:"min(290px, calc(100vw - 36px))",background:"#FFFFFF",display:"flex",flexDirection:"column",transform:mobileOpen?"translateX(0)":"translateX(-105%)",transition:"transform 180ms ease",boxShadow:"0 12px 40px rgba(0,0,0,.14)"}}>{sidebar(true)}</aside>
    <div className="admin-shell-content" style={{minWidth:0,transition:"padding-left 160ms ease",["--admin-sidebar-width" as any]:width+"px"}}><style>{`@media(min-width:768px){.admin-shell-content{padding-left:var(--admin-sidebar-width)}}`}</style>
      <header style={{position:"sticky",top:0,zIndex:30,height:60,display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,padding:"0 20px",background:"rgba(255,255,255,.96)",borderBottom:"1px solid #E5E8EB",backdropFilter:"blur(14px)"}}>
        <div style={{display:"flex",alignItems:"center",gap:12,minWidth:0}}>
          <Button className="md:hidden" variant="ghost" size="icon" aria-label="관리자 메뉴 열기" onClick={()=>setMobileOpen(true)}><Menu size={19}/></Button>
          <div className="hidden md:block" style={{fontSize:13,fontWeight:650,whiteSpace:"nowrap"}}><span style={{color:"#9AA3AF"}}>Admin</span><span style={{margin:"0 9px",color:"#C2C8D0"}}>/</span><span style={{color:"#6B7684"}}>{navGroups.find(g=>g.items.some(i=>location===i.href||location.startsWith(i.href+"/")))?.label??"관리"}</span><span style={{margin:"0 9px",color:"#C2C8D0"}}>/</span><span>{navGroups.flatMap(g=>g.items).find(i=>i.href==="/admin"?location==="/admin":location.startsWith(i.href))?.label??"상세"}</span></div>
          <span className="md:hidden" style={{fontSize:13,fontWeight:750}}>SafeTag Admin</span>
          <span style={{display:"inline-flex",alignItems:"center",gap:7,padding:"6px 9px",borderRadius:99,background:maintenance?"#FFF0F1":"#EAF8F0",color:maintenance?"#D93645":"#16834A",fontSize:11,fontWeight:750,whiteSpace:"nowrap"}}><i style={{width:7,height:7,borderRadius:99,background:maintenance?"#F04452":"#22A06B"}}/>{maintenance?"서비스 점검 중":"정상 운영 중"}</span>
        </div>
        <div style={{display:"flex",alignItems:"center",gap:8}}>
          <Button type="button" variant="outline" size="sm" aria-pressed={revealEmails} onClick={()=>{setRevealEmails(v=>{const next=!v;window.dispatchEvent(new CustomEvent("safetag:admin-email-visibility",{detail:next}));return next})}} style={{whiteSpace:"nowrap"}}>{revealEmails?"이메일 마스킹":"이메일 전체 보기"}</Button>
          <Button variant="outline" size="sm" onClick={()=>setSearchOpen(true)} style={{display:"inline-flex",alignItems:"center",gap:8,color:"#596575",borderColor:"#E5E8EB"}}><Search size={15}/><span className="hidden sm:inline">빠른 검색</span><kbd style={{fontSize:10,padding:"2px 5px",border:"1px solid #E5E8EB",borderRadius:5,background:"#F7F8FA"}}>Ctrl K</kbd></Button>
          <div style={{position:"relative"}}>
            <Button variant="ghost" size="icon" aria-label="긴급 알림" onClick={()=>setBellOpen(v=>!v)}><Bell size={18}/>{supportCount+reportCount>0&&<span style={{position:"absolute",top:5,right:5,width:7,height:7,borderRadius:99,background:"#F04452"}}/>}</Button>
            {bellOpen&&<div style={{position:"absolute",right:0,top:46,width:270,padding:8,background:"#FFFFFF",border:"1px solid #E5E8EB",borderRadius:14,boxShadow:"0 12px 32px rgba(15,23,42,.14)"}}>
              <div style={{padding:"8px 10px",fontSize:12,fontWeight:800}}>긴급 처리 대기</div>
              <Link href="/admin/support" style={{display:"flex",justifyContent:"space-between",padding:10,borderRadius:9,color:"#344054",fontSize:13,textDecoration:"none"}}>미답변 고객센터 문의 <b style={{color:supportCount?"#F04452":"#667085"}}>{supportCount}건</b></Link>
              <Link href="/admin/reports" style={{display:"flex",justifyContent:"space-between",padding:10,borderRadius:9,color:"#344054",fontSize:13,textDecoration:"none"}}>미처리 신고 <b style={{color:reportCount?"#F04452":"#667085"}}>{reportCount}건</b></Link>
            </div>}
          </div>
        </div>
      </header>
      <main style={{maxWidth:1500,minWidth:0,margin:"0 auto",padding:"26px clamp(16px, 3vw, 36px)"}}>{children}</main>
    </div>
    <AdminEntityInspector target={inspector} onClose={()=>setInspector(null)}/>
    {undoAction&&<div role="status" style={{position:"fixed",right:22,bottom:22,zIndex:90,width:"min(360px,calc(100vw - 32px))",padding:"14px 15px",borderRadius:14,background:"#172B4D",color:"#FFFFFF",boxShadow:"0 12px 36px rgba(15,23,42,.28)"}}><div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:10}}><span style={{fontSize:12,fontWeight:650}}>{undoAction.message} · {Math.ceil(undoRemaining)}초</span><button type="button" onClick={async()=>{await undoAction.undo();setUndoAction(null)}} style={{border:0,borderRadius:8,padding:"7px 10px",background:"#FFFFFF",color:"#172B4D",fontSize:11,fontWeight:800}}>실행 취소</button></div><div style={{height:3,background:"rgba(255,255,255,.22)",borderRadius:9,marginTop:11,overflow:"hidden"}}><div style={{height:"100%",width:`${undoRemaining/5*100}%`,background:"#7DD3FC",transition:"width 100ms linear"}}/></div></div>}
    {searchOpen&&<div role="dialog" aria-modal="true" aria-label="관리자 빠른 검색" onMouseDown={e=>{if(e.target===e.currentTarget)setSearchOpen(false)}} style={{position:"fixed",inset:0,zIndex:100,background:"rgba(15,23,42,.42)",display:"flex",justifyContent:"center",alignItems:"flex-start",padding:"min(18vh,120px) 16px 20px"}}>
      <div style={{width:"min(600px,100%)",background:"#FFFFFF",borderRadius:18,boxShadow:"0 24px 80px rgba(0,0,0,.22)",overflow:"hidden"}}>
        <div style={{display:"flex",alignItems:"center",gap:10,padding:"16px 18px",borderBottom:"1px solid #EAECF0"}}><Search size={19} color="#667085"/><input autoFocus value={searchTerm} onChange={e=>setSearchTerm(e.target.value)} placeholder="페이지, 회원 이메일, 물건 이름 검색..." style={{flex:1,minWidth:0,border:0,outline:0,fontSize:15}}/><button onClick={()=>setSearchOpen(false)} style={{border:0,background:"#F2F4F7",borderRadius:7,padding:"5px 8px",fontSize:11,color:"#667085"}}>ESC</button></div>
        <div style={{padding:10}}>
          {!searchTerm&&<div style={{padding:12,fontSize:12,color:"#98A2B3"}}>바로 이동 <div style={{display:"flex",flexWrap:"wrap",gap:7,marginTop:10}}>{navGroups.flatMap(g=>g.items).map(item=><button key={item.href} onClick={()=>{setSearchOpen(false);setLocation(item.href)}} style={{border:"1px solid #EAECF0",background:"#FFFFFF",borderRadius:8,padding:"7px 10px",fontSize:12}}>{item.label}</button>)}</div></div>}
          {searching&&<p style={{padding:12,fontSize:13,color:"#667085"}}>검색 중...</p>}
          {hits.map(hit=><button key={hit.href} onClick={()=>{setSearchOpen(false);setSearchTerm("");setLocation(hit.href)}} style={{width:"100%",display:"flex",justifyContent:"space-between",textAlign:"left",padding:12,border:0,borderRadius:9,background:"#FFFFFF",cursor:"pointer"}}><span style={{fontSize:13,fontWeight:650}}>{hit.label}</span><span style={{fontSize:11,color:"#98A2B3"}}>{hit.detail}</span></button>)}
          {searchTerm&&!searching&&!hits.length&&<p style={{padding:12,fontSize:13,color:"#98A2B3"}}>검색 결과가 없습니다.</p>}
        </div>
      </div>
    </div>}
  </div>
}
