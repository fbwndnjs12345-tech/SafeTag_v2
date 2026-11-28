import { Link, useLocation } from "wouter"
import { LayoutDashboard, Users, Package, ScanLine, MessageSquare, Settings, LogOut, Menu, X, ShieldCheck, Wrench, QrCode, Flag, ScrollText, Bell, ShoppingCart } from "lucide-react"
import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { SafeTagLogo } from "@/components/ui/safetag-logo"
import { useAdminAuth } from "@/hooks/use-admin-auth"
import { useAdminPermissions, type AdminPermission } from "@/hooks/use-admin-permissions"
import { useNotifications } from "@/hooks/use-notifications"
import { useAdminOperationsSummary } from "@/hooks/use-admin-operations"

const navGroups = [
  { label:"운영 홈", items:[
    {href:"/admin",label:"대시보드",icon:LayoutDashboard,permission:"dashboard.view" as AdminPermission},
  ]},
  { label:"회원 · 자산 관리", items:[
    {href:"/admin/users",label:"사용자 관리",icon:Users,permission:"users.view" as AdminPermission},
    {href:"/admin/items",label:"등록 물건",icon:Package,permission:"items.view" as AdminPermission},
    {href:"/admin/qr-stickers",label:"QR 스티커",icon:QrCode,permission:"qr.view" as AdminPermission},
    {href:"/admin/orders",label:"주문 관리",icon:ShoppingCart,permission:"orders.view" as AdminPermission},
  ]},
  { label:"실시간 모니터링", items:[
    {href:"/admin/scans",label:"스캔 기록",icon:ScanLine,permission:"scans.view" as AdminPermission},
    {href:"/admin/messages",label:"습득 메시지",icon:MessageSquare,permission:"messages.view" as AdminPermission},
    {href:"/admin/support",label:"고객센터 문의",icon:Bell,permission:"messages.manage" as AdminPermission,badge:"support"},
    {href:"/admin/reports",label:"신고 접수",icon:Flag,permission:"reports.view" as AdminPermission,badge:"reports"},
  ]},
  { label:"시스템 보안", items:[
    {href:"/admin/maintenance",label:"서비스 점검",icon:Wrench,permission:"maintenance.view" as AdminPermission},
    {href:"/admin/admins",label:"관리자 계정",icon:ShieldCheck,permission:"admins.view" as AdminPermission},
    {href:"/admin/audit-logs",label:"감사 로그",icon:ScrollText,permission:"audit.view" as AdminPermission},
    {href:"/admin/settings",label:"환경 설정",icon:Settings,permission:"settings.view" as AdminPermission},
    {href:"/admin/notifications",label:"알림 · 공지",icon:Bell,permission:"settings.view" as AdminPermission},
  ]},
]
const navClass="flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"

export default function AdminLayout({children}:{children:React.ReactNode}){
  const [location]=useLocation()
  const {user,signOut}=useAdminAuth()
  const {hasPermission}=useAdminPermissions()
  const {data:notifications=[]}=useNotifications()
  const ops=useAdminOperationsSummary()
  const [mobileOpen,setMobileOpen]=useState(false)
  useEffect(()=>{setMobileOpen(false)},[location])
  useEffect(()=>{
    if(!mobileOpen)return
    const previousOverflow=document.body.style.overflow
    document.body.style.overflow="hidden"
    const onKeyDown=(event:KeyboardEvent)=>{if(event.key==="Escape")setMobileOpen(false)}
    window.addEventListener("keydown",onKeyDown)
    return()=>{document.body.style.overflow=previousOverflow;window.removeEventListener("keydown",onKeyDown)}
  },[mobileOpen])
  const unreadCount=notifications.filter(notification=>!notification.read).length
  const logout=async()=>{await signOut();window.location.assign(`${import.meta.env.BASE_URL}admin/login`)}
  const visibleGroups=navGroups.map(group=>({...group,items:group.items.filter(item=>hasPermission(item.permission))})).filter(group=>group.items.length)
  const counts={support:ops.data.support_open??0,reports:ops.data.reports_open??0}
  const renderLink=(item:{href:string;label:string;icon:typeof LayoutDashboard;permission:AdminPermission;badge?:string},mobile=false)=>{
    const Icon=item.icon
    const active=item.href==="/admin"?location==="/admin":location.startsWith(item.href)
    const count=item.badge?counts[item.badge as keyof typeof counts]:0
    return <Link key={item.href} href={item.href} onClick={mobile?()=>setMobileOpen(false):undefined} aria-current={active?"page":undefined} className={`${navClass} ${active?"bg-[#EAF2FF] text-[#3182F6] font-semibold":"text-[#4E5968] hover:bg-[#F2F4F6] hover:text-[#191F28]"}`}>
      <Icon className="h-4 w-4 shrink-0"/><span className="min-w-0 flex-1">{item.label}</span>{count>0&&<span aria-label={count+"건 미처리"} style={{backgroundColor:"#F04452",color:"#FFFFFF",minWidth:20,height:20,borderRadius:9999,padding:"0 6px",fontSize:11,fontWeight:700,display:"inline-flex",alignItems:"center",justifyContent:"center"}}>{count>99?"99+":count}</span>}
    </Link>
  }
  const navigation=(mobile=false)=><nav aria-label="관리자 메뉴" className="flex-1 space-y-1 overflow-y-auto p-3">{visibleGroups.map(group=><div key={group.label} className="pt-4 first:pt-0"><p style={{padding:"0 12px 8px",fontSize:11,fontWeight:700,letterSpacing:".04em",color:"#8B95A1"}}>{group.label}</p>{group.items.map(item=>renderLink(item,mobile))}</div>)}</nav>
  return <div className="min-h-screen text-[#191F28]" style={{backgroundColor:"#F2F4F6"}}>
    <aside className="fixed inset-y-0 left-0 z-40 hidden md:flex md:flex-col" style={{width:240,backgroundColor:"#FFFFFF",borderRight:"1px solid #E5E8EB"}}>
      <div className="flex h-16 shrink-0 items-center gap-2 border-b px-5" style={{borderColor:"#E5E8EB"}}><SafeTagLogo className="h-9 w-9 rounded-2xl bg-white p-1 shadow-sm"/><div><p className="text-lg font-bold">SafeTag</p><span style={{fontSize:10,fontWeight:700,color:"#3182F6",backgroundColor:"#EAF2FF",borderRadius:6,padding:"2px 6px"}}>ADMIN</span></div></div>
      {navigation()}
      <div className="border-t p-3" style={{borderColor:"#E5E8EB"}}><div className="mb-2 truncate px-3 text-xs text-[#8B95A1]" title={user?.email??undefined}>{user?.email}</div><Button variant="ghost" className="min-h-11 w-full justify-start gap-3" onClick={logout}><LogOut className="h-4 w-4"/>로그아웃</Button></div>
    </aside>
    {mobileOpen&&<div className="fixed inset-0 z-40 bg-black/30 md:hidden" aria-hidden="true" onClick={()=>setMobileOpen(false)}/>}
    <aside id="admin-mobile-navigation" aria-label="모바일 관리자 메뉴" aria-modal={mobileOpen?true:undefined} role={mobileOpen?"dialog":undefined} className={`fixed inset-y-0 left-0 z-50 flex w-[min(18rem,calc(100vw-1rem))] flex-col border-r bg-white shadow-xl transition-transform motion-reduce:transition-none md:hidden ${mobileOpen?"translate-x-0":"-translate-x-full"}`} style={{borderColor:"#E5E8EB"}}>
      <div className="flex h-14 shrink-0 items-center justify-between border-b px-5" style={{borderColor:"#E5E8EB"}}><div className="flex items-center gap-2"><SafeTagLogo className="h-9 w-9 rounded-2xl p-1 shadow-sm"/><div><p className="text-base font-bold">SafeTag</p><span style={{fontSize:10,fontWeight:700,color:"#3182F6"}}>ADMIN</span></div></div><Button variant="ghost" size="icon" aria-label="메뉴 닫기" onClick={()=>setMobileOpen(false)}><X className="h-5 w-5"/></Button></div>
      {navigation(true)}
      <div className="border-t p-3" style={{borderColor:"#E5E8EB"}}><Button variant="ghost" className="w-full justify-start gap-3" onClick={logout}><LogOut className="h-4 w-4"/>로그아웃</Button></div>
    </aside>
    <div className="min-w-0 md:pl-[240px]">
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b bg-white/95 px-4 backdrop-blur-xl md:px-6" style={{borderColor:"#E5E8EB"}}>
        <div className="flex items-center gap-3"><Button variant="ghost" size="icon" className="md:hidden" aria-label="메뉴 열기" aria-controls="admin-mobile-navigation" aria-expanded={mobileOpen} onClick={()=>setMobileOpen(true)}><Menu className="h-5 w-5"/></Button><span className="text-sm font-semibold md:hidden">SafeTag Admin</span></div>
        <div className="ml-auto flex items-center gap-2"><Link href="/admin/notifications" aria-label={unreadCount?"관리자 알림 "+unreadCount+"개":"관리자 알림"} className="relative flex h-10 w-10 items-center justify-center rounded-xl text-[#4E5968] hover:bg-[#F2F4F6]"><Bell className="h-5 w-5"/>{unreadCount>0&&<span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full border-2 border-white bg-[#F04452] px-1 text-[9px] font-bold text-white">{unreadCount>9?"9+":unreadCount}</span>}</Link><div className="hidden max-w-[60%] min-w-0 truncate text-sm text-[#8B95A1] md:block" title={user?.email??undefined}>{user?.email}</div></div>
      </header>
      <main className="mx-auto w-full max-w-7xl min-w-0 p-4 sm:p-5 md:p-7 lg:p-8">{children}</main>
    </div>
  </div>
}
