import { useEffect, useMemo, useRef, useState } from "react"
import { useTheme } from "next-themes"
import { MobileNav } from "@/components/layout/mobile-nav"
import {
  ArrowLeft, BriefcaseBusiness, CheckCheck, Trash2,
  Headphones, KeyRound, Laptop, MapPin, MessageCircle, Package, Send,
  Smartphone, Watch, Wallet,
} from "lucide-react"
import { useItems, useOwnerMessageConversations, useOwnerMessages, useSendOwnerMessage, useMarkOwnerConversationRead, useUpdateItemStatus } from "@/hooks/use-items"
import { useToast } from "@/hooks/use-toast"
import { supabase } from "@/lib/supabase"
import { MAX_MESSAGE_LENGTH } from "@/lib/messages"
import { formatRelativeTime } from "@/lib/format-utils"
import type { Item, Message, MessageConversation } from "@/types"

const C = { page: "var(--background)", ink: "var(--foreground)", muted: "var(--muted-foreground)", subtle: "var(--muted-foreground)", blue: "#3182F6", red: "#F04452", green: "#00B06B", line: "var(--border)", white: "var(--card)" }
const S = {
  page: { minHeight: "100dvh", width: "100%", backgroundColor: C.page, color: C.ink, paddingBottom: "calc(76px + env(safe-area-inset-bottom))", boxSizing: "border-box" as const, fontFamily: "Pretendard Variable, Pretendard, Inter, sans-serif", WebkitFontSmoothing: "antialiased" as const },
  frame: { maxWidth: 480, margin: "0 auto", width: "100%", boxSizing: "border-box" as const },
  row: { display: "flex", flexDirection: "row" as const, alignItems: "center" },
  reset: { border: "none", font: "inherit", cursor: "pointer" },
}
type Filter = "all" | "unread" | "trash"
const TRASH_STORAGE_KEY = "safetag_trashed_conversations_v2"
const LEGACY_TRASH_STORAGE_KEY = "safetag_trashed_conversations"
const PERMANENTLY_DELETED_STORAGE_KEY = "safetag_permanently_deleted_conversations"
const TRASH_RETENTION_MS = 30 * 24 * 60 * 60 * 1000
type TrashedConversation = { id: string; trashedAt: number }
type ViewMode = "grouped" | "timeline"
const QUICK_REPLIES = ["감사합니다! 지금 확인했어요", "어디에 맡겨주셨는지 알 수 있을까요?", "근처로 바로 찾으러 가겠습니다", "사례하고 싶은데 편하신 방법 알려주세요"]
type LocationScanEvent = { id:string; createdAt:string; latitude:number; longitude:number; accuracy:number|null; location:string|null; eventType:"location" }
type TimelineEntry = Message | LocationScanEvent
function isLocationEvent(entry:TimelineEntry):entry is LocationScanEvent { return "eventType" in entry && entry.eventType==="location" }

function timeAgo(value: string) { return formatRelativeTime(value) }
function unusedTimeAgoLegacy(value: string) {
  const diff = Math.max(0, Date.now() - new Date(value).getTime())
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return "방금 전"
  if (mins < 60) return `${mins}분 전`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}시간 전`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}일 전`
  return new Date(value).toLocaleDateString("ko-KR", { month: "numeric", day: "numeric" })
}
function timeLabel(value: string) {
  const date = new Date(value)
  return date.toDateString() === new Date().toDateString()
    ? date.toLocaleTimeString("ko-KR", { hour: "numeric", minute: "2-digit" })
    : date.toLocaleDateString("ko-KR", { month: "numeric", day: "numeric" })
}
function CategoryIcon({ category, size = 21 }: { category: string; size?: number }) {
  const value = category.toLowerCase()
  const Icon = /electronics|phone|tablet/.test(value) ? Smartphone : /bag|backpack/.test(value) ? BriefcaseBusiness : /key/.test(value) ? KeyRound : /wallet/.test(value) ? Wallet : /bicycle|sports|watch/.test(value) ? Watch : /accessor/.test(value) ? Headphones : /laptop|computer/.test(value) ? Laptop : Package
  return <Icon aria-hidden="true" style={{ width: size, height: size, display: "block", flexShrink: 0 }} strokeWidth={1.8} />
}
function ItemImage({ item, size = 48, round = false }: { item?: Item; size?: number; round?: boolean }) {
  const [failed, setFailed] = useState(false)
  return <span style={{ width: size, height: size, borderRadius: round ? 9999 : 16, backgroundColor: C.page, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, overflow: "hidden", color: "#596575" }}>
    {item?.imageUrl && !failed ? <img src={item.imageUrl} alt="" onError={() => setFailed(true)} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} /> : <CategoryIcon category={item?.category ?? "other"} size={round ? 17 : 21} />}
  </span>
}
function Segmented({ value, onChange, options, isDark }: { value: string; onChange: (value: any) => void; options: Array<[string,string]>; isDark: boolean }) {
  return <div role="group" style={{ display: "inline-flex", flexDirection: "row", backgroundColor: isDark ? "#25252D" : "#E2E5E9", padding: "3px", borderRadius: "10px", gap: "2px" }}>
    {options.map(([key,label]) => <button key={key} type="button" aria-pressed={value===key} onClick={() => onChange(key)} style={value===key?{backgroundColor:isDark?"#3A3A46":"#FFFFFF",color:isDark?"#FFFFFF":"#191F28",fontWeight:700,fontSize:"13px",padding:"6px 12px",borderRadius:"8px",border:"none",boxShadow:"0 1px 3px rgba(0, 0, 0, 0.16)",cursor:"pointer",transition:"all 0.18s ease"}:{backgroundColor:"transparent",color:isDark?"#8E8E98":"#6B7684",fontWeight:500,fontSize:"13px",padding:"6px 12px",borderRadius:"8px",border:"none",cursor:"pointer"}}>{label}</button>)}
  </div>
}
function UnreadBadge({ count }: { count: number }) {
  if (count <= 0) return null
  return <span style={{ minWidth: 20, height: 20, padding: "0 6px", borderRadius: 9999, backgroundColor: C.red, color: C.white, fontSize: 11, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, boxSizing: "border-box" }}>{count > 99 ? "99+" : count}</span>
}
function ConversationRow({ conversation, item, isLast, hasLocation, onClick, onHide }: { conversation: MessageConversation; item?: Item; isLast: boolean; hasLocation: boolean; onClick: () => void; onHide: () => void }) {
  const unread = conversation.unreadCount > 0
  return <div style={{ width: "100%", padding: "14px 16px", display: "flex", flexDirection: "row", alignItems: "center", gap: 14, borderBottom: isLast ? "none" : "1px solid #F2F4F6", backgroundColor: unread ? "#F8FBFF" : C.white, boxSizing: "border-box" }}>
    <button type="button" onClick={onClick} style={{ ...S.reset, flex: 1, minWidth: 0, display: "flex", flexDirection: "row", alignItems: "center", gap: 14, textAlign: "left", backgroundColor: "transparent" }}>
      <ItemImage item={item} />
      <span style={{ flex: 1, minWidth: 0, display: "block" }}>
        <span style={{ display: "flex", flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, minWidth: 0 }}>
          <span style={{ fontSize: 15.5, fontWeight: 700, color: C.ink, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 }}>{conversation.itemName}</span>
          <span style={{ fontSize: 12, color: C.subtle, flexShrink: 0 }}>{timeAgo(conversation.latestMessageAt)}</span>
        </span>
        <span style={{ marginTop: 6, display: "flex", flexDirection: "row", alignItems: "center", gap: 7, minWidth: 0 }}>
          <span style={{ fontSize: 14, lineHeight: 1.4, color: unread ? C.ink : C.muted, fontWeight: unread ? 600 : 400, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", minWidth: 0, flex: 1 }}>{conversation.latestMessage}</span>
          {hasLocation && <span style={{ fontSize: 10.5, fontWeight: 700, color: C.blue, backgroundColor: "#E8F3FF", padding: "3px 6px", borderRadius: 6, flexShrink: 0 }}>위치 첨부</span>}
        </span>
      </span>
    </button>
    <UnreadBadge count={conversation.unreadCount}/>
    <button type="button" aria-label="대화를 목록에서 숨기기" title="목록에서 숨기기" onClick={onHide} style={{ ...S.reset, width: 28, height: 32, borderRadius: 8, backgroundColor: "transparent", color: C.subtle, fontSize: 22, fontWeight: 400, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><Trash2 aria-hidden="true" style={{ width: 16, height: 16 }} /></button>
  </div>
}
function GroupedItemCard({ group, item, expanded, hasLocation, onToggle, onOpen, onHide }: { group: MessageConversation[]; item?: Item; expanded: boolean; hasLocation: (id:string)=>boolean; onToggle:()=>void; onOpen:(id:string)=>void; onHide:(id:string)=>void }) {
  const [showAllReports,setShowAllReports] = useState(false)
  const visibleGroup = showAllReports ? group : group.slice(0,4)
  const unreadSum = group.reduce((sum,c)=>sum+c.unreadCount,0)
  const latest = group[0]
  return <div style={{ backgroundColor: C.white, borderRadius: 18, marginBottom: 8, overflow: "hidden" }}>
    <button type="button" onClick={onToggle} aria-expanded={expanded} style={{ ...S.reset, width: "100%", padding: "14px 16px", display: "flex", flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, backgroundColor: C.white, textAlign: "left", boxSizing: "border-box" }}>
      <span style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: 12, minWidth: 0, flex: 1 }}>
        <ItemImage item={item} size={46}/>
        <span style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
          <span style={{ fontSize: 16, fontWeight: 700, color: C.ink, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{latest.itemName}</span>
          <span style={{ fontSize: 12.5, color: C.muted, marginTop: 3 }}>{"습득 제보 " + group.length + "건 · 최근 " + timeAgo(latest.latestMessageAt)}</span>
        </span>
      </span>
      <span style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: 10, flexShrink: 0 }}>
        <UnreadBadge count={unreadSum}/>
        <span aria-hidden="true" style={{ fontSize: 18, lineHeight: 1, color: C.subtle, width: 18, textAlign: "center" }}>{expanded ? "▾" : "▸"}</span>
      </span>
    </button>
    {expanded && <>{visibleGroup.map((conversation,index)=><div key={conversation.conversationId} style={{ padding: "14px 18px 14px 28px", backgroundColor: "#F8FAFC", borderTop: "1px solid #F2F4F6", display: "flex", flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, boxSizing: "border-box" }}>
      <button type="button" onClick={()=>onOpen(conversation.conversationId)} style={{ ...S.reset, flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 5, textAlign: "left", backgroundColor: "transparent" }}>
        <span style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: 7, minWidth: 0 }}>
          <span style={{ fontSize: 13, fontWeight: 700, color: "#333D4B", whiteSpace: "nowrap" }}>{"습득 제보 #" + (index+1)}</span>
          {hasLocation(conversation.conversationId) && <span style={{ fontSize: 10.5, fontWeight: 700, color: C.blue, backgroundColor: "#E8F3FF", padding: "3px 6px", borderRadius: 6 }}>위치 첨부</span>}
          <span style={{ fontSize: 11.5, color: C.subtle, marginLeft: "auto", flexShrink: 0 }}>{timeAgo(conversation.latestMessageAt)}</span>
        </span>
        <span style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: 8, minWidth: 0 }}>
          <span style={{ fontSize: 13.5, color: conversation.unreadCount>0 ? C.ink : C.muted, fontWeight: conversation.unreadCount>0 ? 600 : 400, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flex: 1, minWidth: 0 }}>{conversation.latestMessage}</span>
        </span>
      </button>
      <UnreadBadge count={conversation.unreadCount}/>
      <button type="button" aria-label="대화를 목록에서 숨기기" title="목록에서 숨기기" onClick={()=>onHide(conversation.conversationId)} style={{ ...S.reset, width: 26, height: 30, borderRadius: 8, backgroundColor: "transparent", color: C.subtle, fontSize: 21, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><Trash2 aria-hidden="true" style={{ width: 16, height: 16 }} /></button>
    </div>)}
    {group.length>4 && <button type="button" onClick={()=>setShowAllReports(value=>!value)} style={{...S.reset,width:"100%",padding:"12px",minHeight:36,fontSize:"13px",fontWeight:600,color:"#3182F6",backgroundColor:"transparent"}}>{showAllReports?"이전 제보 접기":`이전 제보 ${group.length-4}건 더보기`}</button>}
    </>}
  </div>
}

function TrashGroupedCard({ group, item, onOpen, onRestore, onDelete, isDark }: { group: MessageConversation[]; item?: Item; onOpen:(id:string)=>void; onRestore:(id:string)=>void; onDelete:(id:string)=>void; isDark:boolean }) {
  const latest = group[0]
  return <div style={{ backgroundColor:C.white, borderRadius:22, marginBottom:8, overflow:"hidden" }}>
    <div style={{ padding:"14px 16px", display:"flex", flexDirection:"row", alignItems:"center", gap:12 }}>
      <ItemImage item={item} size={44}/>
      <span style={{ flex:1, minWidth:0 }}>
        <span style={{ display:"block", fontSize:15, fontWeight:700, color:C.ink, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{latest.itemName}</span>
        <span style={{ display:"block", marginTop:3, fontSize:12, color:C.muted }}>습득 제보 {group.length}건 · 최근 {timeAgo(latest.latestMessageAt)}</span>
      </span>
    </div>
    {group.map((conversation,index)=><div key={conversation.conversationId} style={{ padding:"12px 16px 12px 22px", borderTop:"1px solid #F2F4F6", display:"flex", flexDirection:"row", alignItems:"center", gap:9, backgroundColor:"#F8FAFC" }}>
      <button type="button" onClick={()=>onOpen(conversation.conversationId)} style={{ ...S.reset, flex:1, minWidth:0, textAlign:"left", background:"transparent", display:"flex", flexDirection:"column", gap:4 }}>
        <span style={{ fontSize:12.5, fontWeight:700, color:"#333D4B" }}>습득 제보 #{index+1} · {timeAgo(conversation.latestMessageAt)}</span>
        <span style={{ fontSize:13, color:C.muted, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{conversation.latestMessage}</span>
      </button>
      <div style={{ display:"flex", flexDirection:"row", alignItems:"center", gap:6, flexShrink:0 }}>
        <button type="button" onClick={()=>onRestore(conversation.conversationId)} style={{ ...S.reset, padding:"6px 11px", borderRadius:"8px", backgroundColor:isDark?"#25252D":"#F2F4F6", color:isDark?"#F4F4F6":"#191F28", fontSize:"12.5px", fontWeight:600, border:"none", cursor:"pointer" }}>복원</button>
        <button type="button" onClick={()=>onDelete(conversation.conversationId)} style={{ ...S.reset, padding:"6px 11px", borderRadius:"8px", backgroundColor:"#FFF0F1", color:"#F04452", fontSize:"12.5px", fontWeight:700, border:"none", cursor:"pointer" }}>영구 삭제</button>
      </div>
    </div>)}
  </div>
}

function MessageBubble({ message, previousMessage, isDark }: { message: TimelineEntry; previousMessage?: TimelineEntry; isDark:boolean }) {
  if(isLocationEvent(message)) return <div style={{width:236,maxWidth:"85%",borderRadius:18,overflow:"hidden",border:"1px solid "+(isDark?"#2C2C35":"#E5E8EB"),backgroundColor:isDark?"#1C1C22":"#FFFFFF",alignSelf:"flex-start",marginTop:8,boxSizing:"border-box"}}>
    <div style={{height:96,position:"relative",display:"grid",placeItems:"center",overflow:"hidden",backgroundColor:isDark?"#202B32":"#EAF4F0",backgroundImage:"linear-gradient(90deg, transparent 47%, "+(isDark?"#34444A":"#D2E5DE")+" 48%, "+(isDark?"#34444A":"#D2E5DE")+" 51%, transparent 52%),linear-gradient(0deg, transparent 47%, "+(isDark?"#34444A":"#D2E5DE")+" 48%, "+(isDark?"#34444A":"#D2E5DE")+" 51%, transparent 52%)",backgroundSize:"32px 32px"}}>
      <div style={{width:36,height:36,borderRadius:18,display:"grid",placeItems:"center",backgroundColor:"#3182F6",color:"#FFFFFF",boxShadow:"0 0 0 8px rgba(49,130,246,.16)"}}><MapPin style={{width:20,height:20}}/></div>
    </div>
    <div style={{padding:"12px 14px"}}>
      <div style={{fontSize:14,fontWeight:700,color:isDark?"#F4F4F6":"#191F28"}}>발견 위치가 공유되었어요</div>
      <div style={{marginTop:3,fontSize:12,color:"#8B95A1",lineHeight:1.45}}>{message.location?.trim() || "위도 "+message.latitude.toFixed(4)+", 경도 "+message.longitude.toFixed(4)}{message.accuracy!==null?" · 정확도 약 "+Math.round(message.accuracy)+"m":""}</div>
    </div>
    <a href={"https://www.google.com/maps?q="+message.latitude+","+message.longitude} target="_blank" rel="noopener noreferrer" style={{display:"block",borderTop:"1px solid "+(isDark?"#2C2C35":"#F2F4F6"),padding:11,textAlign:"center",fontSize:13.5,fontWeight:700,color:"#3182F6",textDecoration:"none"}}>지도에서 위치 보기 &gt;</a>
  </div>
  const mine = message.senderType === "owner"
  const sameSender = previousMessage && !isLocationEvent(previousMessage) && previousMessage.senderType === message.senderType
  return <div style={{ width: "100%", display: "flex", flexDirection: "row", justifyContent: mine ? "flex-end" : "flex-start", marginTop: sameSender ? 4 : 14 }}>
    <div style={{ maxWidth: "88%", display: "flex", flexDirection: "row", alignItems: "flex-end", gap: 6 }}>
      {mine && <span style={{ fontSize: 11, color: C.subtle, marginBottom: 2, flexShrink: 0, whiteSpace: "nowrap", display: "flex", alignItems: "center", gap: 3 }}>{new Date(message.createdAt).toLocaleTimeString("ko-KR",{hour:"numeric",minute:"2-digit"})}<CheckCheck style={{ width: 13, height: 13, display: "block" }} /></span>}
      <div style={{ minWidth: 0, display: "flex", flexDirection: "column", alignItems: mine ? "flex-end" : "flex-start", gap: 3 }}>
        
        <div style={{ backgroundColor: mine ? C.blue : C.white, color: mine ? C.white : C.ink, boxShadow: mine ? "none" : "0 1px 2px rgba(0,0,0,0.04)", borderRadius: mine ? "18px 18px 4px 18px" : "18px 18px 18px 4px", padding: "11px 15px", fontSize: 14.5, lineHeight: 1.45, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{message.message}</div>
      </div>
      {!mine && <span style={{ fontSize: 11, color: C.subtle, marginBottom: 2, flexShrink: 0, whiteSpace: "nowrap" }}>{new Date(message.createdAt).toLocaleTimeString("ko-KR",{hour:"numeric",minute:"2-digit"})}</span>}
    </div>
  </div>
}
function OwnerConversation({ conversation, item, onBack, onReturned, isDark }: { conversation: MessageConversation; item?: Item; onBack: () => void; onReturned: () => void; isDark: boolean }) {
  const { toast } = useToast()
  const { data: messages = [], isLoading, isError } = useOwnerMessages(conversation.conversationId)
  const send = useSendOwnerMessage(conversation.conversationId)
  const markRead = useMarkOwnerConversationRead()
  const updateStatus = useUpdateItemStatus()
  const [draft, setDraft] = useState("")
  const [locationEvents,setLocationEvents]=useState<LocationScanEvent[]>([])
  const [confirmReturn, setConfirmReturn] = useState(false)
  const [sending, setSending] = useState(false)
  const messageScrollRef = useRef<HTMLElement | null>(null)
  const timeline=useMemo<TimelineEntry[]>(()=>[...messages,...locationEvents].sort((a,b)=>new Date(a.createdAt).getTime()-new Date(b.createdAt).getTime()),[messages,locationEvents])
  const latestMessageId = timeline[timeline.length-1]?.id

  useEffect(() => {
    void markRead.mutate(conversation.conversationId)
  }, [conversation.conversationId])
  useEffect(() => {
    let active=true
    setLocationEvents([])
    const loadScanLocations=async()=>{
      const {data,error}=await supabase.from("scans").select("id,location,latitude,longitude,accuracy,created_at").eq("item_id",conversation.itemId).not("latitude","is",null).not("longitude","is",null).order("created_at",{ascending:true})
      if(!active)return
      if(error){console.error("[SafeTag] Failed to load item location scan events",error);return}
      setLocationEvents((data??[]).map(row=>({id:"scan-location-"+row.id,createdAt:row.created_at,latitude:Number(row.latitude),longitude:Number(row.longitude),accuracy:row.accuracy==null?null:Number(row.accuracy),location:row.location??null,eventType:"location" as const})).filter(row=>Number.isFinite(row.latitude)&&Number.isFinite(row.longitude)))
    }
    void loadScanLocations()
    const channel=supabase.channel("owner-scan-locations-"+conversation.itemId)
      .on("postgres_changes",{event:"*",schema:"public",table:"scans",filter:"item_id=eq."+conversation.itemId},()=>{void loadScanLocations()})
      .subscribe()
    return()=>{active=false;void supabase.removeChannel(channel)}
  },[conversation.itemId])

  useEffect(() => {
    if (!isLoading) messageScrollRef.current?.scrollTo({ top: messageScrollRef.current.scrollHeight, behavior: "smooth" })
  }, [conversation.conversationId, latestMessageId, isLoading])

  const sendLockRef = useRef(false)
  const returnLockRef = useRef(false)
  const handleSend = async () => {
    const message = draft.trim().slice(0, MAX_MESSAGE_LENGTH)
    if (!message || sendLockRef.current || send.isPending || sending) return
    sendLockRef.current = true
    setSending(true)
    try { await send.mutateAsync(message); setDraft("") }
    catch (error) { toast({ title: "메시지를 보내지 못했습니다.", description: error instanceof Error ? error.message : "잠시 후 다시 시도해주세요.", variant: "destructive" }) }
    finally { sendLockRef.current = false; setSending(false) }
  }
  const handleReturn = async () => {
    if (returnLockRef.current || updateStatus.isPending) return
    if (!item) { toast({ title: "물품 정보를 찾을 수 없습니다.", variant: "destructive" }); return }
    returnLockRef.current = true
    try {
      await updateStatus.mutateAsync({ id: item.id, status: "active" })
      toast({ title: "반환 완료", description: "물품 상태를 보호 중으로 변경했습니다." })
      setConfirmReturn(false)
      onReturned()
    } catch (error) { toast({ title: "반환 처리에 실패했습니다.", description: error instanceof Error ? error.message : "잠시 후 다시 시도해주세요.", variant: "destructive" }) }
    finally { returnLockRef.current = false }
  }
  return <div style={{ width: "100%", height: "100dvh", minHeight: "100dvh", maxWidth: 480, margin: "0 auto", backgroundColor: C.white, display: "flex", flexDirection: "column", boxSizing: "border-box", overflow: "hidden", fontFamily: "Pretendard Variable, Pretendard, Inter, sans-serif" }}>
    <header style={{ height: 58, minHeight: 58, padding: "0 16px", backgroundColor: isDark ? "#101013" : C.white, borderBottom: "1px solid #F2F4F6", display: "flex", flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, boxSizing: "border-box" }}>
      <div style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: 8, minWidth: 0, flex: 1 }}>
        <button type="button" onClick={onBack} aria-label="메시지 목록으로" style={{ ...S.reset, width: 32, height: 36, backgroundColor: "transparent", display: "flex", alignItems: "center", justifyContent: "center", color: C.ink, flexShrink: 0 }}><ArrowLeft style={{ width: 21, height: 21 }} /></button>
        <ItemImage item={item} size={32} round />
        <span style={{ display: "flex", flexDirection: "column", minWidth: 0, gap: 2 }}>
          <span style={{ fontSize: 16, fontWeight: 700, color: isDark ? "#F4F4F6" : C.ink, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{conversation.itemName}</span>
          <span style={{ fontSize: 12, color: C.green }}>익명 보호 중</span>
        </span>
      </div>
      <button type="button" onClick={() => setConfirmReturn(true)} disabled={updateStatus.isPending || item?.status === "active"} style={{ ...S.reset, height: 32, padding: "7px 12px", borderRadius: 9999, backgroundColor: C.ink, color: C.white, fontSize: 12, fontWeight: 600, whiteSpace: "nowrap", flexShrink: 0, opacity: item?.status === "active" ? .55 : 1 }}>반환 완료</button>
    </header>

    <main aria-label="메시지 대화 내용" ref={messageScrollRef} style={{ flex: 1, minHeight: 0, overflowY: "auto", overscrollBehavior: "contain", padding: "0 16px 20px", backgroundColor: "#F4F6F8", boxSizing: "border-box" }}>
      <div style={{ display: "flex", justifyContent: "center" }}><span style={{ backgroundColor: C.page, color: C.muted, fontSize: 12, padding: "6px 14px", borderRadius: 9999, margin: "16px auto", textAlign: "center" }}>QR 스캔을 통해 습득자와의 익명 대화가 시작되었어요</span></div>
      {isLoading ? <div style={{ display: "flex", flexDirection: "column", gap: 14, paddingTop: 12 }}><span style={{ width: "72%", height: 54, borderRadius: 18, backgroundColor: C.page }} /><span style={{ width: "66%", height: 54, borderRadius: 18, backgroundColor: C.page, alignSelf: "flex-end" }} /><span style={{ width: "55%", height: 54, borderRadius: 18, backgroundColor: C.page }} /></div>
      : isError && timeline.length === 0 ? <p style={{ margin: 0, padding: 16, borderRadius: 14, backgroundColor: "#FFF0F1", color: C.red, fontSize: 13 }}>대화 내용을 불러오지 못했습니다. 다시 시도해주세요.</p>
      : timeline.length === 0 ? <div style={{ height: "100%", minHeight: 220, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", gap: 8, color: C.subtle }}><MessageCircle style={{ width: 30, height: 30 }} /><strong style={{ fontSize: 14, color: C.ink }}>아직 메시지가 없습니다.</strong><span style={{ fontSize: 12 }}>습득자에게 첫 메시지를 보내보세요.</span></div>
      : <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>{timeline.map((entry,index) => { const date = new Date(entry.createdAt); const prev = index ? new Date(timeline[index-1].createdAt) : null; const key = date.toLocaleDateString("ko-KR"); return <div key={entry.id}>{key !== prev?.toLocaleDateString("ko-KR") && <div style={{display:"flex",justifyContent:"center",padding:"16px 0 4px"}}><span style={{padding:"6px 12px",borderRadius:999,backgroundColor:isDark?"#25252D":"#E8EBEF",color:isDark?"#B7B7C0":"#6B7684",fontSize:11.5,fontWeight:650}}>{date.toLocaleDateString("ko-KR",{year:"numeric",month:"long",day:"numeric",weekday:"long"})}</span></div>}<MessageBubble message={entry} previousMessage={index>0 ? timeline[index-1] : undefined} isDark={isDark}/></div>})}</div>}
    </main>
    <div style={{ flexShrink: 0, backgroundColor: C.white, borderTop: "1px solid #F2F4F6" }}>
      <div aria-label="빠른 답변" style={{ overflowX: "auto", display: "flex", flexDirection: "row", gap: 6, padding: "8px 16px", scrollbarWidth: "none", whiteSpace: "nowrap" }}>
        {QUICK_REPLIES.map(reply => <button key={reply} type="button" onClick={() => setDraft(reply)} style={{ ...S.reset, border: "none", borderRadius: 9999, backgroundColor: C.page, color: "#333D4B", padding: "8px 14px", fontSize: 13, fontWeight: 500, flexShrink: 0, whiteSpace: "nowrap" }}>{reply}</button>)}
      </div>
      <div style={{ padding: "8px 16px calc(10px + env(safe-area-inset-bottom))", backgroundColor: C.white, borderTop: "1px solid #F2F4F6", display: "flex", flexDirection: "row", alignItems: "center", gap: 8, boxSizing: "border-box" }}>
        <input value={draft} maxLength={500} onChange={event => setDraft(event.target.value)} onFocus={event=>event.currentTarget.scrollIntoView({block:"center",behavior:"smooth"})} onKeyDown={event => { if(event.key==="Enter" && !event.nativeEvent.isComposing) void handleSend() }} placeholder="메시지를 입력하세요" aria-label="메시지 입력" disabled={send.isPending || sending} style={{ flex: 1, minWidth: 0, height: 42, borderRadius: 9999, backgroundColor: C.page, padding: "0 16px", fontSize: 16, border: "none", outline: "none", color: C.ink, boxSizing: "border-box" }} />
        {send.isError && <button type="button" onClick={() => void handleSend()} disabled={!draft.trim() || sending} style={{...S.reset,padding:"6px 8px",fontSize:11,fontWeight:700,color:C.red,whiteSpace:"nowrap"}}>[재전송]</button>}
        <button type="button" aria-label="메시지 전송" disabled={!draft.trim() || send.isPending || sending} onClick={() => void handleSend()} style={{ ...S.reset, width: 42, height: 42, borderRadius: 9999, backgroundColor: C.blue, color: C.white, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, opacity: !draft.trim() || send.isPending || sending ? .45 : 1 }}><Send style={{ width: 18, height: 18 }} /></button>
      </div>
    </div>
    {confirmReturn && <div role="presentation" onClick={() => setConfirmReturn(false)} style={{ position: "fixed", inset: 0, zIndex: 100, backgroundColor: "rgba(25,31,40,.42)", display: "flex", alignItems: "center", justifyContent: "center", padding: 24, boxSizing: "border-box" }}>
      <div role="dialog" aria-modal="true" aria-labelledby="return-title" onClick={event => event.stopPropagation()} style={{ width: "100%", maxWidth: 340, borderRadius: 22, padding: 22, backgroundColor: C.white, boxSizing: "border-box" }}>
        <h2 id="return-title" style={{ margin: 0, fontSize: 17, fontWeight: 750, color: C.ink }}>반환 완료 처리</h2>
        <p style={{ margin: "9px 0 20px", fontSize: 13, lineHeight: 1.55, color: C.muted }}>물건을 돌려받았나요? 상태를 ‘보호 중’으로 변경합니다.</p>
        <div style={{ display: "flex", flexDirection: "row", gap: 8 }}>
          <button type="button" onClick={() => setConfirmReturn(false)} style={{ ...S.reset, flex: 1, height: 42, borderRadius: 12, backgroundColor: C.page, color: C.ink, fontSize: 13, fontWeight: 600 }}>취소</button>
          <button type="button" onClick={() => void handleReturn()} disabled={updateStatus.isPending} style={{ ...S.reset, flex: 1, height: 42, borderRadius: 12, backgroundColor: C.blue, color: C.white, fontSize: 13, fontWeight: 700, opacity: updateStatus.isPending ? .6 : 1 }}>완료 처리</button>
        </div>
      </div>
    </div>}
  </div>
}

export default function DashboardMessagesPage() {
  const { resolvedTheme, theme } = useTheme()
  const isDark = (resolvedTheme ?? theme) === "dark"
  const { data: conversations = [], isLoading, isError, refetch } = useOwnerMessageConversations()
  const [showSkeleton, setShowSkeleton] = useState(false)
  useEffect(() => { if (!isLoading) { setShowSkeleton(false); return }; const timer = window.setTimeout(() => setShowSkeleton(true), 150); return () => window.clearTimeout(timer) }, [isLoading])
  const { data: items = [] } = useItems()
  const [filter, setFilter] = useState<Filter>("all")
  const [viewMode, setViewMode] = useState<ViewMode>("grouped")
  const [expandedGroups, setExpandedGroups] = useState<Record<string,boolean>>({})
  const [trashedRecords, setTrashedRecords] = useState<TrashedConversation[]>(() => {
    try {
      if (typeof window === "undefined") return []
      const raw = window.localStorage.getItem(TRASH_STORAGE_KEY) ?? window.localStorage.getItem(LEGACY_TRASH_STORAGE_KEY)
      const parsed: unknown = raw ? JSON.parse(raw) : []
      if (!Array.isArray(parsed)) return []
      const now = Date.now()
      return parsed.flatMap((entry): TrashedConversation[] => {
        if (typeof entry === "string") return [{ id: entry, trashedAt: now }]
        if (!entry || typeof entry !== "object") return []
        const value = entry as { id?: unknown; trashedAt?: unknown }
        if (typeof value.id !== "string" || typeof value.trashedAt !== "number") return []
        return now - value.trashedAt < TRASH_RETENTION_MS ? [{ id: value.id, trashedAt: value.trashedAt }] : []
      })
    } catch { return [] }
  })
  const trashedConversationIds = trashedRecords.map(record => record.id)
  const [permanentlyDeletedIds, setPermanentlyDeletedIds] = useState<string[]>(() => {
    try {
      if (typeof window === "undefined") return []
      const parsed: unknown = JSON.parse(window.localStorage.getItem(PERMANENTLY_DELETED_STORAGE_KEY) ?? "[]")
      return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : []
    } catch { return [] }
  })
  const [toastMessage, setToastMessage] = useState<{ id:string; text:string } | null>(null)
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [locationIds, setLocationIds] = useState<Set<string>>(new Set())
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null)
  const sorted = useMemo(() => [...conversations].sort((a,b) => new Date(b.latestMessageAt).getTime()-new Date(a.latestMessageAt).getTime()), [conversations])
  const unreadCount = conversations.reduce((sum, conversation) => sum + conversation.unreadCount, 0)
  const permanentlyDeletedSet = new Set(permanentlyDeletedIds)
  const trashed = sorted.filter(conversation => !permanentlyDeletedSet.has(conversation.conversationId) && trashedConversationIds.includes(conversation.conversationId))
  const visible = sorted.filter(conversation => !permanentlyDeletedSet.has(conversation.conversationId) && !trashedConversationIds.includes(conversation.conversationId) && (filter==="all" || (filter==="unread" && conversation.unreadCount>0)))
  const listed = filter === "trash" ? trashed : visible
  const selected = conversations.find(conversation => conversation.conversationId===selectedConversationId)
  const selectedItem = selected ? items.find(item => item.id===selected.itemId) : undefined
  const itemById = useMemo(() => new Map(items.map(item => [item.id,item])), [items])

  useEffect(() => {
    try { window.localStorage.setItem(TRASH_STORAGE_KEY, JSON.stringify(trashedRecords)) } catch { /* In-memory trash remains available when storage is blocked. */ }
  }, [trashedRecords])

  useEffect(() => {
    try { window.localStorage.setItem(PERMANENTLY_DELETED_STORAGE_KEY, JSON.stringify(permanentlyDeletedIds)) } catch { /* In-memory hiding remains available when storage is blocked. */ }
  }, [permanentlyDeletedIds])

  useEffect(() => {
    if (!trashedRecords.length) return
    const nextExpiry = Math.min(...trashedRecords.map(record => record.trashedAt + TRASH_RETENTION_MS))
    const timer = window.setTimeout(() => {
      const now = Date.now()
      setTrashedRecords(current => current.filter(record => now - record.trashedAt < TRASH_RETENTION_MS))
    }, Math.max(0, nextExpiry - Date.now()))
    return () => window.clearTimeout(timer)
  }, [trashedRecords])

  // Only a newly inserted finder message restores a trashed conversation.
  useEffect(() => {
    const channel = supabase.channel(`owner-trash-restore-${Date.now()}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, (payload) => {
        const row = payload.new as { scan_id?: string; sender_type?: string }
        if (row.sender_type !== "finder" || !row.scan_id) return
        if (permanentlyDeletedIds.includes(row.scan_id)) return
        setTrashedRecords(current => current.some(record => record.id === row.scan_id) ? current.filter(record => record.id !== row.scan_id) : current)
      })
      .subscribe()
    return () => { void supabase.removeChannel(channel) }
  }, [permanentlyDeletedIds])

  useEffect(() => () => { if (toastTimerRef.current) clearTimeout(toastTimerRef.current) }, [])

  const showTrashToast = (id:string) => {
    setToastMessage({ id, text:"대화를 휴지통으로 옮겼어요" })
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    toastTimerRef.current = setTimeout(() => setToastMessage(null), 1800)
  }
  const moveToTrash = (id:string) => {
    setTrashedRecords(current => current.some(record => record.id === id) ? current : [...current,{ id, trashedAt: Date.now() }])
    showTrashToast(id)
  }
  const restoreConversation = (id:string) => {
    setTrashedRecords(current => current.filter(record => record.id !== id))
    setToastMessage(null)
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
  }
  const restoreAll = () => {
    setTrashedRecords([])
    setToastMessage(null)
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
  }
  const permanentlyDeleteConversation = async (id:string) => {
    if (!window.confirm("이 대화를 영구 삭제할까요? 삭제 후에는 복원할 수 없습니다.")) return
    const { error } = await supabase.from("messages").delete().eq("scan_id", id)
    if (error) console.error("[SafeTag] Message history deletion was blocked; hiding conversation locally.", error)
    setPermanentlyDeletedIds(current => current.includes(id) ? current : [...current, id])
    setTrashedRecords(current => current.filter(record => record.id !== id))
    setToastMessage({ id, text:"대화를 영구 삭제했어요" })
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    toastTimerRef.current = setTimeout(() => setToastMessage(null), 1800)
  }
  const permanentlyDeleteAll = async () => {
    if (!trashed.length || !window.confirm("휴지통의 모든 대화를 영구 삭제할까요? 삭제 후에는 복원할 수 없습니다.")) return
    const ids = trashed.map(conversation => conversation.conversationId)
    const { error } = await supabase.from("messages").delete().in("scan_id", ids)
    if (error) console.error("[SafeTag] Bulk message history deletion was blocked; hiding conversations locally.", error)
    setPermanentlyDeletedIds(current => Array.from(new Set([...current, ...ids])))
    setTrashedRecords(current => current.filter(record => !ids.includes(record.id)))
    setToastMessage({ id:"trash-all", text:"휴지통을 비웠어요" })
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    toastTimerRef.current = setTimeout(() => setToastMessage(null), 1800)
  }

  useEffect(() => {
    let active = true
    const ids = visible.map(c=>c.conversationId)
    if (!ids.length) { setLocationIds(new Set()); return }
    void supabase.from("scans").select("id,location,latitude,longitude").in("id",ids).then(({data,error}) => {
      if (active && !error) setLocationIds(new Set((data ?? []).filter(row => !!row.location || row.latitude != null || row.longitude != null).map(row=>row.id)))
    })
    return () => { active = false }
  }, [visible.map(c=>c.conversationId).join("|")])

  const grouped = useMemo(() => {
    const map = new Map<string,MessageConversation[]>()
    visible.forEach(conversation => {
      const key = conversation.itemId || conversation.itemName
      const current = map.get(key) ?? []
      current.push(conversation)
      map.set(key,current)
    })
    return Array.from(map.entries()).sort((a,b)=>new Date(b[1][0].latestMessageAt).getTime()-new Date(a[1][0].latestMessageAt).getTime())
  }, [visible])

  const hideConversation = moveToTrash
  if (selected) return <OwnerConversation conversation={selected} item={selectedItem} onBack={() => setSelectedConversationId(null)} onReturned={() => setSelectedConversationId(null)} isDark={isDark} />

  return <div style={S.page}>
    <div style={S.frame}>
      <header style={{ position: "sticky", top: 0, zIndex: 30, minHeight: "64px", padding: "calc(12px + env(safe-area-inset-top)) 24px 10px", display: "flex", flexDirection: "row", alignItems: "center", backgroundColor: isDark ? "rgba(16, 16, 19, 0.92)" : "rgba(242, 244, 246, 0.92)", backdropFilter: "blur(12px)", boxSizing: "border-box" }}>
        <div style={{ display: "flex", flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
          <div style={{ display: "flex", flexDirection: "row", alignItems: "baseline", minWidth: 0 }}>
            <h1 style={{ margin: 0, fontSize: "21px", fontWeight: 800, color: isDark ? "#F4F4F6" : "#191F28", letterSpacing: "-0.02em", lineHeight: 1.3 }}>메시지</h1>
            {unreadCount>0 && <span style={{ fontSize: 18, fontWeight: 800, color: C.blue, marginLeft: 6, fontVariantNumeric: "tabular-nums" }}>{unreadCount>99 ? "99+" : unreadCount}</span>}
          </div>
          <Segmented isDark={isDark} value={viewMode} onChange={setViewMode} options={[["grouped","물건별 묶음"],["timeline","전체 시간순"]]} />
        </div>
      </header>
      <div style={{ padding:"6px 20px 0", display:"flex", flexDirection:"row", alignItems:"center", gap:7, boxSizing:"border-box" }}>
        {([["all","전체"],["unread","안 읽음"],["trash",`휴지통${trashed.length ? " "+trashed.length : ""}`]] as Array<[Filter,string]>).map(([key,label])=><button key={key} type="button" aria-pressed={filter===key} onClick={()=>setFilter(key)} style={{ ...S.reset, padding:"7px 13px", borderRadius:9999, backgroundColor:filter===key ? C.ink : C.white, color:filter===key ? C.white : C.muted, fontSize:12, fontWeight:filter===key ? 700 : 500 }}>{label}</button>)}
      </div>
      <section style={{ padding:"8px 20px 24px" }}>
        {filter === "trash" && <div style={{ marginBottom:12, padding:"12px 13px", borderRadius:14, backgroundColor:"#FFFFFF", display:"flex", flexDirection:"row", alignItems:"center", gap:10 }}>
          <span style={{ flex:1, fontSize:12.5, lineHeight:1.5, color:"#6B7684" }}>휴지통으로 이동된 대화는 30일 후 자동으로 삭제돼요.</span>
          <div style={{ display:"flex", flexDirection:"row", alignItems:"center", gap:10, flexShrink:0 }}>
            <button type="button" onClick={restoreAll} disabled={trashed.length===0} style={{ ...S.reset, padding:"7px 10px", borderRadius:8, backgroundColor:trashed.length ? "#E8F3FF" : "#F2F4F6", color:trashed.length ? C.blue : C.subtle, fontSize:12, fontWeight:700, whiteSpace:"nowrap" }}>전체 복원</button>
            {trashed.length>0 && <button type="button" onClick={()=>void permanentlyDeleteAll()} style={{ ...S.reset, padding:0, background:"transparent", color:"#F04452", fontSize:"13px", fontWeight:600, whiteSpace:"nowrap" }}>휴지통 비우기</button>}
          </div>
        </div>}
        {filter !== "trash" && isError ? <div style={{ backgroundColor:C.white, borderRadius:22, padding:28, textAlign:"center" }}>
          <p style={{ margin:0, fontSize:13, color:C.muted }}>메시지를 불러오지 못했습니다.</p>
          <button type="button" onClick={()=>void refetch()} style={{ ...S.reset, marginTop:12, padding:"9px 15px", borderRadius:10, backgroundColor:C.ink, color:C.white, fontSize:13 }}>다시 시도</button>
        </div> : filter !== "trash" && isLoading && showSkeleton ? <div aria-label="메시지 불러오는 중" style={{ backgroundColor:isDark?"#1C1C22":C.white, borderRadius:22, overflow:"hidden" }}><style>{`@keyframes safetagShimmer{0%{background-position:100% 0}100%{background-position:-100% 0}}`}</style>{[0,1,2,3].map(i=><div key={i} style={{padding:"14px 16px",display:"flex",flexDirection:"row",alignItems:"center",gap:14,borderBottom:i===3?"none":isDark?"1px solid #26262E":"1px solid #F2F4F6"}}><span style={{width:48,height:48,borderRadius:16,background:isDark?"linear-gradient(90deg,#1C1C22,#26262E,#1C1C22)":"linear-gradient(90deg,#EAECEF,#F4F5F7,#EAECEF)",backgroundSize:"200% 100%",animation:"safetagShimmer 1.35s ease-in-out infinite"}}/><span style={{flex:1,display:"flex",flexDirection:"column",gap:9}}><span style={{display:"block",width:"55%",height:13,borderRadius:6,background:isDark?"linear-gradient(90deg,#1C1C22,#26262E,#1C1C22)":"linear-gradient(90deg,#EAECEF,#F4F5F7,#EAECEF)",backgroundSize:"200% 100%",animation:"safetagShimmer 1.35s ease-in-out infinite"}}/><span style={{display:"block",width:"82%",height:11,borderRadius:6,background:isDark?"linear-gradient(90deg,#1C1C22,#26262E,#1C1C22)":"linear-gradient(90deg,#EAECEF,#F4F5F7,#EAECEF)",backgroundSize:"200% 100%",animation:"safetagShimmer 1.35s ease-in-out infinite"}}/></span></div>)}</div> : filter !== "trash" && isLoading ? <div style={{height:0}} aria-hidden="true"/>
        : listed.length===0 ? <div style={{ backgroundColor:C.white, borderRadius:22, padding:"56px 24px", textAlign:"center", display:"flex", flexDirection:"column", alignItems:"center", boxSizing:"border-box" }}>
          <div style={{ width:54, height:54, borderRadius:18, backgroundColor:C.page, display:"flex", alignItems:"center", justifyContent:"center", color:C.subtle, marginBottom:16 }}><MessageCircle style={{ width:26, height:26 }}/></div>
          <strong style={{ fontSize:16, fontWeight:700, color:C.ink }}>{filter==="trash" ? "휴지통이 비어 있어요" : filter==="unread" ? "읽지 않은 메시지가 없어요" : "아직 도착한 습득 메시지가 없어요"}</strong>
          {filter!=="trash" && <p style={{ margin:"6px 0 0", fontSize:13, lineHeight:1.55, color:C.subtle }}>{filter==="unread" ? "모든 대화를 확인했습니다." : "누군가 내 소지품의 QR을 스캔해 연락을 남기면 이곳에서 바로 대화할 수 있어요"}</p>}
          {filter!=="trash" && <button type="button" onClick={()=>setFilter("all")} style={{...S.reset,marginTop:12,padding:"8px 16px",minHeight:36,borderRadius:10,backgroundColor:"#EDF4FF",color:"#3182F6",fontSize:"13.5px",fontWeight:700}}>필터 초기화</button>}
        </div> : filter==="trash" ? (() => {
          const map = new Map<string,MessageConversation[]>()
          trashed.forEach(conversation => { const key=conversation.itemId || conversation.itemName; map.set(key,[...(map.get(key) ?? []),conversation]) })
          return Array.from(map.entries()).map(([key,group])=><TrashGroupedCard key={key} group={group} item={itemById.get(group[0].itemId)} onOpen={setSelectedConversationId} onRestore={restoreConversation} onDelete={id=>void permanentlyDeleteConversation(id)} isDark={isDark}/>)
        })() : viewMode==="grouped" ? grouped.map(([key,group])=><GroupedItemCard key={key} group={group} item={itemById.get(group[0].itemId)} expanded={expandedGroups[key] ?? false} hasLocation={id=>locationIds.has(id)} onToggle={()=>setExpandedGroups(current=>({...current,[key]:!(current[key] ?? false)}))} onOpen={setSelectedConversationId} onHide={hideConversation}/>)
        : <div style={{ backgroundColor:C.white, borderRadius:22, overflow:"hidden" }}>
          {visible.map((conversation,index)=><ConversationRow key={conversation.conversationId} conversation={conversation} item={itemById.get(conversation.itemId)} isLast={index===visible.length-1} hasLocation={locationIds.has(conversation.conversationId)} onClick={()=>setSelectedConversationId(conversation.conversationId)} onHide={()=>hideConversation(conversation.conversationId)}/>)}
        </div>}
      </section>
    </div>
    {toastMessage && <div role="status" aria-live="polite" style={{ position:"fixed", bottom:"84px", left:"50%", transform:"translateX(-50%)", zIndex:9999, backgroundColor:"rgba(25, 31, 40, 0.92)", color:"#FFFFFF", padding:"10px 18px", borderRadius:"9999px", fontSize:"13.5px", fontWeight:600, boxShadow:"0 4px 16px rgba(0,0,0,0.18)", whiteSpace:"nowrap" }}><span>{toastMessage.text}</span></div>}

    <MobileNav />
  </div>
}
