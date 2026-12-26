import { useEffect, useMemo, useRef, useState } from "react"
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

const C = { page: "var(--background)", ink: "var(--foreground)", muted: "var(--muted-foreground)", subtle: "var(--muted-foreground)", blue: "#3182F6", red: "#F04452", green: "#12B76A", line: "var(--border)", white: "var(--card)" }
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
  return <Icon aria-hidden="true"  strokeWidth={1.8}  className="block shrink-0"/>
}
function ItemImage({ item, size = 48, round = false }: { item?: Item; size?: number; round?: boolean }) {
  const [failed, setFailed] = useState(false)
  return <span  className="flex items-center justify-center text-[$1] overflow-hidden shrink-0">
    {item?.imageUrl && !failed ? <img src={item.imageUrl} alt="" onError={() => setFailed(true)} loading="lazy"   className="block w-full"/> : <CategoryIcon category={item?.category ?? "other"} size={round ? 17 : 21} />}
  </span>
}
function Segmented({ value, onChange, options, isDark }: { value: string; onChange: (value: any) => void; options: Array<[string,string]>; isDark: boolean }) {
  return <div role="group"  className="inline-flex flex-row items-center box-border">
    {options.map(([key,label]) => <button key={key} type="button" aria-pressed={value===key} onClick={() => onChange(key)}  className="font-bold">{label}</button>)}
  </div>
}
function UnreadBadge({ count }: { count: number }) {
  if (count <= 0) return null
  return <span  className="flex items-center justify-center font-bold shrink-0 box-border">{count > 99 ? "99+" : count}</span>
}
function ConversationRow({ conversation, item, isLast, hasLocation, onClick, editMode, selected, onSelect, isDark }: { conversation: MessageConversation; item?: Item; isLast: boolean; hasLocation: boolean; onClick: () => void; editMode:boolean; selected:boolean; onSelect:()=>void; isDark:boolean }) {
  const unread = conversation.unreadCount > 0
  return <div  className="flex flex-row items-center w-full p-4 gap-3.5 box-border">
    {editMode && <input type="checkbox" aria-label="대화 선택" checked={selected} onChange={onSelect}  className="shrink-0"/>}
    <button type="button" onClick={()=>editMode?onSelect():onClick()}  className="flex flex-row items-center gap-3.5">
      <span  className="flex items-center justify-center text-[$1] rounded-[16px] overflow-hidden shrink-0"><ItemImage item={item} size={44}/></span>
      <span  className="block">
        <span  className="flex flex-row items-center justify-between gap-2">
          <span  className="text-[15px] font-semibold whitespace-nowrap overflow-hidden">{conversation.itemName}</span>
          <span  className="shrink-0">{timeAgo(conversation.latestMessageAt)}</span>
        </span>
        <span  className="flex flex-row items-center">
          <span  className="text-sm whitespace-nowrap overflow-hidden">{conversation.latestMessage}</span>
          {hasLocation && <span  className="bg-[$1] font-bold shrink-0">위치 첨부</span>}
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
  return <div  className="rounded-[20px] overflow-hidden">
    <button type="button" onClick={onToggle} aria-expanded={expanded}  className="flex flex-row items-center justify-between w-full gap-3 box-border">
      <span  className="flex flex-row items-center gap-3">
        <ItemImage item={item} size={46}/>
        <span  className="flex flex-col">
          <span  className="text-base font-bold whitespace-nowrap overflow-hidden">{latest.itemName}</span>
          <span  className="text-[13px]">{"습득 제보 " + group.length + "건 · 최근 " + timeAgo(latest.latestMessageAt)}</span>
        </span>
      </span>
      <span  className="flex flex-row items-center shrink-0">
        <UnreadBadge count={unreadSum}/>
        <ChevronRight aria-hidden="true" size={18} color="#B0B8C1"   className="shrink-0"/>
      </span>
    </button>
    {expanded && <>{visibleGroup.map((conversation,index)=><div key={conversation.conversationId}  className="flex flex-row items-center p-4 box-border">
      {editMode && <input aria-label={"발견자 제보 "+formatFinderDate(conversation.latestMessageAt)+" 선택"} type="checkbox" checked={selectedIds.includes(conversation.conversationId)} onChange={()=>onSelect(conversation.conversationId)}  className="shrink-0"/>}
      <button type="button" onClick={()=>!editMode&&onOpen(conversation.conversationId)}  className="flex flex-row items-center">
        <span  className="flex items-center justify-center bg-[$1] text-[$1] shrink-0">{hasLocation(conversation.conversationId)?<MapPin size={18}/>:<MessageCircle size={18}/>}</span>
        <span  className="flex flex-col">
          <span  className="flex items-center">
            <span  className="text-[13px] font-bold whitespace-nowrap">{"발견자 제보 · "+formatFinderDate(conversation.latestMessageAt)}</span>
            {hasLocation(conversation.conversationId)&&<span  className="text-[$1] whitespace-nowrap">· 위치 공유됨</span>}
          </span>
          <span  className="text-[13px] whitespace-nowrap overflow-hidden">{conversation.latestMessage}</span>
        </span>
      </button>
      <span  className="flex flex-col shrink-0">
        
        <span  className="flex flex-col gap-2 shrink-0"><span  className="whitespace-nowrap">{timeAgo(conversation.latestMessageAt)}</span>{conversation.unreadCount>0&&<span aria-label="읽지 않은 메시지"  className="bg-[$1]"/>}</span>
      </span>
    </div>)}    {group.length>4 && <button type="button" onClick={()=>setShowAllReports(value=>!value)}  className="w-full text-[$1]">{showAllReports?"이전 제보 접기":`이전 제보 ${group.length-4}건 더보기`}</button>}
    </>}
  </div>
}

function TrashGroupedCard({ group, item, onOpen, onRestore, onDelete, isDark }: { group: MessageConversation[]; item?: Item; onOpen:(id:string)=>void; onRestore:(id:string)=>void; onDelete:(id:string)=>void; isDark:boolean }) {
  const latest = group[0]
  return <div  className="rounded-[22px] overflow-hidden">
    <div  className="flex flex-row items-center gap-3">
      <ItemImage item={item} size={44}/>
      <span >
        <span  className="block text-[15px] font-bold whitespace-nowrap overflow-hidden">{latest.itemName}</span>
        <span  className="block">습득 제보 {group.length}건 · 최근 {timeAgo(latest.latestMessageAt)}</span>
      </span>
    </div>
    {group.map((conversation,index)=><div key={conversation.conversationId}  className="flex flex-row items-center bg-[$1]">
      <button type="button" onClick={()=>onOpen(conversation.conversationId)}  className="flex flex-col">
        <span  className="text-[$1] text-[13px] font-bold">발견자 제보 · {formatFinderDate(conversation.latestMessageAt)}</span>
        <span  className="text-[13px] whitespace-nowrap overflow-hidden">{conversation.latestMessage}</span>
      </button>
      <div  className="flex flex-row items-center shrink-0">
        <button type="button" onClick={()=>onRestore(conversation.conversationId)}  className="font-semibold">복원</button>
        <button type="button" onClick={()=>onDelete(conversation.conversationId)}  className="bg-[$1] text-[$1] font-bold">이 기기에서 숨기기</button>
      </div>
    </div>)}
  </div>
}

function LocationEventGroup({ events, isDark }: { events: LocationScanEvent[]; isDark: boolean }) {
  const [expanded, setExpanded] = useState(false)
  const latest = events[events.length - 1]
  return <section  className="rounded-[16px] overflow-hidden">
    <button type="button" aria-expanded={expanded} onClick={() => setExpanded(value => !value)}  className="flex items-center justify-between w-full gap-3">
      <span ><strong  className="block text-[13px]">방문 위치가 {events.length}회 업데이트되었어요</strong><span  className="block text-[$1]">최근 {timeAgo(latest.createdAt)}</span></span>
      <span  className="text-[$1] font-bold shrink-0">{expanded ? "접기 ∧" : "펼치기 ∨"}</span>
    </button>
    {expanded && <div >{events.slice().reverse().map(event => <div key={event.id} ><div >{event.location?.trim() || "위치 주소를 확인할 수 없어요"}</div><div  className="text-[$1]">{timeLabel(event.createdAt)}</div><a href={"https://www.google.com/maps?q=" + event.latitude + "," + event.longitude} target="_blank" rel="noopener noreferrer"  className="text-[$1] font-bold">지도에서 보기</a></div>)}</div>}
  </section>
}
function MessageBubble({ message, previousMessage, isDark }: { message: TimelineEntry; previousMessage?: TimelineEntry; isDark:boolean }) {
  if(isLocationEvent(message)) return <div  className="overflow-hidden box-border">
    <div  className="overflow-hidden relative">
      <div  className="bg-[$1] text-[$1]"><MapPin /></div>
    </div>
    <div >
      <div  className="text-sm font-bold">발견 위치가 공유되었어요</div>
      <div  className="text-[$1]">{message.location?.trim() || "위도 "+message.latitude.toFixed(4)+", 경도 "+message.longitude.toFixed(4)}</div>
    </div>
    <a href={"https://www.google.com/maps?q="+message.latitude+","+message.longitude} target="_blank" rel="noopener noreferrer"  className="block text-[$1] text-[13px] font-bold text-center">지도에서 위치 보기 &gt;</a>
  </div>
  const mine = message.senderType === "owner"
  const sameSender = previousMessage && !isLocationEvent(previousMessage) && previousMessage.senderType === message.senderType
  return <div  className="flex flex-row w-full">
    <div  className="flex flex-row">
      {mine && <span  className="flex items-center whitespace-nowrap shrink-0">{new Date(message.createdAt).toLocaleTimeString("ko-KR",{hour:"numeric",minute:"2-digit"})}<CheckCheck   className="block"/></span>}
      <div  className="flex flex-col">
        
        <div  className="text-sm">{message.message}</div>
      </div>
      {!mine && <span  className="whitespace-nowrap shrink-0">{new Date(message.createdAt).toLocaleTimeString("ko-KR",{hour:"numeric",minute:"2-digit"})}</span>}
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
  return <div   className="flex flex-col w-full min-h-dvh overflow-hidden box-border">
    <header  className="flex flex-row items-center justify-between gap-2 box-border">
      <div  className="flex flex-row items-center gap-2">
        <button type="button" onClick={onBack} aria-label="메시지 목록으로"  className="flex items-center justify-center shrink-0"><ArrowLeft  /></button>
        <ItemImage item={item} size={32} round />
        <span  className="flex flex-col">
          <span  className="text-base font-bold whitespace-nowrap overflow-hidden">{conversation.itemName}</span>
          <span >{item?.status === "recovered" ? "반환 완료됨" : "익명 보호 중"}</span>
        </span>
      </div>
      <div  className="flex items-center shrink-0">
        <button type="button" onClick={() => setConfirmReturn(true)} disabled={updateStatus.isPending || item?.status === "recovered"}  className="font-bold whitespace-nowrap">{item?.status === "recovered" ? "반환 완료됨" : "반환 완료"}</button>
        <button type="button" aria-label="대화 메뉴" onClick={()=>setMenuOpen(value=>!value)}  className="flex items-center justify-center"><MoreVertical /></button>
      </div>
    </header>

    <div  className="flex items-center shrink-0"><ItemImage item={item} size={34}/><div ><div  className="text-[13px] whitespace-nowrap overflow-hidden">{conversation.itemName}</div><div >{item?.status==="lost"?"분실 중":item?.status==="recovered"?"반환 완료됨":"보호 중"}</div></div></div><main aria-label="메시지 대화 내용" ref={messageScrollRef}  className="box-border">
      <div  className="flex justify-center"><span  className="text-center">QR 스캔을 통해 습득자와의 익명 대화가 시작되었어요</span></div>
      {isLoading ? <div aria-label="대화 내용 불러오는 중"  className="flex flex-col gap-3.5"><style>{`@keyframes safetagMessageShimmer{0%{background-position:100% 0}100%{background-position:-100% 0}}@media(prefers-reduced-motion:reduce){.safetag-message-shimmer{animation:none!important}}`}</style>{["72%","66%","55%"].map((width,index)=><span key={width} className="safetag-message-shimmer rounded-[20px]"  />)}</div>
      : isError && timeline.length === 0 ? <ErrorDiagnosticView error={messagesError} onRetry={() => window.location.reload()} />
      : timeline.length === 0 ? <div  className="flex flex-col items-center justify-center gap-2 text-center"><MessageCircle  /><strong  className="text-sm">아직 메시지가 없습니다.</strong><span >습득자에게 첫 메시지를 보내보세요.</span></div>
      : <div  className="flex flex-col">{groupedTimeline.map((entry,index) => Array.isArray(entry) ? <LocationEventGroup key={entry[0].id} events={entry} isDark={isDark}/> : <div key={entry.id}><MessageBubble message={entry} previousMessage={index>0 && !Array.isArray(groupedTimeline[index-1]) ? groupedTimeline[index-1] as TimelineEntry : undefined} isDark={isDark}/></div>)}</div>}
    </main>
    <div  className="shrink-0">
      {item?.status === "recovered" ? <div role="status"  className="p-4 text-[13px] text-center">반환 완료된 대화입니다. 메시지 전송이 잠겨 있습니다.</div> : <>
      <div aria-label="빠른 답변"  className="flex gap-2">
        {QUICK_REPLIES.map(reply => <button key={reply} type="button" onClick={() => setDraft(reply)}  className="text-[13px] whitespace-nowrap shrink-0">{reply}</button>)}
      </div>
      <div  className="flex flex-row items-center gap-2 box-border">
        <input value={draft} maxLength={500} onChange={event => setDraft(event.target.value)} onFocus={event=>event.currentTarget.scrollIntoView({block:"center",behavior:"smooth"})} onKeyDown={event => { if(event.key==="Enter" && !event.nativeEvent.isComposing) void handleSend() }} placeholder="메시지를 입력하세요" aria-label="메시지 입력" disabled={send.isPending || sending}   className="text-base box-border"/>
        {send.isError && <button type="button" onClick={() => void handleSend()} disabled={!draft.trim() || sending}  className="font-bold whitespace-nowrap">[재전송]</button>}
        <button type="button" aria-label="메시지 전송" disabled={!draft.trim() || send.isPending || sending} onClick={() => void handleSend()}  className="flex items-center justify-center shrink-0"><Send  /></button>
      </div>
      </>}
    </div>
    {menuOpen && <div role="presentation" onClick={()=>setMenuOpen(false)} >
      <div role="menu" onClick={event=>event.stopPropagation()} >
        <button type="button" role="menuitem" onClick={()=>{setReportOpen(true);setMenuOpen(false)}}  className="flex items-center w-full text-sm"><Flag />신고하기</button>
        <button type="button" role="menuitem" onClick={()=>void handleBlock()} disabled={actionBusy}  className="flex items-center w-full text-sm"><Ban />이 대화 차단하기</button>
      </div>
    </div>}
    {reportOpen && <div role="presentation" onClick={()=>setReportOpen(false)}  className="flex items-center justify-center box-border">
      <div role="dialog" aria-modal="true" aria-labelledby="report-title" onClick={event=>event.stopPropagation()}  className="w-full rounded-[20px] box-border">
        <h2 id="report-title"  className="font-bold">대화 신고하기</h2>
        <p  className="text-[13px]">신고 사유를 선택해 주세요.</p>
        <div  className="gap-2">{["부적절한 메시지 또는 행동","사기 또는 금전 요구","개인정보 노출 또는 악용","기타 안전 문제"].map(reason=><label key={reason}  className="flex items-center w-full gap-3 text-sm box-border"><input type="radio" name="report-reason" value={reason} checked={reportReason===reason} onChange={()=>setReportReason(reason)}  className="shrink-0"/><span >{reason}</span></label>)}</div>
        <div  className="flex gap-2">
          <button type="button" onClick={()=>setReportOpen(false)}  className="text-[13px] font-semibold">취소</button>
          <button type="button" onClick={()=>void handleReport()} disabled={actionBusy}  className="text-[$1] text-[13px] font-bold">{actionBusy?"접수 중":"신고 접수"}</button>
        </div>
      </div>
    </div>}
    {confirmReturn && <div role="presentation" onClick={() => setConfirmReturn(false)}  className="flex items-center justify-center box-border">
      <div role="dialog" aria-modal="true" aria-labelledby="return-title" onClick={event => event.stopPropagation()}  className="w-full rounded-[22px] box-border">
        <h2 id="return-title"  className="font-bold">반환 완료 처리</h2>
        <p  className="text-[13px]">물건을 돌려받았나요? 상태를 ‘보호 중’으로 변경합니다.</p>
        <div  className="flex flex-row gap-2">
          <button type="button" onClick={() => setConfirmReturn(false)}  className="text-[13px] font-semibold">취소</button>
          <button type="button" onClick={() => void handleReturn()} disabled={updateStatus.isPending}  className="text-[13px] font-bold">완료 처리</button>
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

  return <div   className="min-h-dvh w-full bg-[#F2F4F6] text-[#191F28] pb-24">
    <div  className="mx-auto w-full max-w-[480px]">
      <header  className="flex flex-row items-center justify-between w-full box-border">
        <div  className="flex flex-row">
          <h1  className="font-bold">메시지</h1>
          {unreadCount>0 && <span  className="font-bold">{unreadCount>99?"99+":unreadCount}</span>}
        </div>
        <button type="button" onClick={()=>{setEditMode(value=>!value);setBulkSelectedIds([])}}  className="font-semibold">{editMode?"취소":"편집"}</button>
      </header>
      <div aria-label="메시지 필터"  className="flex items-center whitespace-nowrap box-border">
        {([
          ["all","전체"],
          ["unread","안 읽음"],
          ["grouped","물건별 보기"],
          ["trash",`휴지통${trashed.length ? " "+trashed.length : ""}`],
        ] as Array<[string,string]>).map(([key,label])=>{
          const active=key==="grouped"?filter!=="trash"&&viewMode==="grouped":key==="all"?filter==="all"&&viewMode==="timeline":filter===key;
          return <button key={key} type="button" aria-pressed={active} onClick={()=>{if(key==="grouped"){setFilter("all");setViewMode("grouped")}else if(key==="all"){setFilter("all");setViewMode("timeline")}else{setFilter(key as Filter)}}}  className="text-[13px] shrink-0">{label}</button>
        })}
      </div>
      {editMode && <div  className="flex items-center justify-between gap-2 box-border"><span >선택한 대화를 한 번에 정리합니다 · {bulkSelectedIds.length}개 선택</span><button type="button" disabled={!bulkSelectedIds.length} onClick={()=>{bulkSelectedIds.forEach(moveToTrash);setBulkSelectedIds([]);setEditMode(false)}}  className="text-[$1] font-bold">선택 정리</button></div>}
      <section  className="box-border">
        {filter === "trash" && <div  className="flex flex-row items-center bg-[$1]">
          <span  className="text-[$1] text-[13px]">휴지통 항목은 30일 후 이 기기에서 자동 정리돼요. 서버 기록은 유지됩니다.</span>
          <div  className="flex flex-row items-center shrink-0">
            <button type="button" onClick={restoreAll} disabled={trashed.length===0}  className="font-bold whitespace-nowrap">전체 복원</button>
            {trashed.length>0 && <button type="button" onClick={()=>void permanentlyDeleteAll()}  className="text-[$1] font-semibold whitespace-nowrap">휴지통 비우기</button>}
          </div>
        </div>}
        {filter !== "trash" && isError ? <ErrorDiagnosticView error={conversationsError} onRetry={() => void refetch()} /> : filter !== "trash" && isLoading && showSkeleton ? <div aria-label="메시지 불러오는 중"  className="rounded-[20px] overflow-hidden"><style>{`@keyframes safetagShimmer{0%{background-position:100% 0}100%{background-position:-100% 0}}`}</style>{[0,1,2,3].map(i=><div key={i}  className="flex flex-row items-center gap-3.5"><span  className="rounded-[16px]"/><span  className="flex flex-col"><span  className="block"/><span  className="block"/></span></div>)}</div> : filter !== "trash" && isLoading ? <div  aria-hidden="true"/>
        : listed.length===0 ? <div  className="flex flex-col items-center rounded-[22px] text-center box-border">
          <div  className="flex items-center justify-center"><MessageCircle /></div>
          <strong  className="text-base font-bold">{filter==="trash" ? "휴지통이 비어 있어요" : filter==="unread" ? "읽지 않은 메시지가 없어요" : "아직 도착한 습득 메시지가 없어요"}</strong>
          {filter!=="trash" && <p  className="text-[13px]">{filter==="unread" ? "모든 대화를 확인했습니다." : "누군가 내 소지품의 QR을 스캔해 연락을 남기면 이곳에서 바로 대화할 수 있어요"}</p>}
          {filter!=="trash" && <button type="button" onClick={()=>setFilter("all")}  className="bg-[$1] text-[$1] font-bold">필터 초기화</button>}
        </div> : filter==="trash" ? (() => {
          const map = new Map<string,MessageConversation[]>()
          trashed.forEach(conversation => { const key=conversation.itemId || conversation.itemName; map.set(key,[...(map.get(key) ?? []),conversation]) })
          return Array.from(map.entries()).map(([key,group])=><TrashGroupedCard key={key} group={group} item={itemById.get(group[0].itemId)} onOpen={setSelectedConversationId} onRestore={restoreConversation} onDelete={id=>void permanentlyDeleteConversation(id)} isDark={isDark}/>)
        })() : viewMode==="grouped" ? grouped.map(([key,group])=><GroupedItemCard key={key} group={group} item={itemById.get(group[0].itemId)} expanded={expandedGroups[key] ?? false} hasLocation={id=>locationIds.has(id)} onToggle={()=>setExpandedGroups(current=>({...current,[key]:!(current[key] ?? false)}))} onOpen={setSelectedConversationId} isDark={isDark} editMode={editMode} selectedIds={bulkSelectedIds} onSelect={id=>setBulkSelectedIds(current=>current.includes(id)?current.filter(value=>value!==id):[...current,id])}/>)
        : <div  className="rounded-[22px] overflow-hidden">
          {visible.map((conversation,index)=><ConversationRow key={conversation.conversationId} conversation={conversation} item={itemById.get(conversation.itemId)} isLast={index===visible.length-1} hasLocation={locationIds.has(conversation.conversationId)} onClick={()=>setSelectedConversationId(conversation.conversationId)} editMode={editMode} selected={bulkSelectedIds.includes(conversation.conversationId)} onSelect={()=>setBulkSelectedIds(current=>current.includes(conversation.conversationId)?current.filter(value=>value!==conversation.conversationId):[...current,conversation.conversationId])} isDark={isDark}/>)}
        </div>}
      </section>
    </div>
    {toastMessage && <div role="status" aria-live="polite"  className="text-[$1] font-semibold whitespace-nowrap"><span>{toastMessage.text}</span></div>}

    <MobileNav />
  </div>
}
