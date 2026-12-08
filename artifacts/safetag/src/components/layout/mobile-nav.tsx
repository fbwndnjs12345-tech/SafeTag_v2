import { Link, useLocation } from "wouter"
import { House, Map, Plus, MessageCircle, UserRound } from "lucide-react"
import { useTheme } from "next-themes"
import { useOwnerMessageConversations } from "@/hooks/use-items"
import { useLanguage } from "@/lib/language"

export function MobileNav() {
  const [pathname] = useLocation()
  const [, setLocation] = useLocation()
  const { data: conversations = [] } = useOwnerMessageConversations()
  const { resolvedTheme } = useTheme()
  const { language } = useLanguage()
  const isDark = resolvedTheme === "dark"
  const unreadCount = conversations.reduce((total, conversation) => total + conversation.unreadCount, 0)
  const tabs = [
    { href: "/home", label: language === "en" ? "Home" : "홈", Icon: House },
    { href: "/map", label: language === "en" ? "Map" : "위치", Icon: Map },
    { href: "/messages", label: language === "en" ? "Messages" : "메시지", Icon: MessageCircle },
    { href: "/settings", label: language === "en" ? "My" : "마이", Icon: UserRound },
  ]
  const activeFor = (href: string) => href === "/home"
    ? pathname === "/dashboard" || pathname === "/home" || pathname.startsWith("/items") || pathname === "/register"
    : pathname === href || pathname.startsWith(href + "/")
  const rootTabs = new Set(["/dashboard", "/home", "/map", "/messages", "/settings"])
  if (!rootTabs.has(pathname)) return null
  return <>
    <nav aria-label={language === "en" ? "Main navigation" : "주요 메뉴"} style={{ position: "fixed", bottom: 0, left: 0, right: 0, zIndex: 50, backgroundColor: isDark ? "#17171C" : "#FFFFFF", borderTop: isDark ? "1px solid #2C2C35" : "1px solid #E5E8EB", paddingBottom: "calc(12px + env(safe-area-inset-bottom))", boxSizing: "border-box" }}>
      <div style={{ maxWidth: 480, width: "100%", margin: "0 auto", height: 64, display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr 1fr", alignItems: "center", padding: "0 8px", boxSizing: "border-box" }}>
        {tabs.slice(0,2).map(({href,label,Icon}) => { const active=activeFor(href); return <Link key={href} href={href} aria-current={active?"page":undefined} style={{height:"100%",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:4,color:active?(isDark?"#F4F4F6":"#191F28"):(isDark?"#858590":"#8B95A1"),textDecoration:"none"}}><Icon size={21} strokeWidth={active?2.3:1.8}/><span style={{fontSize:10,lineHeight:1,fontWeight:active?700:500}}>{label}</span></Link> })}
        <button type="button" onClick={() => setLocation("/items/claim")} aria-label={language === "en" ? "Add item" : "소지품 등록"} style={{height:"100%",border:0,background:"transparent",display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer"}}>
          <span style={{width:44,height:44,borderRadius:9999,background:"#3182F6",color:"#FFFFFF",display:"flex",alignItems:"center",justifyContent:"center"}}><Plus size={24} strokeWidth={2.5}/></span>
        </button>
        {tabs.slice(2).map(({href,label,Icon}) => { const active=activeFor(href); return <Link key={href} href={href} aria-current={active?"page":undefined} style={{height:"100%",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:4,minWidth:0,color:active?(isDark?"#F4F4F6":"#191F28"):(isDark?"#858590":"#8B95A1"),textDecoration:"none"}}><span style={{width:22,height:22,display:"block",position:"relative"}}><Icon size={21} strokeWidth={active?2.3:1.8}/>{href==="/messages"&&unreadCount>0&&<span style={{position:"absolute",top:-5,right:-9,minWidth:15,height:15,padding:"0 4px",borderRadius:9999,backgroundColor:"#F04438",color:"#FFFFFF",display:"flex",alignItems:"center",justifyContent:"center",fontSize:9,fontWeight:700,boxSizing:"border-box"}}>{unreadCount>99?"99+":unreadCount}</span>}</span><span style={{fontSize:10,lineHeight:1,fontWeight:active?700:500}}>{label}</span></Link> })}
      </div>
    </nav>
  </>
}
