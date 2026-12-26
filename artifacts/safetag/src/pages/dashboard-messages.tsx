import { useEffect, useMemo, useRef, useState } from "react"
import "@/styleseed-toss-tokens.css"
import { useTheme } from "next-themes"
import { MobileNav } from "@/components/layout/mobile-nav"
import {
  ArrowLeft, BriefcaseBusiness, CheckCheck, MoreVertical, Flag, Ban, ChevronRight,
  Headphones, KeyRound, Laptop, MapPin, MessageCircle, Package, Send,
  Smartphone, Watch, Wallet,
} from "lucide-react"
import { useItems, useOwnerMessageConversations, useOwnerMessages, useSendOwnerMessage, useMarkOwnerConversationRead, useUpdateItemStatus } from "@/hooks/use-items"
import { useToast } from "@/hooks/use-toast"
import { supabase } from "@/lib/supabase"
import { MAX_MESSAGE_LENGTH } from "@/lib/messages"
import { ErrorDiagnosticView } from "@/components/error-diagnostic-view"
import { formatRelativeTime } from "@/lib/format-utils"
import type { Item, Message, MessageConversation } from "@/types"

const C = { page: "var(--background)", ink: "var(--foreground)", muted: "var(--muted-foreground)", subtle: "var(--muted-foreground)", blue: "var(--st-brand)", red: "var(--st-danger)", green: "var(--st-success)", line: "var(--border)", white: "var(--card)" }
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
  return <span style={{ width: size, height: size, borderRadius: round ? 9999 : 16, backgroundColor: C.page, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, overflow: "hidden", color: "var(--st-muted)" }}>
    {item?.imageUrl && !failed ? <img src={item.imageUrl} alt="" onError={() => setFailed(true)} loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} /> : <CategoryIcon category={item?.category ?? "other"} size={round ? 17 : 21} />}
  </span>
}
function Segmented({ value, onChange, options, isDark }: { value: string; onChange: (value: any) => void; options: Array<[string,string]>; isDark: boolean }) {
  return <div role="group" style={{ display: "inline-flex", flexDirection: "row", alignItems:"center", minHeight:44, boxSizing:"border-box", backgroundColor: isDark ? "var(--st-card)" : "#E2E5E9", padding: "3px", borderRadius: "10px", gap: "2px" }}>
    {options.map(([key,label]) => <button key={key} type="button" aria-pressed={value===key} onClick={() => onChange(key)} style={value===key?{backgroundColor:isDark?"#3A3A46":"#FFFFFF",color:isDark?"#FFFFFF":"var(--st-foreground)",fontWeight:700,fontSize: "12px",padding:"6px 9px",minHeight: "44px",borderRadius:"8px",border:"none",boxShadow:"0 1px 3px rgba(0, 0, 0, 0.16)",cursor:"pointer",transition:"all 0.18s ease"}:{backgroundColor:"transparent",color:isDark?"var(--st-muted)":"var(--st-muted)",fontWeight:500,fontSize: "12px",padding:"6px 9px",minHeight: "44px",borderRadius:"8px",border:"none",cursor:"pointer"}}>{label}</button>)}
  </div>
}
function UnreadBadge({ count }: { count: number }) {
  if (count <= 0) return null
  return <span style={{ minWidth: 20, height: 20, padding: "0 6px", borderRadius: 9999, backgroundColor: C.red, color: C.white, fontSize:12, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, boxSizing: "border-box" }}>{count > 99 ? "99+" : count}</span>
}
function ConversationRow({ conversation, item, isLast, hasLocation, onClick, editMode, selected, onSelect, isDark }: { conversation: MessageConversation; item?: Item; isLast: boolean; hasLocation: boolean; onClick: () => void; editMode:boolean; selected:boolean; onSelect:()=>void; isDark:boolean }) {
  const unread = conversation.unreadCount > 0
  return <div style={{ width: "100%", padding: "16px", display: "flex", flexDirection: "row", alignItems: "center", gap: 14, borderBottom: isLast ? "none" : "1px solid var(--st-page)", backgroundColor: unread ? "#F8FBFF" : C.white, boxSizing: "border-box" }}>
    {editMode && <input type="checkbox" aria-label="대화 선택" checked={selected} onChange={onSelect} style={{width:17,height:17,accentColor:"var(--st-brand)",flexShrink:0}}/>}
    <button type="button" onClick={()=>editMode?onSelect():onClick()} style={{ ...S.reset, flex: 1, minWidth: 0, display: "flex", flexDirection: "row", alignItems: "center", gap: 14, textAlign: "left", backgroundColor: "transparent" }}>
      <span style={{width:44,height:44,borderRadius:16,backgroundColor:isDark?"#203B5B":"var(--st-brand-tint)",color:"var(--st-brand)",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,overflow:"hidden"}}><ItemImage item={item} size={44}/></span>
      <span style={{ flex: 1, minWidth: 0, display: "block" }}>
        <span style={{ display: "flex", flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, minWidth: 0 }}>
          <span style={{ fontSize: 15.5, fontWeight: 600, color: isDark ? "var(--st-foreground)" : "var(--st-foreground)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 }}>{conversation.itemName}</span>
          <span style={{ fontSize: 12, color: C.subtle, flexShrink: 0 }}>{timeAgo(conversation.latestMessageAt)}</span>
        </span>
        <span style={{ marginTop: 6, display: "flex", flexDirection: "row", alignItems: "center", gap: 7, minWidth: 0 }}>
          <span style={{ fontSize: 14, lineHeight: 1.4, color: unread ? C.ink : C.muted, fontWeight: unread ? 600 : 400, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", minWidth: 0, flex: 1 }}>{conversation.latestMessage}</span>
          {hasLocation && <span style={{ fontSize:12, fontWeight: 700, color: C.blue, backgroundColor: "var(--st-brand-tint)", padding: "3px 6px", borderRadius: 6, flexShrink: 0 }}>위치 첨부</span>}
        </span>
      </span>
    </button>
    <UnreadBadge count={conversation.unreadCount}/>
  </div>
}
function formatFinderDate(value: string) { const date = new Date(value); const pad = (part: number) => String(part).padStart(2, "0"); return `${date.getFullYear()}.${pad(date.getMonth()+1)}.${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}` }
function GroupedItemCard({ group, item, expanded, hasLocation, onToggle, onOpen, isDark, editMode, selectedIds, onSelect }: { group: MessageConversation[]; item?: Item; expanded: boolean; hasLocation: (id:string)=>boolean; onToggle:()=>void; onOpen:(id:string)=>void; isDark:boolean; editMode:boolean; selectedIds:string[]; onSelect:(id:string)=>void }) {
  const [showAllReports,setShowAllReports] = useState(false)
  const visibleGroup = showAllReports ? group : group.slice(0,4)
  const unreadSum = group.reduce((sum,c)=>sum+c.unreadCount,0)
  const latest = group[0]
  return <div style={{ backgroundColor: isDark ? "var(--st-card)" : "#FFFFFF", borderRadius: 20, marginBottom: 14, overflow: "hidden" }}>
    <button type="button" onClick={onToggle} aria-expanded={expanded} style={{ ...S.reset, width: "100%", padding: "14px 16px", display: "flex", flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, backgroundColor: isDark ? "var(--st-card)" : "#FFFFFF", textAlign: "left", boxSizing: "border-box" }}>
      <span style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: 12, minWidth: 0, flex: 1 }}>
        <ItemImage item={item} size={46}/>
        <span style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
          <span style={{ fontSize: 16, fontWeight: 700, color: C.ink, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{latest.itemName}</span>
          <span style={{ fontSize:13, color: C.muted, marginTop: 3 }}>{"습득 제보 " + group.length + "건 · 최근 " + timeAgo(latest.latestMessageAt)}</span>
        </span>
      </span>
      <span style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: 10, flexShrink: 0 }}>
        <UnreadBadge count={unreadSum}/>
        <ChevronRight aria-hidden="true" size={18} color="#B0B8C1" style={{ transform: expanded ? "rotate(90deg)" : "rotate(0deg)", transition: "transform 0.2s cubic-bezier(0.22, 1, 0.36, 1)", flexShrink: 0 }} />
      </span>
    </button>
    {expanded && <>{visibleGroup.map((conversation,index)=><div key={conversation.conversationId} style={{padding:"16px",backgroundColor:isDark?"var(--st-card)":"#FFFFFF",borderTop:"1px solid "+(isDark?"var(--st-border)":"var(--st-page)"),display:"flex",flexDirection:"row",alignItems:"center",gap:11,boxSizing:"border-box"}}>
      {editMode && <input aria-label={"발견자 제보 "+formatFinderDate(conversation.latestMessageAt)+" 선택"} type="checkbox" checked={selectedIds.includes(conversation.conversationId)} onChange={()=>onSelect(conversation.conversationId)} style={{width:17,height:17,accentColor:"var(--st-brand)",flexShrink:0}}/>}
      <button type="button" onClick={()=>!editMode&&onOpen(conversation.conversationId)} style={{...S.reset,flex:1,minWidth:0,display:"flex",flexDirection:"row",alignItems:"center",gap:11,textAlign:"left",backgroundColor:"transparent"}}>
        <span style={{width:42,height:42,borderRadius:"9999px",backgroundColor:"#EDF4FF",color:"var(--st-brand)",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>{hasLocation(conversation.conversationId)?<MapPin size={18}/>:<MessageCircle size={18}/>}</span>
        <span style={{display:"flex",flexDirection:"column",gap:4,minWidth:0,flex:1}}>
          <span style={{display:"flex",alignItems:"center",gap:5,minWidth:0}}>
            <span style={{fontSize:13.5,fontWeight:750,color:isDark?"var(--st-foreground)":"var(--st-foreground)",whiteSpace:"nowrap"}}>{"발견자 제보 · "+formatFinderDate(conversation.latestMessageAt)}</span>
            {hasLocation(conversation.conversationId)&&<span style={{fontSize:12,fontWeight:650,color:"var(--st-brand)",whiteSpace:"nowrap"}}>· 위치 공유됨</span>}
          </span>
          <span style={{fontSize:13,color:isDark?"var(--st-muted)":"var(--st-muted)",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{conversation.latestMessage}</span>
        </span>
      </button>
      <span style={{display:"flex",flexDirection:"column",alignItems:"flex-end",gap:7,flexShrink:0}}>
        
        <span style={{display:"flex",flexDirection:"column",alignItems:"flex-end",gap:8,flexShrink:0}}><span style={{fontSize:11,color:isDark?"var(--st-muted)":"var(--st-muted)",whiteSpace:"nowrap"}}>{timeAgo(conversation.latestMessageAt)}</span>{conversation.unreadCount>0&&<span aria-label="읽지 않은 메시지" style={{width:8,height:8,borderRadius:9999,backgroundColor:"var(--st-brand)"}}/>}</span>
      </span>
    </div>)}    {group.length>4 && <button type="button" onClick={()=>setShowAllReports(value=>!value)} style={{...S.reset,width:"100%",padding:"13px 12px",minHeight:44,marginTop:4,borderTop:"1px solid "+(isDark?"var(--st-border)":"#E9EDF1"),fontSize:"13px",fontWeight:650,color:"var(--st-brand)",backgroundColor:isDark?"var(--st-card)":"#FAFBFC"}}>{showAllReports?"이전 제보 접기":`이전 제보 ${group.length-4}건 더보기`}</button>}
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
    {group.map((conversation,index)=><div key={conversation.conversationId} style={{ padding:"12px 16px 12px 22px", borderTop:"1px solid var(--st-page)", display:"flex", flexDirection:"row", alignItems:"center", gap:9, backgroundColor:"#F8FAFC" }}>
      <button type="button" onClick={()=>onOpen(conversation.conversationId)} style={{ ...S.reset, flex:1, minWidth:0, textAlign:"left", background:"transparent", display:"flex", flexDirection:"column", gap:4 }}>
        <span style={{ fontSize:13, fontWeight:700, color:"var(--st-foreground)" }}>발견자 제보 · {formatFinderDate(conversation.latestMessageAt)}</span>
        <span style={{ fontSize:13, color:C.muted, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{conversation.latestMessage}</span>
      </button>
      <div style={{ display:"flex", flexDirection:"row", alignItems:"center", gap:6, flexShrink:0 }}>
        <button type="button" onClick={()=>onRestore(conversation.conversationId)} style={{ ...S.reset, padding:"6px 11px", borderRadius:"8px", backgroundColor:isDark?"var(--st-card)":"var(--st-page)", color:isDark?"var(--st-foreground)":"var(--st-foreground)", fontSize:"12.5px", fontWeight:600, border:"none", cursor:"pointer" }}>복원</button>
        <button type="button" onClick={()=>onDelete(conversation.conversationId)} style={{ ...S.reset, padding:"6px 11px", borderRadius:"8px", backgroundColor:"var(--st-danger-tint)", color:"var(--st-danger)", fontSize:"12.5px", fontWeight:700, border:"none", cursor:"pointer" }}>이 기기에서 숨기기</button>
      </div>
    </div>)}
  </div>
}

function LocationEventGroup({ events, isDark }: { events: LocationScanEvent[]; isDark: boolean }) {
  const [expanded, setExpanded] = useState(false)
  const latest = events[events.length - 1]
  return <section style={{ width: "min(100%, 360px)", alignSelf: "flex-start", marginTop: 10, border: "1px solid " + (isDark ? "var(--st-border)" : "var(--st-border)"), borderRadius: 16, background: isDark ? "var(--st-card)" : "#FFFFFF", overflow: "hidden" }}>
    <button type="button" aria-expanded={expanded} onClick={() => setExpanded(value => !value)} style={{ ...S.reset, width: "100%", padding: "13px 15px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, color: isDark ? "var(--st-foreground)" : "var(--st-foreground)", textAlign: "left" }}>
      <span style={{ minWidth: 0 }}><strong style={{ display: "block", fontSize: 13.5 }}>방문 위치가 {events.length}회 업데이트되었어요</strong><span style={{ display: "block", marginTop: 4, color: "var(--st-muted)", fontSize: 11.5 }}>최근 {timeAgo(latest.createdAt)}</span></span>
      <span style={{ flexShrink: 0, color: "var(--st-brand)", fontSize: 12, fontWeight: 700 }}>{expanded ? "접기 ∧" : "펼치기 ∨"}</span>
    </button>
    {expanded && <div style={{ borderTop: "1px solid " + (isDark ? "var(--st-border)" : "var(--st-page)") }}>{events.slice().reverse().map(event => <div key={event.id} style={{ padding: "10px 15px", borderBottom: "1px solid " + (isDark ? "var(--st-border)" : "var(--st-page)") }}><div style={{ fontSize: 12, fontWeight: 650, color: isDark ? "var(--st-foreground)" : "var(--st-foreground)" }}>{event.location?.trim() || "위치 주소를 확인할 수 없어요"}</div><div style={{ marginTop: 3, fontSize:12, color: "var(--st-muted)" }}>{timeLabel(event.createdAt)}</div><a href={"https://www.google.com/maps?q=" + event.latitude + "," + event.longitude} target="_blank" rel="noopener noreferrer" style={{ display: "inline-block", marginTop: 5, color: "var(--st-brand)", fontSize:12, fontWeight: 700, textDecoration: "none" }}>지도에서 보기</a></div>)}</div>}
  </section>
}
function MessageBubble({ message, previousMessage, isDark }: { message: TimelineEntry; previousMessage?: TimelineEntry; isDark:boolean }) {
  if(isLocationEvent(message)) return <div style={{width:236,maxWidth:"85%",borderRadius:18,overflow:"hidden",border:"1px solid "+(isDark?"var(--st-border)":"var(--st-border)"),backgroundColor:isDark?"var(--st-card)":"#FFFFFF",alignSelf:"flex-start",marginTop:8,boxSizing:"border-box"}}>
    <div style={{height:96,position:"relative",display:"grid",placeItems:"center",overflow:"hidden",backgroundColor:isDark?"#202B32":"#EAF4F0",backgroundImage:"linear-gradient(90deg, transparent 47%, "+(isDark?"#34444A":"#D2E5DE")+" 48%, "+(isDark?"#34444A":"#D2E5DE")+" 51%, transparent 52%),linear-gradient(0deg, transparent 47%, "+(isDark?"#34444A":"#D2E5DE")+" 48%, "+(isDark?"#34444A":"#D2E5DE")+" 51%, transparent 52%)",backgroundSize:"32px 32px"}}>
      <div style={{width:44,height:44,borderRadius:18,display:"grid",placeItems:"center",backgroundColor:"var(--st-brand)",color:"#FFFFFF",boxShadow:"0 0 0 8px rgba(49,130,246,.16)"}}><MapPin style={{width:20,height:20}}/></div>
    </div>
    <div style={{padding:"12px 14px"}}>
      <div style={{fontSize:14,fontWeight:700,color:isDark?"var(--st-foreground)":"var(--st-foreground)"}}>발견 위치가 공유되었어요</div>
      <div style={{marginTop:3,fontSize:12,color:"var(--st-muted)",lineHeight:1.45}}>{message.location?.trim() || "위도 "+message.latitude.toFixed(4)+", 경도 "+message.longitude.toFixed(4)}</div>
    </div>
    <a href={"https://www.google.com/maps?q="+message.latitude+","+message.longitude} target="_blank" rel="noopener noreferrer" style={{display:"block",borderTop:"1px solid "+(isDark?"var(--st-border)":"var(--st-page)"),padding:11,textAlign:"center",fontSize:13.5,fontWeight:700,color:"var(--st-brand)",textDecoration:"none"}}>지도에서 위치 보기 &gt;</a>
  </div>
  const mine = message.senderType === "owner"
  const sameSender = previousMessage && !isLocationEvent(previousMessage) && previousMessage.senderType === message.senderType
  return <div style={{ width: "100%", display: "flex", flexDirection: "row", justifyContent: mine ? "flex-end" : "flex-start", marginTop: sameSender ? 4 : 14 }}>
    <div style={{ maxWidth: "78%", display: "flex", flexDirection: "row", alignItems: "flex-end", gap: 6 }}>
      {mine && <span style={{ fontSize:12, color: C.subtle, marginBottom: 2, flexShrink: 0, whiteSpace: "nowrap", display: "flex", alignItems: "center", gap: 3 }}>{new Date(message.createdAt).toLocaleTimeString("ko-KR",{hour:"numeric",minute:"2-digit"})}<CheckCheck style={{ width: 13, height: 13, display: "block" }} /></span>}
      <div style={{ minWidth: 0, display: "flex", flexDirection: "column", alignItems: mine ? "flex-end" : "flex-start", gap: 3 }}>
        
        <div style={{ backgroundColor: mine ? C.blue : C.white, color: mine ? C.white : C.ink, boxShadow: mine ? "none" : "0 1px 2px rgba(0,0,0,0.04)", borderRadius: mine ? "18px 18px 4px 18px" : "18px 18px 18px 4px", padding: "11px 15px", fontSize: 14.5, lineHeight: 1.45, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{message.message}</div>
      </div>
      {!mine && <span style={{ fontSize:12, color: C.subtle, marginBottom: 2, flexShrink: 0, whiteSpace: "nowrap" }}>{new Date(message.createdAt).toLocaleTimeString("ko-KR",{hour:"numeric",minute:"2-digit"})}</span>}
    </div>
  </div>
}
function OwnerConversation({ conversation, item, onBack, onReturned, onBlocked, isDark }: { conversation: MessageConversation; item?: Item; onBack: () => void; onReturned: () => void; onBlocked: () => void; isDark: boolean }) {
  const { toast } = useToast()
  const { data: messages = [], isLoading, isError, error: messagesError } = useOwnerMessages(conversation.conversationId)
  const send = useSendOwnerMessage(conversation.conversationId)
  const markRead = useMarkOwnerConversationRead()
  const updateStatus = useUpdateItemStatus()
  const [draft, setDraft] = useState("")
  const [locationEvents,setLocationEvents]=useState<LocationScanEvent[]>([])
  const [confirmReturn, setConfirmReturn] = useState(false)
  const [sending, setSending] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [reportOpen, setReportOpen] = useState(false)
  const [reportReason, setReportReason] = useState("부적절한 메시지 또는 행동")
  const [actionBusy, setActionBusy] = useState(false)
  const messageScrollRef = useRef<HTMLElement | null>(null)
  const timeline=useMemo<TimelineEntry[]>(()=>[...messages,...locationEvents].sort((a,b)=>new Date(a.createdAt).getTime()-new Date(b.createdAt).getTime()),[messages,locationEvents])
  const groupedTimeline = useMemo<Array<TimelineEntry | LocationScanEvent[]>>(() => { const result: Array<TimelineEntry | LocationScanEvent[]> = []; for (let index = 0; index < timeline.length;) { const entry = timeline[index]; if (isLocationEvent(entry)) { const group: LocationScanEvent[] = [entry]; index += 1; while (index < timeline.length && isLocationEvent(timeline[index])) { group.push(timeline[index] as LocationScanEvent); index += 1; } result.push(group); } else { result.push(entry); index += 1; } } return result; }, [timeline])
  const latestMessageId = timeline[timeline.length-1]?.id

  useEffect(() => {
    void markRead.mutate(conversation.conversationId)
  }, [conversation.conversationId])
  useEffect(() => {
    let active=true
    setLocationEvents([])
    const loadScanLocations=async()=>{
      const {data,error}=await supabase.from("scans").select("id,location,latitude,longitude,accuracy,created_at").eq("id",conversation.conversationId).not("latitude","is",null).not("longitude","is",null).order("created_at",{ascending:true})
      if(!active)return
      if(error){console.error("[SafeTag] Failed to load item location scan events",error);return}
      setLocationEvents((data??[]).map(row=>({id:"scan-location-"+row.id,createdAt:row.created_at,latitude:Number(row.latitude),longitude:Number(row.longitude),accuracy:row.accuracy==null?null:Number(row.accuracy),location:row.location??null,eventType:"location" as const})).filter(row=>Number.isFinite(row.latitude)&&Number.isFinite(row.longitude)))
    }
    void loadScanLocations()
    const channel=supabase.channel("owner-scan-locations-"+conversation.conversationId)
      .on("postgres_changes",{event:"*",schema:"public",table:"scans",filter:"id=eq."+conversation.conversationId},()=>{void loadScanLocations()})
      .subscribe()
    return()=>{active=false;void supabase.removeChannel(channel)}
  },[conversation.conversationId])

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
  const handleReport = async () => {
    if (actionBusy) return
    setActionBusy(true)
    try {
      const { error } = await supabase.rpc("submit_conversation_report", {
        p_conversation_id: conversation.conversationId,
        p_reason: reportReason,
      })
      if (error) throw error
      toast({ title: "신고가 접수되었습니다.", description: "검토 후 필요한 조치를 진행하겠습니다." })
      setReportOpen(false)
      setMenuOpen(false)
    } catch (error) {
      toast({ title: "신고 접수에 실패했습니다.", description: error instanceof Error ? error.message : "잠시 후 다시 시도해주세요.", variant: "destructive" })
    } finally { setActionBusy(false) }
  }
  const handleBlock = async () => {
    if (actionBusy || !window.confirm("이 대화를 차단할까요? 차단하면 습득자는 더 이상 메시지를 보낼 수 없습니다.")) return
    setActionBusy(true)
    try {
      const { error } = await supabase.rpc("block_owner_scan_conversation", {
        p_conversation_id: conversation.conversationId,
      })
      if (error) throw error
      toast({ title: "대화가 차단되었습니다." })
      setMenuOpen(false)
      onBlocked()
    } catch (error) {
      toast({ title: "대화 차단에 실패했습니다.", description: error instanceof Error ? error.message : "잠시 후 다시 시도해주세요.", variant: "destructive" })
    } finally { setActionBusy(false) }
  }
  const handleReturn = async () => {
    if (returnLockRef.current || updateStatus.isPending) return
    if (!item) { toast({ title: "물품 정보를 찾을 수 없습니다.", variant: "destructive" }); return }
    returnLockRef.current = true
    try {
      await updateStatus.mutateAsync({ id: item.id, status: "recovered" })
      toast({ title: "반환 완료", description: "물품 상태를 보호 중으로 변경했습니다." })
      setConfirmReturn(false)
      onReturned()
    } catch (error) { toast({ title: "반환 처리에 실패했습니다.", description: error instanceof Error ? error.message : "잠시 후 다시 시도해주세요.", variant: "destructive" }) }
    finally { returnLockRef.current = false }
  }
  return <div className="st-owner-chat" style={{ width: "100%", height: "100dvh", minHeight: "100dvh", maxWidth: 480, margin: "0 auto", backgroundColor: C.white, display: "flex", flexDirection: "column", boxSizing: "border-box", overflow: "hidden", fontFamily: "Pretendard Variable, Pretendard, Inter, sans-serif" }}>
    <header style={{ height: 58, minHeight: 58, padding: "0 16px", backgroundColor: isDark ? "var(--st-page)" : C.white, borderBottom: "1px solid var(--st-page)", display: "flex", flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, boxSizing: "border-box" }}>
      <div style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: 8, minWidth: 0, flex: 1 }}>
        <button type="button" onClick={onBack} aria-label="메시지 목록으로" style={{ ...S.reset, width: 32, height: 36, backgroundColor: "transparent", display: "flex", alignItems: "center", justifyContent: "center", color: C.ink, flexShrink: 0 }}><ArrowLeft style={{ width: 21, height: 21 }} /></button>
        <ItemImage item={item} size={32} round />
        <span style={{ display: "flex", flexDirection: "column", minWidth: 0, gap: 2 }}>
          <span style={{ fontSize: 16, fontWeight: 700, color: isDark ? "var(--st-foreground)" : C.ink, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{conversation.itemName}</span>
          <span style={{ fontSize: 12, color: item?.status === "recovered" ? C.muted : C.green }}>{item?.status === "recovered" ? "반환 완료됨" : "익명 보호 중"}</span>
        </span>
      </div>
      <div style={{display:"flex",alignItems:"center",gap:6,flexShrink:0}}>
        <button type="button" onClick={() => setConfirmReturn(true)} disabled={updateStatus.isPending || item?.status === "recovered"} style={{ ...S.reset, minHeight:44, padding: "7px 12px", border: "1px solid "+C.blue, borderRadius: 8, backgroundColor: "transparent", color: C.blue, fontSize: 12, fontWeight: 700, whiteSpace: "nowrap", opacity: item?.status === "recovered" ? .55 : 1 }}>{item?.status === "recovered" ? "반환 완료됨" : "반환 완료"}</button>
        <button type="button" aria-label="대화 메뉴" onClick={()=>setMenuOpen(value=>!value)} style={{...S.reset,width:34,height:34,borderRadius:9999,backgroundColor:isDark?"var(--st-card)":"var(--st-page)",color:C.ink,display:"flex",alignItems:"center",justifyContent:"center"}}><MoreVertical style={{width:19,height:19}}/></button>
      </div>
    </header>

    <div style={{flexShrink:0,display:"flex",alignItems:"center",gap:10,padding:"8px 16px",backgroundColor:isDark?"var(--st-card)":"#FFFFFF",borderBottom:"1px solid "+(isDark?"var(--st-border)":"var(--st-border)")}}><ItemImage item={item} size={34}/><div style={{minWidth:0,flex:1}}><div style={{fontSize:13.5,fontWeight:650,color:isDark?"var(--st-foreground)":"var(--st-foreground)",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{conversation.itemName}</div><div style={{fontSize:11.5,color:isDark?"var(--st-muted)":"var(--st-muted)"}}>{item?.status==="lost"?"분실 중":item?.status==="recovered"?"반환 완료됨":"보호 중"}</div></div></div><main aria-label="메시지 대화 내용" ref={messageScrollRef} style={{ flex: 1, minHeight: 0, overflowY: "auto", overscrollBehavior: "contain", padding: "0 16px 20px", backgroundColor: isDark ? "var(--st-page)" : "var(--st-page)", boxSizing: "border-box" }}>
      <div style={{ display: "flex", justifyContent: "center" }}><span style={{ backgroundColor: isDark?"rgba(71,85,105,.28)":"rgba(226,232,240,.72)", color: isDark?"#CBD5E1":"#475569", fontSize: 12, padding: "5px 13px", borderRadius: 9999, margin: "16px auto", textAlign: "center" }}>QR 스캔을 통해 습득자와의 익명 대화가 시작되었어요</span></div>
      {isLoading ? <div aria-label="대화 내용 불러오는 중" style={{ display: "flex", flexDirection: "column", gap: 14, paddingTop: 12 }}><style>{`@keyframes safetagMessageShimmer{0%{background-position:100% 0}100%{background-position:-100% 0}}@media(prefers-reduced-motion:reduce){.safetag-message-shimmer{animation:none!important}}`}</style>{["72%","66%","55%"].map((width,index)=><span key={width} className="safetag-message-shimmer" style={{ width, height: 54, borderRadius: 20, background: isDark ? "linear-gradient(90deg,var(--st-card) 25%,var(--st-border) 50%,var(--st-card) 75%)" : "linear-gradient(90deg,#EAECEF 25%,#F5F6F8 50%,#EAECEF 75%)", backgroundSize: "200% 100%", animation: "safetagMessageShimmer 1.35s ease-in-out infinite", alignSelf: index === 1 ? "flex-end" : "flex-start" }} />)}</div>
      : isError && timeline.length === 0 ? <ErrorDiagnosticView error={messagesError} onRetry={() => window.location.reload()} />
      : timeline.length === 0 ? <div style={{ height: "100%", minHeight: 220, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", gap: 8, color: C.subtle }}><MessageCircle style={{ width: 30, height: 30 }} /><strong style={{ fontSize: 14, color: C.ink }}>아직 메시지가 없습니다.</strong><span style={{ fontSize: 12 }}>습득자에게 첫 메시지를 보내보세요.</span></div>
      : <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>{groupedTimeline.map((entry,index) => Array.isArray(entry) ? <LocationEventGroup key={entry[0].id} events={entry} isDark={isDark}/> : <div key={entry.id}><MessageBubble message={entry} previousMessage={index>0 && !Array.isArray(groupedTimeline[index-1]) ? groupedTimeline[index-1] as TimelineEntry : undefined} isDark={isDark}/></div>)}</div>}
    </main>
    <div style={{ flexShrink: 0, backgroundColor: C.white, borderTop: "1px solid var(--st-page)" }}>
      {item?.status === "recovered" ? <div role="status" style={{padding:"16px",textAlign:"center",fontSize:13,fontWeight:650,color:C.green,backgroundColor:isDark?"#17251F":"#EFFAF3"}}>반환 완료된 대화입니다. 메시지 전송이 잠겨 있습니다.</div> : <>
      <div aria-label="빠른 답변" style={{ display: "flex", flexWrap: "nowrap", overflowX:"auto", gap: 8, padding: "8px 16px", scrollbarWidth:"none" }}>
        {QUICK_REPLIES.map(reply => <button key={reply} type="button" onClick={() => setDraft(reply)} style={{ ...S.reset, border: "1px solid "+(isDark?"#3A3A46":"var(--st-border)"), borderRadius: 9999, backgroundColor: isDark?"var(--st-card)":"#FFFFFF", color: isDark?"var(--st-border)":"var(--st-foreground)", padding: "7px 14px", fontSize: 13, fontWeight: 550, whiteSpace:"nowrap", flexShrink:0 }}>{reply}</button>)}
      </div>
      <div style={{ padding: "8px 16px calc(10px + env(safe-area-inset-bottom))", backgroundColor: C.white, borderTop: "1px solid var(--st-page)", display: "flex", flexDirection: "row", alignItems: "center", gap: 8, boxSizing: "border-box" }}>
        <input value={draft} maxLength={500} onChange={event => setDraft(event.target.value)} onFocus={event=>event.currentTarget.scrollIntoView({block:"center",behavior:"smooth"})} onKeyDown={event => { if(event.key==="Enter" && !event.nativeEvent.isComposing) void handleSend() }} placeholder="메시지를 입력하세요" aria-label="메시지 입력" disabled={send.isPending || sending} style={{ flex: 1, minWidth: 0, height: 44, borderRadius: 9999, backgroundColor: isDark?"var(--st-card)":"#F1F5F9", padding: "0 16px", fontSize: 16, border: "none", outline: "none", color: C.ink, boxSizing: "border-box" }} />
        {send.isError && <button type="button" onClick={() => void handleSend()} disabled={!draft.trim() || sending} style={{...S.reset,padding:"6px 8px",fontSize:12,fontWeight:700,color:C.red,whiteSpace:"nowrap"}}>[재전송]</button>}
        <button type="button" aria-label="메시지 전송" disabled={!draft.trim() || send.isPending || sending} onClick={() => void handleSend()} style={{ ...S.reset, width: 42, height: 42, borderRadius: 9999, backgroundColor: C.blue, color: C.white, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, opacity: !draft.trim() || send.isPending || sending ? .45 : 1 }}><Send style={{ width: 18, height: 18 }} /></button>
      </div>
      </>}
    </div>
    {menuOpen && <div role="presentation" onClick={()=>setMenuOpen(false)} style={{position:"fixed",inset:0,zIndex:80,backgroundColor:"rgba(0,0,0,.12)"}}>
      <div role="menu" onClick={event=>event.stopPropagation()} style={{position:"absolute",top:"calc(env(safe-area-inset-top) + 62px)",right:"max(16px, calc((100vw - 480px)/2 + 16px))",width:210,padding:6,borderRadius:14,backgroundColor:isDark?"var(--st-card)":"#FFFFFF",boxShadow:"0 8px 28px rgba(0,0,0,.18)"}}>
        <button type="button" role="menuitem" onClick={()=>{setReportOpen(true);setMenuOpen(false)}} style={{...S.reset,width:"100%",padding:"12px",display:"flex",alignItems:"center",gap:9,textAlign:"left",background:"transparent",color:C.ink,fontSize:14}}><Flag style={{width:17,height:17}}/>신고하기</button>
        <button type="button" role="menuitem" onClick={()=>void handleBlock()} disabled={actionBusy} style={{...S.reset,width:"100%",padding:"12px",display:"flex",alignItems:"center",gap:9,textAlign:"left",background:"transparent",color:C.red,fontSize:14}}><Ban style={{width:17,height:17}}/>이 대화 차단하기</button>
      </div>
    </div>}
    {reportOpen && <div role="presentation" onClick={()=>setReportOpen(false)} style={{position:"fixed",inset:0,zIndex:110,backgroundColor:"rgba(25,31,40,.48)",display:"flex",alignItems:"center",justifyContent:"center",padding:24,boxSizing:"border-box"}}>
      <div role="dialog" aria-modal="true" aria-labelledby="report-title" onClick={event=>event.stopPropagation()} style={{width:"100%",maxWidth:380,maxHeight:"min(80dvh,560px)",overflowY:"auto",borderRadius:20,padding:20,backgroundColor:isDark?"var(--st-card)":"#FFFFFF",boxSizing:"border-box"}}>
        <h2 id="report-title" style={{margin:0,fontSize:17,fontWeight:750,color:C.ink}}>대화 신고하기</h2>
        <p style={{margin:"8px 0 14px",fontSize:13,lineHeight:1.55,color:C.muted}}>신고 사유를 선택해 주세요.</p>
        <div style={{display:"grid",gridTemplateColumns:"minmax(0,1fr)",gap:8,marginTop:6}}>{["부적절한 메시지 또는 행동","사기 또는 금전 요구","개인정보 노출 또는 악용","기타 안전 문제"].map(reason=><label key={reason} style={{display:"flex",alignItems:"center",gap:12,minHeight:48,padding:"10px 12px",borderRadius:12,border:"1px solid "+(reportReason===reason?C.blue:(isDark?"#3A3A46":"var(--st-border)")),backgroundColor:reportReason===reason?(isDark?"rgba(49,130,246,.14)":"#F0F6FF"):"transparent",fontSize:14,lineHeight:1.45,color:C.ink,cursor:"pointer",boxSizing:"border-box",width:"100%"}}><input type="radio" name="report-reason" value={reason} checked={reportReason===reason} onChange={()=>setReportReason(reason)} style={{width:18,height:18,margin:0,flexShrink:0,accentColor:C.blue}}/><span style={{minWidth:0,flex:1,overflowWrap:"anywhere"}}>{reason}</span></label>)}</div>
        <div style={{display:"flex",gap:8,marginTop:14}}>
          <button type="button" onClick={()=>setReportOpen(false)} style={{...S.reset,flex:1,height:42,borderRadius:11,backgroundColor:isDark?"var(--st-border)":"var(--st-page)",color:C.ink,fontSize:13,fontWeight:600}}>취소</button>
          <button type="button" onClick={()=>void handleReport()} disabled={actionBusy} style={{...S.reset,flex:1,height:42,borderRadius:11,backgroundColor:C.blue,color:"#FFFFFF",fontSize:13,fontWeight:700,opacity:actionBusy ? 0.6 : 1}}>{actionBusy?"접수 중":"신고 접수"}</button>
        </div>
      </div>
    </div>}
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
  const { data: conversations = [], isLoading, isError, error: conversationsError, refetch } = useOwnerMessageConversations()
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
  const [blockedConversationIds, setBlockedConversationIds] = useState<string[]>([])
  const [editMode, setEditMode] = useState(false)
  const [bulkSelectedIds, setBulkSelectedIds] = useState<string[]>([])
  const sorted = useMemo(() => [...conversations].sort((a,b) => new Date(b.latestMessageAt).getTime()-new Date(a.latestMessageAt).getTime()), [conversations])
  const unreadCount = conversations.reduce((sum, conversation) => sum + conversation.unreadCount, 0)
  const permanentlyDeletedSet = new Set(permanentlyDeletedIds)
  const trashed = sorted.filter(conversation => !permanentlyDeletedSet.has(conversation.conversationId) && trashedConversationIds.includes(conversation.conversationId))
  const visible = sorted.filter(conversation => !blockedConversationIds.includes(conversation.conversationId) && !permanentlyDeletedSet.has(conversation.conversationId) && !trashedConversationIds.includes(conversation.conversationId) && (filter==="all" || (filter==="unread" && conversation.unreadCount>0)))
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
    if (!window.confirm("이 대화를 이 기기에서 숨길까요? 서버에 저장된 메시지 기록은 신고 및 보안 검토를 위해 유지됩니다.")) return
    setPermanentlyDeletedIds(current => current.includes(id) ? current : [...current, id])
    setTrashedRecords(current => current.filter(record => record.id !== id))
    setToastMessage({ id, text:"이 기기에서 숨겼어요" })
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    toastTimerRef.current = setTimeout(() => setToastMessage(null), 1800)
  }
  const permanentlyDeleteAll = async () => {
    if (!trashed.length || !window.confirm("휴지통의 대화를 이 기기에서 모두 숨길까요? 서버에 저장된 메시지 기록은 유지됩니다.")) return
    const ids = trashed.map(conversation => conversation.conversationId)
    setPermanentlyDeletedIds(current => Array.from(new Set([...current, ...ids])))
    setTrashedRecords(current => current.filter(record => !ids.includes(record.id)))
    setToastMessage({ id:"trash-all", text:"이 기기에서 휴지통 대화를 숨겼어요" })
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

  if (selected) return <OwnerConversation conversation={selected} item={selectedItem} onBack={() => setSelectedConversationId(null)} onReturned={() => setSelectedConversationId(null)} onBlocked={() => { setBlockedConversationIds(current => [...new Set([...current, selected.conversationId])]); setTrashedRecords(current => current.some(record => record.id === selected.conversationId) ? current : [...current, {id:selected.conversationId, trashedAt:Date.now()}]); setSelectedConversationId(null) }} isDark={isDark} />

  return <div className="st-messages-page" style={S.page}>
    <div style={S.frame}>
      <header style={{ display:"flex", flexDirection:"row", alignItems:"center", justifyContent:"space-between", height:"56px", padding:"12px 20px 0", width:"100%", boxSizing:"border-box" }}>
        <div style={{ display:"flex", flexDirection:"row", alignItems:"baseline", minWidth:0 }}>
          <h1 style={{ margin:0, fontSize:"24px", fontWeight:800, color:isDark?"var(--st-foreground)":"var(--st-foreground)", letterSpacing:"-0.02em", lineHeight:1.2 }}>메시지</h1>
          {unreadCount>0 && <span style={{ fontSize:18, fontWeight:800, color:C.blue, marginLeft:6, fontVariantNumeric:"tabular-nums" }}>{unreadCount>99?"99+":unreadCount}</span>}
        </div>
        <button type="button" onClick={()=>{setEditMode(value=>!value);setBulkSelectedIds([])}} style={{...S.reset,padding:"7px 9px",borderRadius:9,backgroundColor:editMode?"#EDF4FF":"transparent",color:editMode?C.blue:"var(--st-muted)",fontSize:"14.5px",fontWeight:600}}>{editMode?"취소":"편집"}</button>
      </header>
      <div aria-label="메시지 필터" style={{padding:"8px 20px 12px",display:"flex",alignItems:"center",gap:7,overflowX:"auto",whiteSpace:"nowrap",boxSizing:"border-box",scrollbarWidth:"none"}}>
        {([
          ["all","전체"],
          ["unread","안 읽음"],
          ["grouped","물건별 보기"],
          ["trash",`휴지통${trashed.length ? " "+trashed.length : ""}`],
        ] as Array<[string,string]>).map(([key,label])=>{
          const active=key==="grouped"?filter!=="trash"&&viewMode==="grouped":key==="all"?filter==="all"&&viewMode==="timeline":filter===key;
          return <button key={key} type="button" aria-pressed={active} onClick={()=>{if(key==="grouped"){setFilter("all");setViewMode("grouped")}else if(key==="all"){setFilter("all");setViewMode("timeline")}else{setFilter(key as Filter)}}} style={{...S.reset,minHeight:38,padding:"0 14px",borderRadius:9999,backgroundColor:active?"var(--st-brand)":(isDark?"var(--st-card)":"#FFFFFF"),border:"1px solid "+(active?"var(--st-brand)":(isDark?"#3A3A46":"var(--st-border)")),color:active?"#FFFFFF":(isDark?"#CBD5E1":"#475569"),fontSize:13,fontWeight:active?650:500,flexShrink:0}}>{label}</button>
        })}
      </div>
      {editMode && <div style={{margin:"0 20px 0",padding:"10px 12px",borderRadius:12,backgroundColor:isDark?"var(--st-card)":"#FFFFFF",display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,boxSizing:"border-box"}}><span style={{fontSize:12,color:C.muted}}>선택한 대화를 한 번에 정리합니다 · {bulkSelectedIds.length}개 선택</span><button type="button" disabled={!bulkSelectedIds.length} onClick={()=>{bulkSelectedIds.forEach(moveToTrash);setBulkSelectedIds([]);setEditMode(false)}} style={{...S.reset,padding:"7px 11px",borderRadius:9,backgroundColor:C.blue,color:"#FFFFFF",fontSize:12,fontWeight:700,opacity:bulkSelectedIds.length?1:.45}}>선택 정리</button></div>}
      <section style={{ padding:"0 20px 24px", boxSizing:"border-box" }}>
        {filter === "trash" && <div style={{ marginBottom:12, padding:"12px 13px", borderRadius:14, backgroundColor:"#FFFFFF", display:"flex", flexDirection:"row", alignItems:"center", gap:10 }}>
          <span style={{ flex:1, fontSize:13, lineHeight:1.5, color:"var(--st-muted)" }}>휴지통 항목은 30일 후 이 기기에서 자동 정리돼요. 서버 기록은 유지됩니다.</span>
          <div style={{ display:"flex", flexDirection:"row", alignItems:"center", gap:10, flexShrink:0 }}>
            <button type="button" onClick={restoreAll} disabled={trashed.length===0} style={{ ...S.reset, padding:"7px 10px", borderRadius:8, backgroundColor:trashed.length ? "var(--st-brand-tint)" : "var(--st-page)", color:trashed.length ? C.blue : C.subtle, fontSize:12, fontWeight:700, whiteSpace:"nowrap" }}>전체 복원</button>
            {trashed.length>0 && <button type="button" onClick={()=>void permanentlyDeleteAll()} style={{ ...S.reset, padding:0, background:"transparent", color:"var(--st-danger)", fontSize:"13px", fontWeight:600, whiteSpace:"nowrap" }}>휴지통 비우기</button>}
          </div>
        </div>}
        {filter !== "trash" && isError ? <ErrorDiagnosticView error={conversationsError} onRetry={() => void refetch()} /> : filter !== "trash" && isLoading && showSkeleton ? <div aria-label="메시지 불러오는 중" style={{ backgroundColor:isDark?"var(--st-card)":C.white, borderRadius:20, overflow:"hidden" }}><style>{`@keyframes safetagShimmer{0%{background-position:100% 0}100%{background-position:-100% 0}}`}</style>{[0,1,2,3].map(i=><div key={i} style={{padding:"14px 16px",display:"flex",flexDirection:"row",alignItems:"center",gap:14,borderBottom:i===3?"none":isDark?"1px solid var(--st-border)":"1px solid var(--st-page)"}}><span style={{width:48,height:48,borderRadius:16,background:isDark?"linear-gradient(90deg,var(--st-card) 25%,var(--st-border) 50%,var(--st-card) 75%)":"linear-gradient(90deg,#EAECEF 25%,#F5F6F8 50%,#EAECEF 75%)",backgroundSize:"200% 100%",animation:"safetagShimmer 1.35s ease-in-out infinite"}}/><span style={{flex:1,display:"flex",flexDirection:"column",gap:9}}><span style={{display:"block",width:"55%",height:13,borderRadius:6,background:isDark?"linear-gradient(90deg,var(--st-card) 25%,var(--st-border) 50%,var(--st-card) 75%)":"linear-gradient(90deg,#EAECEF 25%,#F5F6F8 50%,#EAECEF 75%)",backgroundSize:"200% 100%",animation:"safetagShimmer 1.35s ease-in-out infinite"}}/><span style={{display:"block",width:"82%",height:11,borderRadius:6,background:isDark?"linear-gradient(90deg,var(--st-card) 25%,var(--st-border) 50%,var(--st-card) 75%)":"linear-gradient(90deg,#EAECEF 25%,#F5F6F8 50%,#EAECEF 75%)",backgroundSize:"200% 100%",animation:"safetagShimmer 1.35s ease-in-out infinite"}}/></span></div>)}</div> : filter !== "trash" && isLoading ? <div style={{height:0}} aria-hidden="true"/>
        : listed.length===0 ? <div style={{ backgroundColor:C.white, borderRadius:22, padding:"56px 24px", textAlign:"center", display:"flex", flexDirection:"column", alignItems:"center", boxSizing:"border-box" }}>
          <div style={{ width:54, height:54, borderRadius:18, backgroundColor:C.page, display:"flex", alignItems:"center", justifyContent:"center", color:C.subtle, marginBottom:16 }}><MessageCircle style={{ width:26, height:26 }}/></div>
          <strong style={{ fontSize:16, fontWeight:700, color:C.ink }}>{filter==="trash" ? "휴지통이 비어 있어요" : filter==="unread" ? "읽지 않은 메시지가 없어요" : "아직 도착한 습득 메시지가 없어요"}</strong>
          {filter!=="trash" && <p style={{ margin:"6px 0 0", fontSize:13, lineHeight:1.55, color:C.subtle }}>{filter==="unread" ? "모든 대화를 확인했습니다." : "누군가 내 소지품의 QR을 스캔해 연락을 남기면 이곳에서 바로 대화할 수 있어요"}</p>}
          {filter!=="trash" && <button type="button" onClick={()=>setFilter("all")} style={{...S.reset,marginTop:12,padding:"8px 16px",minHeight:44,borderRadius:10,backgroundColor:"#EDF4FF",color:"var(--st-brand)",fontSize:"13.5px",fontWeight:700}}>필터 초기화</button>}
        </div> : filter==="trash" ? (() => {
          const map = new Map<string,MessageConversation[]>()
          trashed.forEach(conversation => { const key=conversation.itemId || conversation.itemName; map.set(key,[...(map.get(key) ?? []),conversation]) })
          return Array.from(map.entries()).map(([key,group])=><TrashGroupedCard key={key} group={group} item={itemById.get(group[0].itemId)} onOpen={setSelectedConversationId} onRestore={restoreConversation} onDelete={id=>void permanentlyDeleteConversation(id)} isDark={isDark}/>)
        })() : viewMode==="grouped" ? grouped.map(([key,group])=><GroupedItemCard key={key} group={group} item={itemById.get(group[0].itemId)} expanded={expandedGroups[key] ?? false} hasLocation={id=>locationIds.has(id)} onToggle={()=>setExpandedGroups(current=>({...current,[key]:!(current[key] ?? false)}))} onOpen={setSelectedConversationId} isDark={isDark} editMode={editMode} selectedIds={bulkSelectedIds} onSelect={id=>setBulkSelectedIds(current=>current.includes(id)?current.filter(value=>value!==id):[...current,id])}/>)
        : <div style={{ backgroundColor:C.white, borderRadius:22, overflow:"hidden" }}>
          {visible.map((conversation,index)=><ConversationRow key={conversation.conversationId} conversation={conversation} item={itemById.get(conversation.itemId)} isLast={index===visible.length-1} hasLocation={locationIds.has(conversation.conversationId)} onClick={()=>setSelectedConversationId(conversation.conversationId)} editMode={editMode} selected={bulkSelectedIds.includes(conversation.conversationId)} onSelect={()=>setBulkSelectedIds(current=>current.includes(conversation.conversationId)?current.filter(value=>value!==conversation.conversationId):[...current,conversation.conversationId])} isDark={isDark}/>)}
        </div>}
      </section>
    </div>
    {toastMessage && <div role="status" aria-live="polite" style={{ position:"fixed", bottom:"84px", left:"50%", transform:"translateX(-50%)", zIndex:9999, backgroundColor:"rgba(25, 31, 40, 0.92)", color:"#FFFFFF", padding:"10px 18px", borderRadius:"9999px", fontSize:"13.5px", fontWeight:600, boxShadow:"0 4px 16px rgba(0,0,0,0.18)", whiteSpace:"nowrap" }}><span>{toastMessage.text}</span></div>}

    <MobileNav />
  </div>
}
