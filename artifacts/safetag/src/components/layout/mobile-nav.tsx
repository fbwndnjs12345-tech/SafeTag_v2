import { useState } from "react"
import { Link, useLocation } from "wouter"
import { House, Package, Plus, MessageCircle, UserRound, QrCode, PenLine } from "lucide-react"
import { useTheme } from "next-themes"
import { useOwnerMessageConversations } from "@/hooks/use-items"
import { useLanguage } from "@/lib/language"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { getNavPolicy, normalizeNavPathname } from "@/lib/nav-policy"

export function MobileNav() {
  const [rawPathname] = useLocation()
  const { showNav } = getNavPolicy(rawPathname)
  const pathname = normalizeNavPathname(rawPathname)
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
    { href: "/settings", label: language === "en" ? "Settings" : "설정", Icon: UserRound },
  ]
  const activeFor = (href: string) => href === "/home"
    ? pathname === "/dashboard" || pathname === "/home"
    : pathname === href || pathname.startsWith(href + "/")
  if (!showNav) return null
  return <>
    <nav aria-label={language === "en" ? "Main navigation" : "주요 메뉴"} style={{ position: "fixed", bottom: "calc(12px + env(safe-area-inset-bottom))", left: 0, right: 0, zIndex: "var(--st-z-nav, 40)", display:"flex", justifyContent:"center", pointerEvents:"none", boxSizing:"border-box" }}>
      <div style={{ position: "relative", maxWidth: 320, width: "85%", margin: "0 auto", height: 68, display: "grid", gridTemplateColumns: "repeat(5,minmax(0,1fr))", alignItems: "center", padding: "0 12px", boxSizing: "border-box", borderRadius:9999, backgroundColor:isDark?"rgba(30,30,38,.96)":"rgba(255,255,255,.95)", backdropFilter:"blur(16px)", border:"1px solid "+(isDark?"rgba(71,85,105,.55)":"rgba(226,232,240,.9)"), boxShadow:"0 8px 28px rgba(15,23,42,.12)", pointerEvents:"auto" }}>
        {tabs.slice(0,2).map(({href,label,Icon}) => { const active=activeFor(href); return <Link key={href} href={href} aria-current={active?"page":undefined} aria-label={label} title={label} style={{height:56,minHeight:44,display:"flex",flexDirection:"column",gap:2,alignItems:"center",justifyContent:"center",minWidth:0,color:active?"#1769E8":(isDark?"#B4B4BE":"#667085"),textDecoration:"none"}}><span style={{width:24,height:24,display:"block"}}><Icon size={21} strokeWidth={active?2.3:1.8}/></span><span style={{fontSize:11,lineHeight:1.2,fontWeight:active?800:600}}>{label}</span></Link> })}
        <button type="button" onClick={() => setAddSheetOpen(true)} aria-label={language === "en" ? "Add item" : "소지품 등록"} style={{justifySelf:"center",height:56,minHeight:44,border:0,background:"transparent",color:isDark?"#D4D4D8":"#475467",display:"flex",flexDirection:"column",gap:2,alignItems:"center",justifyContent:"center",cursor:"pointer"}}><span style={{width:34,height:34,borderRadius:12,background:"#1769E8",color:"#FFFFFF",display:"flex",alignItems:"center",justifyContent:"center"}}><Plus size={21} strokeWidth={2.5}/></span><span style={{fontSize:10,lineHeight:1.2,fontWeight:750}}>등록</span></button>
        {tabs.slice(2).map(({href,label,Icon}) => { const active=activeFor(href); return <Link key={href} href={href} aria-current={active?"page":undefined} aria-label={label} title={label} style={{height:56,minHeight:44,display:"flex",flexDirection:"column",gap:2,alignItems:"center",justifyContent:"center",minWidth:0,color:active?"#2563EB":(isDark?"#A1A1AA":"#64748B"),textDecoration:"none"}}><span style={{width:24,height:24,display:"block",position:"relative"}}><Icon size={21} strokeWidth={active?2.3:1.8}/>{href==="/messages"&&unreadCount>0&&<span style={{position:"absolute",top:-5,right:-9,minWidth:15,height:15,padding:"0 4px",borderRadius:9999,backgroundColor:"#F04438",color:"#FFFFFF",display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,fontWeight:700,boxSizing:"border-box"}}>{unreadCount>99?"99+":unreadCount}</span>}</span><span style={{fontSize:10,lineHeight:1.2,fontWeight:active?750:550}}>{label}</span></Link> })}
      </div>
    </nav>
    <Dialog open={addSheetOpen} onOpenChange={setAddSheetOpen}>
      <DialogContent className="!fixed !inset-x-0 !bottom-0 !left-1/2 !top-auto !w-full !max-w-[480px] !max-h-[85dvh] !translate-x-[-50%] !translate-y-0 !overflow-y-auto !overscroll-contain !rounded-t-3xl !rounded-b-none !px-5 !pt-5 !pb-[calc(20px+env(safe-area-inset-bottom))]">
        <div className="mx-auto h-1 w-9 rounded-full bg-[#D8DDE3]" />
        <DialogHeader>
          <DialogTitle>소지품 등록 방법</DialogTitle>
        </DialogHeader>
        <div className="relative space-y-3 pb-2 after:pointer-events-none after:absolute after:bottom-0 after:left-0 after:right-0 after:h-5 after:bg-gradient-to-b after:from-transparent after:to-white/90">
          <button type="button" onClick={() => { setAddSheetOpen(false); setLocation("/items/claim") }} className="flex min-h-[76px] w-full items-center gap-3 rounded-2xl border border-[#E5E8EB] bg-white p-4 text-left text-[#191F28]">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EAF2FF] text-[#1769E8]"><QrCode size={22}/></span>
            <span><strong className="block text-[15px]">실물 SafeTag QR 스캔 등록</strong><span className="mt-1 block text-xs text-[#667085]">구매한 스티커·키링의 QR을 찍어 연결해요</span></span>
          </button>
          <button type="button" onClick={() => { setAddSheetOpen(false); setLocation("/register?mode=create") }} className="flex min-h-[76px] w-full items-center gap-3 rounded-2xl border border-[#E5E8EB] bg-white p-4 text-left text-[#191F28]">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EAF2FF] text-[#1769E8]"><PenLine size={22}/></span>
            <span><strong className="block text-[15px]">직접 등록하고 QR 발급받기</strong><span className="mt-1 block text-xs text-[#667085]">소지품을 등록하고 인쇄용 QR을 바로 만들어요</span></span>
          </button>
        </div>
      </DialogContent>
    </Dialog>
  </>
}
