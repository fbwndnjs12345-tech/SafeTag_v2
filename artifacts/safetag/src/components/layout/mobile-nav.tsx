import { useState } from "react"
import "@/styleseed-toss-tokens.css"
import { Link, useLocation } from "wouter"
import { House, Package, Plus, MessageCircle, UserRound, QrCode, PenLine, X } from "lucide-react"
import { useTheme } from "next-themes"
import { useOwnerMessageConversations } from "@/hooks/use-items"
import { useLanguage } from "@/lib/language"

export function MobileNav() {
  const [rawPathname] = useLocation()
  const pathname = (() => { const path = (rawPathname.split(/[?#]/, 1)[0] || "/").replace(/\/+$/, ""); return path || "/" })()
  const searchParams = new URLSearchParams(window.location.search)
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
  const isItemDetail = pathname === "/items" && ["item", "edit", "view"].some(key => searchParams.has(key))
  const isMessageDetail = pathname === "/messages" && ["conversation", "conversationId", "conversation_id", "scan", "scanId"].some(key => searchParams.has(key))
  if (!rootTabPaths.has(pathname) || isItemDetail || isMessageDetail) return null
  return <>
    <nav aria-label={language === "en" ? "Main navigation" : "주요 메뉴"} className="st-bottom-nav" style={{ position: "fixed", insetInline: 0, bottom: 0, zIndex: 50, height: "calc(60px + env(safe-area-inset-bottom))", paddingBottom: "env(safe-area-inset-bottom)", boxSizing: "border-box", display: "grid", gridTemplateColumns: "repeat(5,minmax(0,1fr))", alignItems: "center", background: isDark ? "rgba(30,30,38,.96)" : "rgba(255,255,255,.95)", backdropFilter: "blur(16px)", borderTop: "1px solid " + (isDark ? "var(--st-border)" : "#E5E8EB") }}>
      {[
        ...tabs.slice(0, 2),
        { href: "/register", label: language === "en" ? "Add" : "등록", Icon: Plus },
        ...tabs.slice(2),
      ].map(({ href, label, Icon }) => {
        const active = href === "/register" ? false : activeFor(href)
        const isAdd = href === "/register"
        return isAdd ? (
          <button key={href} type="button" onClick={() => setAddSheetOpen(true)} aria-label={label} className="st-bottom-nav__item" style={{ minWidth: 0, minHeight: 44, height: 52, border: 0, background: "transparent", color: "var(--st-brand)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 2, cursor: "pointer", font: "inherit" }}>
            <Icon size={22} strokeWidth={2.2} />
            <span style={{ fontSize: 11, lineHeight: "14px", fontWeight: 700 }}>{label}</span>
          </button>
        ) : (
          <Link key={href} href={href} aria-current={active ? "page" : undefined} aria-label={label} className="st-bottom-nav__item" style={{ minWidth: 0, minHeight: 44, height: 52, color: active ? "#191F28" : "#8B95A1", textDecoration: "none", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 2 }}>
            <span style={{ position: "relative", height: 24, display: "grid", placeItems: "center" }}>
              <Icon size={22} strokeWidth={active ? 2.25 : 1.8} />
              {href === "/messages" && unreadCount > 0 && <span aria-label={language === "en" ? `${unreadCount} unread messages` : `읽지 않은 메시지 ${unreadCount}건`} style={{ position: "absolute", top: -5, right: -11, minWidth: 15, height: 15, padding: "0 4px", borderRadius: 99, background: "var(--st-danger)", color: "#FFFFFF", display: "grid", placeItems: "center", fontSize: 10, fontWeight: 700 }}>{unreadCount > 99 ? "99+" : unreadCount}</span>}
            </span>
            <span style={{ fontSize: 11, lineHeight: "14px", fontWeight: active ? 700 : 500, whiteSpace: "nowrap" }}>{label}</span>
          </Link>
        )
      })}
    </nav>
    {addSheetOpen && <div role="presentation" onClick={() => setAddSheetOpen(false)} style={{position:"fixed",inset:0,zIndex:100,background:"rgba(16,24,40,.48)",display:"flex",alignItems:"flex-end",justifyContent:"center"}}>
      <section role="dialog" aria-modal="true" aria-labelledby="safetag-add-title" onClick={event=>event.stopPropagation()} className="animate-in slide-in-from-bottom-4 duration-300 motion-reduce:animate-none motion-reduce:duration-0" style={{width:"100%",maxWidth:480,padding:"12px 20px calc(20px + env(safe-area-inset-bottom))",borderRadius:"24px 24px 0 0",background:isDark?"var(--st-card)":"#FFFFFF",color:isDark?"var(--st-foreground)":"var(--st-foreground)",boxSizing:"border-box"}}>
        <div style={{width:36,height:4,borderRadius:99,background:isDark?"#4A4A55":"#D8DDE3",margin:"0 auto 18px"}}/>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:14}}><h2 id="safetag-add-title" style={{margin:0,fontSize:18,fontWeight:800}}>소지품 등록 방법</h2><button type="button" onClick={()=>setAddSheetOpen(false)} aria-label="닫기" style={{border:0,background:"transparent",color:"inherit",padding:12,minWidth:44,minHeight:44,cursor:"pointer"}}><X size={20}/></button></div>
        <button type="button" onClick={()=>{setAddSheetOpen(false);setLocation("/items/claim")}} style={{width:"100%",display:"flex",alignItems:"center",gap:14,padding:16,minHeight:76,border:"1px solid var(--st-border)",borderRadius:16,background:isDark?"var(--st-card)":"#FFFFFF",color:"inherit",textAlign:"left",cursor:"pointer",marginBottom:10}}><span style={{width:44,height:44,borderRadius:13,background:"var(--st-brand-tint)",color:"var(--st-brand)",display:"flex",alignItems:"center",justifyContent:"center"}}><QrCode size={22}/></span><span><strong style={{display:"block",fontSize:15}}>실물 SafeTag QR 스캔 등록</strong><span style={{display:"block",marginTop:4,fontSize:12,color:"#8B95A1"}}>구매한 스티커·키링의 QR을 찍어 연결해요</span></span></button>
        <button type="button" onClick={()=>{setAddSheetOpen(false);setLocation("/register?mode=create")}} style={{width:"100%",display:"flex",alignItems:"center",gap:14,padding:16,minHeight:76,border:"1px solid var(--st-border)",borderRadius:16,background:isDark?"var(--st-card)":"#FFFFFF",color:"inherit",textAlign:"left",cursor:"pointer"}}><span style={{width:44,height:44,borderRadius:13,background:"var(--st-brand-tint)",color:"var(--st-brand)",display:"flex",alignItems:"center",justifyContent:"center"}}><PenLine size={22}/></span><span><strong style={{display:"block",fontSize:15}}>직접 등록하고 QR 발급받기</strong><span style={{display:"block",marginTop:4,fontSize:12,color:"#8B95A1"}}>소지품을 등록하고 인쇄용 QR을 바로 만들어요</span></span></button>
      </section>
    </div>}
  </>
}
