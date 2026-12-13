import { useState } from "react"
import { Link, useLocation } from "wouter"
import { House, Package, Plus, MessageCircle, UserRound, QrCode, PenLine, X } from "lucide-react"
import { useTheme } from "next-themes"
import { useOwnerMessageConversations } from "@/hooks/use-items"
import { useLanguage } from "@/lib/language"

export function MobileNav() {
  const [pathname] = useLocation()
  const [, setLocation] = useLocation()
  const [addSheetOpen, setAddSheetOpen] = useState(false)
  const { data: conversations = [] } = useOwnerMessageConversations()
  const { resolvedTheme } = useTheme()
  const { language } = useLanguage()
  const isDark = resolvedTheme === "dark"
  const unreadCount = conversations.reduce((total, conversation) => total + conversation.unreadCount, 0)
  const tabs = [
    { href: "/home", label: language === "en" ? "Home" : "홈", Icon: House },
    { href: "/items", label: language === "en" ? "My items" : "내 물건", Icon: Package },
    { href: "/messages", label: language === "en" ? "Messages" : "메시지", Icon: MessageCircle },
    { href: "/settings", label: language === "en" ? "My" : "마이", Icon: UserRound },
  ]
  const activeFor = (href: string) => href === "/home"
    ? pathname === "/dashboard" || pathname === "/home"
    : pathname === href || pathname.startsWith(href + "/")
  const rootTabPaths = new Set(["/home", "/dashboard", "/items", "/messages", "/settings"])
  if (!rootTabPaths.has(pathname) || pathname === "/activity" || (pathname === "/items" && (new URLSearchParams(window.location.search).has("item") || new URLSearchParams(window.location.search).has("edit") || new URLSearchParams(window.location.search).has("view")))) return null
  return <>
    <nav aria-label={language === "en" ? "Main navigation" : "주요 메뉴"} style={{ position: "fixed", bottom: 0, left: 0, right: 0, zIndex: 50, backgroundColor: isDark ? "#17171C" : "#FFFFFF", borderTop: isDark ? "1px solid #2C2C35" : "1px solid #E5E8EB", paddingBottom: "calc(8px + env(safe-area-inset-bottom))", boxSizing: "border-box" }}>
      <div style={{ maxWidth: 480, width: "100%", margin: "0 auto", height: 64, display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr 1fr", alignItems: "center", padding: "0 8px", boxSizing: "border-box" }}>
        {tabs.slice(0,2).map(({href,label,Icon}) => { const active=activeFor(href); return <Link key={href} href={href} aria-current={active?"page":undefined} style={{height:"100%",minHeight:44,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:4,color:active?(isDark?"#F4F4F6":"#191F28"):(isDark?"#858590":"#8B95A1"),textDecoration:"none"}}><Icon size={21} strokeWidth={active?2.3:1.8}/><span style={{fontSize:12,lineHeight:1.2,fontWeight:active?700:500}}>{label}</span></Link> })}
        <button type="button" onClick={() => setAddSheetOpen(true)} aria-label={language === "en" ? "Add item" : "소지품 등록"} style={{height:"100%",minHeight:44,border:0,background:"transparent",display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer"}}>
          <span style={{width:44,height:44,borderRadius:9999,background:"#3182F6",color:"#FFFFFF",display:"flex",alignItems:"center",justifyContent:"center"}}><Plus size={24} strokeWidth={2.5}/></span>
        </button>
        {tabs.slice(2).map(({href,label,Icon}) => { const active=activeFor(href); return <Link key={href} href={href} aria-current={active?"page":undefined} style={{height:"100%",minHeight:44,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:4,minWidth:0,color:active?(isDark?"#F4F4F6":"#191F28"):(isDark?"#858590":"#8B95A1"),textDecoration:"none"}}><span style={{width:22,height:22,display:"block",position:"relative"}}><Icon size={21} strokeWidth={active?2.3:1.8}/>{href==="/messages"&&unreadCount>0&&<span style={{position:"absolute",top:-5,right:-9,minWidth:15,height:15,padding:"0 4px",borderRadius:9999,backgroundColor:"#F04438",color:"#FFFFFF",display:"flex",alignItems:"center",justifyContent:"center",fontSize:9,fontWeight:700,boxSizing:"border-box"}}>{unreadCount>99?"99+":unreadCount}</span>}</span><span style={{fontSize:12,lineHeight:1.2,fontWeight:active?700:500}}>{label}</span></Link> })}
      </div>
    </nav>
    {addSheetOpen && <div role="presentation" onClick={() => setAddSheetOpen(false)} style={{position:"fixed",inset:0,zIndex:100,background:"rgba(16,24,40,.48)",display:"flex",alignItems:"flex-end",justifyContent:"center"}}>
      <section role="dialog" aria-modal="true" aria-labelledby="safetag-add-title" onClick={event=>event.stopPropagation()} className="animate-in slide-in-from-bottom-4 duration-300 motion-reduce:animate-none motion-reduce:duration-0" style={{width:"100%",maxWidth:480,padding:"12px 20px calc(20px + env(safe-area-inset-bottom))",borderRadius:"24px 24px 0 0",background:isDark?"#1C1C22":"#FFFFFF",color:isDark?"#F4F4F6":"#191F28",boxSizing:"border-box"}}>
        <div style={{width:36,height:4,borderRadius:99,background:isDark?"#4A4A55":"#D8DDE3",margin:"0 auto 18px"}}/>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:14}}><h2 id="safetag-add-title" style={{margin:0,fontSize:18,fontWeight:800}}>소지품 등록 방법</h2><button type="button" onClick={()=>setAddSheetOpen(false)} aria-label="닫기" style={{border:0,background:"transparent",color:"inherit",padding:12,minWidth:44,minHeight:44,cursor:"pointer"}}><X size={20}/></button></div>
        <button type="button" onClick={()=>{setAddSheetOpen(false);setLocation("/items/claim")}} style={{width:"100%",display:"flex",alignItems:"center",gap:14,padding:16,minHeight:76,border:"1px solid #E5E8EB",borderRadius:16,background:isDark?"#25252D":"#FFFFFF",color:"inherit",textAlign:"left",cursor:"pointer",marginBottom:10}}><span style={{width:44,height:44,borderRadius:13,background:"#EAF2FF",color:"#3182F6",display:"flex",alignItems:"center",justifyContent:"center"}}><QrCode size={22}/></span><span><strong style={{display:"block",fontSize:15}}>실물 SafeTag QR 스캔 등록</strong><span style={{display:"block",marginTop:4,fontSize:12,color:"#8B95A1"}}>구매한 스티커·키링의 QR을 찍어 연결해요</span></span></button>
        <button type="button" onClick={()=>{setAddSheetOpen(false);setLocation("/register?mode=create")}} style={{width:"100%",display:"flex",alignItems:"center",gap:14,padding:16,minHeight:76,border:"1px solid #E5E8EB",borderRadius:16,background:isDark?"#25252D":"#FFFFFF",color:"inherit",textAlign:"left",cursor:"pointer"}}><span style={{width:44,height:44,borderRadius:13,background:"#EAF2FF",color:"#3182F6",display:"flex",alignItems:"center",justifyContent:"center"}}><PenLine size={22}/></span><span><strong style={{display:"block",fontSize:15}}>직접 등록하고 QR 발급받기</strong><span style={{display:"block",marginTop:4,fontSize:12,color:"#8B95A1"}}>소지품을 등록하고 인쇄용 QR을 바로 만들어요</span></span></button>
      </section>
    </div>}
  </>
}
