import { useEffect, useState, type CSSProperties } from "react"
import { useTheme } from "next-themes"
import { Link, useLocation } from "wouter"
import { useSearch as useBrowserSearch } from "wouter/use-browser-location"
import { ChevronRight, Tag, QrCode, Pencil, MapPin, UsersRound, X, Search, SlidersHorizontal, type LucideIcon } from "lucide-react"
import { ITEM_CATEGORIES, type ItemStatus } from "@/constants"
import { useItems, useDeleteItem, useUpdateItemStatus, useUpdateItem, useSetQrActive, useOwnerMessageConversations } from "@/hooks/use-items"
import { useMySharedItems } from "@/hooks/use-item-sharing"
import type { Item } from "@/types"
import { ErrorDiagnosticView } from "@/components/error-diagnostic-view"
import { fetchItemQuota, type ItemQuota } from "@/lib/items"
import DashboardEditItemPage from "@/pages/dashboard-edit-item"
import DashboardItemQrPage from "@/pages/dashboard-item-qr"
import DashboardItemScansPage from "@/pages/dashboard-item-scans"
import { EmptyState, ErrorState, ItemThumb, SheetHeader, Skeleton, TabHeader } from "@/components/ui/item-thumb"
import { useLanguage } from "@/lib/language"
import { getItemQuotaLabel } from "@/lib/item-validation"
import { getItemState } from "@/lib/item-state"
import { containsSensitivePaymentInfo } from "@/lib/sensitive-message"
import DashboardEditScanPage from "@/pages/dashboard-edit-scan"

type DisplayItem = Item & {isShared?:boolean;ownerName?:string;ownerEmail?:string}
const colors={page:"#F2F4F6",white:"#FFFFFF",ink:"#191F28",blue:"#3182F6",muted:"#596579",subtle:"#596579",line:"#E5E8EB",red:"#F04438",green:"#00B06B"}
const resetButton:CSSProperties={border:0,cursor:"pointer",fontFamily:"inherit"}
const card:CSSProperties={backgroundColor:colors.white,borderRadius:22,boxShadow:"0 1px 3px rgba(0,0,0,.025)"}
const lostMarker="\n\n[SafeTag 분실 안내] "
function readLostNote(description:string){const index=description.lastIndexOf(lostMarker);return index<0?{base:description,note:""}:{base:description.slice(0,index),note:description.slice(index+lostMarker.length)}}


function ItemRow({item,onOpen,isDark=false}:{item:DisplayItem;onOpen:()=>void;isDark?:boolean}){
 const lost=item.status==="lost";const category=ITEM_CATEGORIES.find(c=>c.value===item.category)?.label??item.category
 return <button type="button" onClick={onOpen} style={{...resetButton,width:"100%",padding:"15px 16px",display:"flex",flexDirection:"row",alignItems:"center",gap:13,backgroundColor:isDark?"#1C1C22":colors.white,textAlign:"left",borderBottom:isDark?"1px solid #26262E":"1px solid #F2F4F6",color:isDark?"#F4F4F6":colors.ink}}>
  <ItemThumb imageUrl={item.imageUrl} category={item.category} size={48} /><span style={{flex:1,minWidth:0}}><strong style={{display:"block",fontSize:15,fontWeight:600,color:isDark?"#F4F4F6":"#1E293B",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{item.name}</strong><span style={{display:"flex",alignItems:"center",gap:6,marginTop:5,fontSize:13,color:isDark?"#8E8E98":colors.subtle}}><span>{category}</span>{(lost||item.status==="recovered")&&<><span>·</span><span style={{color:lost?colors.red:colors.green,fontWeight:700}}>{lost?"분실 중":"반환 완료"}</span></>}{item.isShared&&<span style={{color:colors.blue}}>공동 사용</span>}</span></span><ChevronRight size={18} color="#B0B8C1"/>
 </button>
}
function DetailAction({icon:Icon,label,description,onClick,danger=false,isDark=false}:{icon:LucideIcon;label:string;description?:string;onClick:()=>void;danger?:boolean;isDark?:boolean}){
 return <button type="button" onClick={onClick} style={{...resetButton,width:"100%",padding:"14px 2px",display:"flex",flexDirection:"row",alignItems:"center",gap:13,borderBottom:"1px solid #F2F4F6",backgroundColor:"transparent",color:isDark?"#F4F4F6":colors.ink,textAlign:"left"}}>
  <span style={{width:38,height:38,borderRadius:12,backgroundColor:danger?(isDark?"#3A2025":"#FFF0F1"):(isDark?"#25252D":colors.page),color:danger?colors.red:(isDark?"#F4F4F6":colors.ink),display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><Icon size={18}/></span>
  <span style={{flex:1,minWidth:0}}><strong style={{display:"block",fontSize:14,color:danger?colors.red:colors.ink}}>{label}</strong>{description&&<span style={{display:"block",fontSize:13,color:colors.subtle,marginTop:3}}>{description}</span>}</span><ChevronRight size={18} color="#B0B8C1"/>
 </button>
}
export default function ItemsPage(){
 const {resolvedTheme,theme}=useTheme();const isDark=(resolvedTheme??theme)==="dark";
 const { t } = useLanguage();
 const searchQuery=useBrowserSearch();const [,navigate]=useLocation()
 const {data:items=[],isLoading,isError,error:itemsError,refetch}=useItems()
 const {data:sharedItems=[],isLoading:sharedLoading,isError:sharedError,error:sharedItemsError}=useMySharedItems()
 const {data:conversations=[]}=useOwnerMessageConversations()
 const [showSkeleton,setShowSkeleton]=useState(false)
 useEffect(()=>{if(!isLoading&&!sharedLoading){setShowSkeleton(false);return}const timer=window.setTimeout(()=>setShowSkeleton(true),150);return()=>window.clearTimeout(timer)},[isLoading,sharedLoading])
 const deleteItem=useDeleteItem();const updateStatus=useUpdateItemStatus();const setQrActive=useSetQrActive();const updateItem=useUpdateItem()
 const [statusFilter,setStatusFilter]=useState("all");const [categoryFilter,setCategoryFilter]=useState("all");const [searchText,setSearchText]=useState("");const [sortOrder,setSortOrder]=useState<"latest"|"name">("latest");const [filterSheetOpen,setFilterSheetOpen]=useState(false)
 const [quota,setQuota]=useState<ItemQuota|null>(null);useEffect(()=>{let active=true;fetchItemQuota().then(value=>{if(active)setQuota(value)}).catch(()=>undefined);return()=>{active=false}},[])
 const [selectedId,setSelectedId]=useState<string|null>(null);const [deleteId,setDeleteId]=useState<string|null>(null);const [memoDraft,setMemoDraft]=useState("")
 const [lostConfirmOpen,setLostConfirmOpen]=useState(false);const [promiseEnabled,setPromiseEnabled]=useState(false);const [qrDisableConfirmOpen,setQrDisableConfirmOpen]=useState(false)
 useEffect(()=>{if(!selectedId)return;window.history.pushState({...window.history.state,safetagItemSheet:true},"",window.location.href);const onKeyDown=(event:KeyboardEvent)=>{if(event.key==="Escape"){event.preventDefault();if(window.history.state?.safetagItemSheet)window.history.back();else setSelectedId(null)}};const onPopState=()=>setSelectedId(null);window.addEventListener("keydown",onKeyDown);window.addEventListener("popstate",onPopState);return()=>{window.removeEventListener("keydown",onKeyDown);window.removeEventListener("popstate",onPopState)}},[selectedId])
 const closeSheet=()=>{if(window.history.state?.safetagItemSheet)window.history.back();else setSelectedId(null)}
 const params=new URLSearchParams(searchQuery);const editId=params.get("edit");const itemId=params.get("item");const view=params.get("view")
 const ownItems:DisplayItem[]=items.map(item=>({...item,isShared:false}))
 const shared:DisplayItem[]=sharedItems.map(item=>({id:item.id,name:item.name,description:item.description,category:item.category as Item["category"],brand:item.brand,color:item.color,status:item.status as Item["status"],imageUrl:item.imageUrl,qrToken:item.qrToken,qrActive:item.qrActive,qrDesign:item.qrDesign,createdAt:item.createdAt,updatedAt:item.updatedAt,userId:item.userId,isShared:true,ownerName:item.ownerName,ownerEmail:item.ownerEmail}))
 const displayItems=Array.from(new Map([...ownItems,...shared].map(item=>[item.id,item])).values())
 const selected=displayItems.find(item=>item.id===selectedId)??null
 const reportConversations=conversations.map(conversation=>({itemId:conversation.itemId,latestMessage:conversation.latestMessage}))
 const reportedIds=new Set(displayItems.filter(item=>getItemState(item,[],reportConversations)==="reported").map(item=>item.id))
 const lostCount=displayItems.filter(item=>item.status==="lost").length
 const reportedCount=reportedIds.size
 const selectedNote=selected?readLostNote(selected.description??""):{base:"",note:""}
 useEffect(()=>{setMemoDraft(selectedNote.note)},[selectedId,selected?.description])
 const categoryOptions=[["all","전체"],["bag","가방"],["electronics","전자기기"],["wallet","지갑·카드"],["keys","열쇠·차키"],["sports","스포츠 용품"],["other","기타"]] as const
 const filterItems=(status:string,category:string)=>displayItems.filter(item=>{
  const statusMatch=status==="all"||(status==="lost"?item.status==="lost":status==="reported"?reportedIds.has(item.id):status==="safe"?item.status!=="lost":item.status===status)
  const categoryMatch=category==="all"||(category==="other"?!["bag","electronics","wallet","keys","sports"].includes(item.category):item.category===category)
  const query=searchText.trim().toLocaleLowerCase()
  const categoryName=ITEM_CATEGORIES.find(c=>c.value===item.category)?.label??item.category
  const searchMatch=!query||item.name.toLocaleLowerCase().includes(query)||(item.brand??"").toLocaleLowerCase().includes(query)||categoryName.toLocaleLowerCase().includes(query)
  return statusMatch&&categoryMatch&&searchMatch
 });const filtered=filterItems(statusFilter,categoryFilter).sort((a,b)=>{if(sortOrder==="name")return a.name.localeCompare(b.name,"ko");const rank=(item:DisplayItem)=>item.status==="lost"?0:reportedIds.has(item.id)?1:item.status==="recovered"?2:3;const priority=rank(a)-rank(b);if(priority!==0)return priority;const activityTime=(item:DisplayItem)=>new Date(conversations.find(c=>c.itemId===item.id)?.latestMessageAt??item.updatedAt??item.createdAt).getTime();return activityTime(b)-activityTime(a)});
 const confirmDelete=()=>{if(deleteId){deleteItem.mutate(deleteId);if(selectedId===deleteId)setSelectedId(null);setDeleteId(null)}}
 const memoHasSensitiveData=containsSensitivePaymentInfo(memoDraft)||/(?:01[016789][- ]?\\d{3,4}[- ]?\\d{4}|\\d{2,3}-\\d{3,4}-\\d{4})/.test(memoDraft)
 const saveLostMemo=async()=>{
  if(!selected||selected.isShared)return
  const description=(selectedNote.base+(memoDraft.trim()?lostMarker+memoDraft.trim():"")).trim()
  try{await updateItem.mutateAsync({id:selected.id,name:selected.name,description,category:selected.category,brand:selected.brand,color:selected.color,status:"lost",photo:null})}catch{}
 }
 const toggleLost=()=>{if(!selected||selected.isShared)return;setPromiseEnabled(false);setLostConfirmOpen(true)}
 const confirmLostChange=async()=>{
  if(!selected||selected.isShared)return
  const nextStatus:ItemStatus=selected.status==="lost"?"active":"lost"
  const note=nextStatus==="lost"?[promiseEnabled?"찾아주시면 꼭 사례하겠습니다.":"",memoDraft.trim()].filter(Boolean).join(" "):""
  const description=(selectedNote.base+(note?lostMarker+note:"")).trim()
  try{await updateItem.mutateAsync({id:selected.id,name:selected.name,description,category:selected.category,brand:selected.brand,color:selected.color,status:nextStatus,photo:null});setLostConfirmOpen(false)}
  catch{}
 }
 const toggleQrActive=()=>{if(!selected||selected.isShared)return;if(selected.qrActive)setQrDisableConfirmOpen(true);else setQrActive.mutate({id:selected.id,active:true})}
 const confirmDisableQr=()=>{if(!selected||selected.isShared)return;setQrActive.mutate({id:selected.id,active:false});setQrDisableConfirmOpen(false)}
 if(editId)return <DashboardEditItemPage itemId={editId}/>
 if(itemId&&view==="qr")return <DashboardItemQrPage/>
 if(itemId&&view==="scans")return <DashboardItemScansPage/>
 if(itemId&&view==="scan-edit"&&params.get("scan"))return <DashboardEditScanPage/>
 const selectedCategory=selected?ITEM_CATEGORIES.find(c=>c.value===selected.category)?.label??selected.category:""
 return <div style={{minHeight:"100dvh",backgroundColor:isDark?"#101013":colors.page,color:isDark?"#F4F4F6":colors.ink,fontFamily:"Pretendard Variable, Pretendard, Inter, sans-serif",WebkitFontSmoothing:"antialiased",paddingBottom:"calc(28px + env(safe-area-inset-bottom))",boxSizing:"border-box"}}>
  <div style={{maxWidth:480,width:"100%",margin:"0 auto",boxSizing:"border-box"}}>
   <TabHeader title={t("내 물건")} actions={quota && quota.itemCount >= quota.itemLimit ? <Link href="/qr-order" className="whitespace-nowrap rounded-full bg-primary px-3 py-2 text-xs font-bold text-primary-foreground">{t("스티커로 확장")}</Link> : <span className="whitespace-nowrap text-xs font-semibold text-muted-foreground">{quota ? getItemQuotaLabel(quota.itemCount, quota.itemLimit) : t("불러오는 중...")}</span>} />
   <main style={{padding:"0 20px 30px",width:"100%",boxSizing:"border-box"}}>
    <div style={{padding:"12px 0 16px",width:"100%",boxSizing:"border-box",display:"flex",alignItems:"center",gap:9}}>
     <div style={{flex:1,minWidth:0,height:46,borderRadius:14,backgroundColor:isDark?"#1C1C22":"#FFFFFF",padding:"0 14px",display:"flex",alignItems:"center",boxSizing:"border-box",boxShadow:isDark?"none":"0 1px 3px rgba(0,0,0,0.05)"}}>
      <Search size={17} color="#596579" style={{marginRight:8,flexShrink:0}}/>
      <input type="search" value={searchText} onChange={e=>setSearchText(e.target.value)} placeholder="물건 이름, 브랜드, 카테고리 검색" aria-label="물건 이름, 브랜드, 카테고리 검색" style={{flex:1,minWidth:0,border:"none",backgroundColor:"transparent",fontSize:"16px",outline:"none",color:isDark?"#F4F4F6":"#191F28"}}/>
      {searchText.length>0&&<button type="button" aria-label="검색어 초기화" onClick={()=>setSearchText("")} style={{...resetButton,width:44,height:44,borderRadius:9999,backgroundColor:"#D1D6DB",color:"#FFFFFF",fontSize:13,flexShrink:0}}>✕</button>}
     </div>
     <button type="button" aria-label="필터 및 정렬 열기" aria-expanded={filterSheetOpen} onClick={()=>setFilterSheetOpen(true)} style={{...resetButton,position:"relative",minWidth:76,height:46,padding:"0 12px",borderRadius:14,backgroundColor:isDark?"#1C1C22":"#FFFFFF",color:isDark?"#F4F4F6":"#191F28",display:"inline-flex",alignItems:"center",justifyContent:"center",gap:7,flexShrink:0,boxShadow:isDark?"none":"0 1px 3px rgba(0,0,0,0.05)"}}>
      <SlidersHorizontal size={17}/><span>{t("필터")}</span>{(statusFilter!=="all"||categoryFilter!=="all"||sortOrder!=="latest")&&<span aria-label="필터 적용 중" style={{position:"absolute",top:8,right:8,width:8,height:8,borderRadius:99,backgroundColor:"#3182F6",border:"2px solid "+(isDark?"#1C1C22":"#FFFFFF")}}/>}
     </button>
    </div>
    <div className="mb-3 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="물품 상태 필터">
     {([{value:"all",label:t("전체"),count:displayItems.length},{value:"lost",label:t("분실 중"),count:lostCount},{value:"reported",label:t("제보 있음"),count:reportedCount}] as const).map(option=><button key={option.value} type="button" aria-pressed={statusFilter===option.value} onClick={()=>setStatusFilter(option.value)} className={["min-h-9 shrink-0 rounded-full border px-3 text-xs font-semibold",statusFilter===option.value?"border-primary bg-primary/10 text-primary":"border-border bg-card text-muted-foreground"].join(" ")}>{option.label} {option.count}</button>)}
    </div>
   {sharedError&&<div style={{marginBottom:12}}><ErrorDiagnosticView error={sharedItemsError} onRetry={()=>window.location.reload()} /></div>}
    {isError ? <ErrorState title={itemsError instanceof Error ? itemsError.message : t("불러오지 못했어요")} onRetry={() => void refetch()} />
    : (isLoading || sharedLoading) && showSkeleton ? <div className="space-y-3 rounded-2xl border border-border bg-card p-4">{[0,1,2,3].map(index => <div key={index} className="flex items-center gap-3"><Skeleton width={48} height={48} /><div className="flex-1 space-y-2"><Skeleton width="58%" height={13} /><Skeleton width="82%" height={11} /></div></div>)}</div>
    : (isLoading || sharedLoading) ? <div className="h-0" aria-hidden="true" />
    : filtered.length === 0 ? <EmptyState title={displayItems.length ? t("검색 결과가 없어요") : t("등록된 소지품이 없어요")} description={displayItems.length ? t("검색어나 필터를 변경해 보세요") : t("첫 번째 SafeTag QR 태그를 연결해 보세요")} action={displayItems.length ? <button type="button" onClick={() => { setSearchText(""); setCategoryFilter("all"); setStatusFilter("all") }} className="min-h-11 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground">{t("필터 초기화")}</button> : <Link href="/register" className="inline-flex min-h-11 items-center rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground">{t("소지품 등록하기")}</Link>} />
    : <div style={{...card,backgroundColor:isDark?"#1C1C22":colors.white,border:isDark?"1px solid #26262E":"none",overflow:"hidden"}}>{filtered.map(item=><ItemRow key={(item.isShared?"shared-":"owned-")+item.id} item={item} isDark={isDark} onOpen={()=>setSelectedId(item.id)}/>)}</div>}
   </main>
  </div>
  {filterSheetOpen&&<div role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)setFilterSheetOpen(false)}} style={{position:"fixed",inset:0,zIndex:90,backgroundColor:"rgba(25,31,40,.42)",display:"flex",alignItems:"flex-end",justifyContent:"center",boxSizing:"border-box"}}>
   <section role="dialog" aria-modal="true" aria-label="소지품 필터 및 정렬" style={{width:"100%",maxWidth:520,maxHeight:"88dvh",overflowY:"auto",backgroundColor:isDark?"#17171C":"#FFFFFF",color:isDark?"#F4F4F6":colors.ink,borderRadius:"26px 26px 0 0",padding:"12px 20px calc(20px + env(safe-area-inset-bottom))",boxSizing:"border-box",boxShadow:"0 -8px 32px rgba(0,0,0,.12)"}}>
    <div style={{width:38,height:4,borderRadius:99,backgroundColor:isDark?"#44444D":"#D9DEE3",margin:"0 auto 16px"}}/>
    <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:22}}><strong style={{fontSize:19,fontWeight:800}}>필터 및 정렬</strong><button type="button" onClick={()=>{setStatusFilter("all");setCategoryFilter("all");setSortOrder("latest")}} style={{...resetButton,padding:"7px 10px",borderRadius:9,backgroundColor:"transparent",color:"#3182F6",fontSize:13,fontWeight:700}}>초기화</button></div>
    <div style={{marginBottom:23}}>
     <h3 style={{fontSize:14,fontWeight:750,margin:"0 0 11px"}}>정렬 기준</h3>
     <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:8}}>
      {([{value:"latest",label:"최신 등록순"},{value:"name",label:"이름순"}] as const).map(option=><button key={option.value} type="button" aria-pressed={sortOrder===option.value} onClick={()=>setSortOrder(option.value)} style={{...resetButton,minHeight:44,borderRadius:11,border:sortOrder===option.value?"1px solid #3182F6":"1px solid "+(isDark?"#34343D":"#E5E8EB"),backgroundColor:sortOrder===option.value?(isDark?"#1E3555":"#EAF2FF"):(isDark?"#222229":"#FFFFFF"),color:sortOrder===option.value?"#3182F6":isDark?"#D4D4D8":"#475467",fontSize:13,fontWeight:700}}>{option.label}</button>)}
     </div>
    </div>
    <div style={{marginBottom:23}}>
     <h3 style={{fontSize:14,fontWeight:750,margin:"0 0 11px"}}>보호 상태</h3>
     <div style={{display:"grid",gridTemplateColumns:"repeat(3,minmax(0,1fr))",gap:8}}>
      {([{value:"all",label:"전체"},{value:"safe",label:"등록됨"},{value:"lost",label:"분실 중"},{value:"reported",label:"제보 있음"}] as const).map(option=><button key={option.value} type="button" aria-pressed={statusFilter===option.value} onClick={()=>setStatusFilter(option.value)} style={{...resetButton,minHeight:44,borderRadius:11,border:statusFilter===option.value?"1px solid #3182F6":"1px solid "+(isDark?"#34343D":"#E5E8EB"),backgroundColor:statusFilter===option.value?(isDark?"#1E3555":"#EAF2FF"):(isDark?"#222229":"#FFFFFF"),color:statusFilter===option.value?"#3182F6":isDark?"#D4D4D8":"#475467",fontSize:13,fontWeight:700}}>{option.label}</button>)}
     </div>
    </div>
    <div style={{marginBottom:22}}>
     <h3 style={{fontSize:14,fontWeight:750,margin:"0 0 11px"}}>카테고리</h3>
     <div style={{display:"grid",gridTemplateColumns:"repeat(3,minmax(0,1fr))",gap:8}}>
      {categoryOptions.map(([value,label])=><button key={value} type="button" aria-pressed={categoryFilter===value} onClick={()=>setCategoryFilter(value)} style={{...resetButton,minHeight:44,padding:"0 5px",borderRadius:11,border:categoryFilter===value?"1px solid #3182F6":"1px solid "+(isDark?"#34343D":"#E5E8EB"),backgroundColor:categoryFilter===value?(isDark?"#1E3555":"#EAF2FF"):(isDark?"#222229":"#FFFFFF"),color:categoryFilter===value?"#3182F6":isDark?"#D4D4D8":"#475467",fontSize:13,fontWeight:700}}>{label}</button>)}
     </div>
    </div>
    <button type="button" onClick={()=>setFilterSheetOpen(false)} style={{...resetButton,width:"100%",height:50,borderRadius:14,backgroundColor:"#3182F6",color:"#FFFFFF",fontSize:15,fontWeight:800}}> {filtered.length}개의 소지품 보기</button>
   </section>
  </div>}
  {selected&&<div role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)closeSheet()}} style={{position:"fixed",inset:0,zIndex:80,backgroundColor:"rgba(25,31,40,.38)",display:"flex",alignItems:"flex-end",justifyContent:"center",padding:"16px 12px calc(12px + env(safe-area-inset-bottom))",boxSizing:"border-box"}}>
   <section role="dialog" aria-modal="true" aria-label={selected.name+" 관리"} style={{width:"100%",maxWidth:500,maxHeight:"88dvh",overflowY:"auto",backgroundColor:isDark?"#101013":colors.page,borderRadius:26,padding:"18px 18px 20px",boxSizing:"border-box"}}>
    <SheetHeader title={selected.name} description={selectedCategory} leading={<ItemThumb imageUrl={selected.imageUrl} category={selected.category} size={48} />}><span className="rounded-full bg-muted px-2.5 py-1 text-xs font-semibold text-muted-foreground">{selected.status === "lost" ? t("분실 중") : selected.status === "recovered" ? t("반환 완료") : t("정상")}</span><button type="button" aria-label={t("닫기")} onClick={closeSheet} className="flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-background text-foreground"><X size={18}/></button></SheetHeader>
    <div style={{...card,backgroundColor:isDark?"#1C1C22":colors.white,border:isDark?"1px solid #26262E":"none",padding:16,display:"flex",alignItems:"center",gap:13}}>
     <ItemThumb imageUrl={selected.imageUrl} category={selected.category} size={64}/><div style={{minWidth:0,flex:1}}><strong style={{fontSize:17,display:"block",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{selected.name}</strong><span style={{fontSize:13,color:colors.subtle,display:"block",marginTop:4}}>{selectedCategory}</span><span style={{fontSize:13,fontWeight:700,color:selected.status==="lost"?colors.red:colors.green,display:"block",marginTop:5}}>{selected.status==="lost"?"분실 중":"반환 완료"}</span></div>
    </div>
    {!selected.isShared&&<div style={{...card,backgroundColor:isDark?"#1C1C22":colors.white,border:isDark?"1px solid #26262E":"none",padding:16,marginTop:12}}>
     <button type="button" disabled={updateItem.isPending||updateStatus.isPending} onClick={toggleLost} className="flex min-h-12 w-full items-center justify-center rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground">{selected.status==="lost"?"분실 신고 해제":"분실로 표시"}</button>
     {selected.status==="lost"&&<div style={{marginTop:14}}><label htmlFor="lost-note" style={{fontSize:13,fontWeight:700,display:"block",marginBottom:7}}>습득자에게 보여줄 분실 긴급 메모</label><textarea id="lost-note" value={memoDraft} onChange={e=>setMemoDraft(e.target.value)} maxLength={250} rows={3} placeholder="예: 검정 케이스가 씌워져 있습니다. 발견하시면 연락 부탁드립니다." style={{width:"100%",minHeight:78,boxSizing:"border-box",resize:"vertical",border:0,borderRadius:12,backgroundColor:isDark?"#25252D":colors.page,color:isDark?"#F4F4F6":colors.ink,padding:12,fontFamily:"inherit",fontSize:13,outline:"none"}}/>{memoHasSensitiveData&&<p role="alert" className="mt-2 text-xs text-destructive">전화번호나 금융정보는 공개 메모에 입력하지 마세요.</p>}<button type="button" disabled={updateItem.isPending} onClick={()=>void saveLostMemo()} style={{...resetButton,marginTop:8,padding:"9px 13px",borderRadius:10,backgroundColor:colors.blue,color:colors.white,fontSize:13,fontWeight:700}}>{updateItem.isPending?"저장 중...":"긴급 메모 저장"}</button><p style={{fontSize:13,color:colors.subtle,lineHeight:1.5,margin:"7px 0 0"}}>기존 물건 설명은 유지되며, 긴급 메모는 공개 QR 안내의 설명에 함께 표시됩니다.</p></div>}
    </div>}
    <div style={{...card,backgroundColor:isDark?"#1C1C22":colors.white,border:isDark?"1px solid #26262E":"none",padding:"2px 16px",marginTop:12}}>
     <DetailAction icon={MapPin} label="스캔 기록" description="QR 스캔 내역 확인" onClick={()=>navigate("/items?item="+encodeURIComponent(selected.id)+"&view=scans")} isDark={isDark}/>
     <DetailAction icon={QrCode} label="QR 코드 보기" description="QR 이미지 저장 및 공유" onClick={()=>navigate("/items?item="+encodeURIComponent(selected.id)+"&view=qr")} isDark={isDark}/>
     {!selected.isShared&&<DetailAction icon={Pencil} label="정보 수정" description="이름, 사진, 카테고리 및 설명" onClick={()=>navigate("/items?edit="+encodeURIComponent(selected.id))} isDark={isDark}/>}
    </div>
    {!selected.isShared&&<details className="mt-3 rounded-2xl border border-border bg-card p-4 text-card-foreground"><summary className="cursor-pointer list-none text-sm font-semibold">고급</summary><div className="mt-3 flex items-center justify-between gap-3"><div><strong className="text-sm">QR 스티커 사용</strong><p className="mt-1 text-xs text-muted-foreground">{selected.qrActive?"스티커가 활성화되어 있어요.":"일시 정지된 태그입니다."}</p></div><button type="button" role="switch" aria-checked={selected.qrActive} disabled={setQrActive.isPending} onClick={toggleQrActive} className="min-h-11 rounded-xl border border-border px-3 text-xs font-semibold">{selected.qrActive?"비활성화":"활성화"}</button></div></details>}
    {selected.isShared&&<p style={{fontSize:13,color:colors.subtle,textAlign:"center",margin:"12px 4px 0"}}><UsersRound size={13} style={{verticalAlign:"middle",marginRight:4}}/>공유받은 소지품은 소유자만 수정하거나 삭제할 수 있습니다.</p>}
    <div aria-hidden="true" className="pointer-events-none sticky bottom-[-20px] -mx-[18px] h-6 bg-gradient-to-t from-background to-transparent"/>
   </section>
  </div>}
  {lostConfirmOpen&&selected&&!selected.isShared&&<div role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)setLostConfirmOpen(false)}} className="fixed inset-0 z-[100] flex items-end justify-center bg-black/45"><section role="dialog" aria-modal="true" aria-labelledby="lost-confirm-title" className="w-full max-w-[500px] rounded-t-3xl bg-background p-5 pb-[calc(20px+env(safe-area-inset-bottom))] text-foreground"><div className="mx-auto mb-4 h-1 w-9 rounded-full bg-muted"/><h2 id="lost-confirm-title" className="text-lg font-bold">{selected.status==="lost"?"분실 신고를 해제할까요?":"분실로 표시할까요?"}</h2><p className="mt-2 text-sm text-muted-foreground">습득자 화면에 '주인이 지금 찾고 있어요'가 표시돼요.</p>{selected.status!=="lost"&&<div className="mt-4 space-y-3"><label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" checked={promiseEnabled} onChange={event=>setPromiseEnabled(event.target.checked)} className="h-4 w-4 accent-primary"/>찾아주시면 사례하겠습니다.</label><div><label htmlFor="lost-confirm-note" className="mb-2 block text-sm font-semibold">짧은 안내 메모 (선택)</label><textarea id="lost-confirm-note" value={memoDraft} onChange={event=>setMemoDraft(event.target.value)} maxLength={180} rows={3} className="w-full resize-y rounded-xl border border-border bg-card p-3 text-sm text-foreground" placeholder="물건의 특징이나 반환 방법을 적어주세요." />{memoHasSensitiveData&&<p role="alert" className="mt-2 text-xs text-destructive">전화번호나 금융정보는 공개 메모에 입력하지 마세요.</p>}</div></div>}<div className="mt-5 flex gap-2"><button type="button" onClick={()=>setLostConfirmOpen(false)} className="min-h-12 flex-1 rounded-xl border border-border text-sm font-semibold">취소</button><button type="button" disabled={updateItem.isPending} onClick={()=>void confirmLostChange()} className="min-h-12 flex-1 rounded-xl bg-primary text-sm font-bold text-primary-foreground">{selected.status==="lost"?"분실 해제":"분실로 표시"}</button></div></section></div>}
  {qrDisableConfirmOpen&&selected&&!selected.isShared&&<div role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)setQrDisableConfirmOpen(false)}} className="fixed inset-0 z-[100] flex items-end justify-center bg-black/45"><section role="dialog" aria-modal="true" className="w-full max-w-[500px] rounded-t-3xl bg-background p-5 pb-[calc(20px+env(safe-area-inset-bottom))] text-foreground"><h2 className="text-lg font-bold">QR 스티커를 비활성화할까요?</h2><p className="mt-2 text-sm text-muted-foreground">끄면 습득자에게 '비활성 태그' 화면이 보여요.</p><div className="mt-5 flex gap-2"><button type="button" onClick={()=>setQrDisableConfirmOpen(false)} className="min-h-11 flex-1 rounded-xl border border-border text-sm font-semibold">취소</button><button type="button" onClick={confirmDisableQr} className="min-h-11 flex-1 rounded-xl bg-destructive text-sm font-bold text-destructive-foreground">비활성화</button></div></section></div>}
  </div>}
 </div>
}