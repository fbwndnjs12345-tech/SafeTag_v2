import { useEffect, useState, type CSSProperties } from "react"
import { useTheme } from "next-themes"
import { Link, useLocation } from "wouter"
import { useSearch as useBrowserSearch } from "wouter/use-browser-location"
import { ChevronRight, Briefcase, Smartphone, Wallet, Key, Trophy, Tag, QrCode, Pencil, MapPin, UsersRound, X, Search, ArrowDownUp, SlidersHorizontal, Check, type LucideIcon } from "lucide-react"
import { ITEM_CATEGORIES, type ItemStatus } from "@/constants"
import { useItems, useDeleteItem, useUpdateItemStatus, useUpdateItem, useSetQrActive } from "@/hooks/use-items"
import { useMySharedItems } from "@/hooks/use-item-sharing"
import type { Item } from "@/types"
import { ErrorDiagnosticView } from "@/components/error-diagnostic-view"
import { fetchItemQuota, type ItemQuota } from "@/lib/items"
import DashboardEditItemPage from "@/pages/dashboard-edit-item"
import DashboardItemQrPage from "@/pages/dashboard-item-qr"
import DashboardItemScansPage from "@/pages/dashboard-item-scans"
import DashboardEditScanPage from "@/pages/dashboard-edit-scan"

type DisplayItem = Item & {isShared?:boolean;ownerName?:string;ownerEmail?:string}
const colors={page:"#F2F4F6",white:"#FFFFFF",ink:"#191F28",blue:"#3182F6",muted:"#6B7684",subtle:"#6B7684",line:"#E5E8EB",red:"#F04438",green:"#00B06B"}
const resetButton:CSSProperties={border:0,cursor:"pointer",fontFamily:"inherit"}
const card:CSSProperties={backgroundColor:colors.white,borderRadius:22,boxShadow:"0 1px 3px rgba(0,0,0,.025)"}
const lostMarker="\n\n[SafeTag 분실 안내] "
function readLostNote(description:string){const index=description.lastIndexOf(lostMarker);return index<0?{base:description,note:""}:{base:description.slice(0,index),note:description.slice(index+lostMarker.length)}}
function CategoryGlyph({category,size=20}:{category:string;size?:number}){const value=category.toLowerCase();const Icon=/electronics|phone|tablet/.test(value)?Smartphone:/bag|backpack/.test(value)?Briefcase:/wallet/.test(value)?Wallet:/key/.test(value)?Key:/sports|bicycle/.test(value)?Trophy:Tag;return <Icon size={size}/>}
function ItemPhoto({item,size=44,isDark=false}:{item:DisplayItem;size?:number;isDark?:boolean}){const [failed,setFailed]=useState(false);return <span style={{width:size,height:size,borderRadius:12,backgroundColor:isDark?"#25252D":colors.page,border:isDark?"1px solid #2C2C35":"1px solid #F2F4F6",display:"flex",alignItems:"center",justifyContent:"center",overflow:"hidden",flexShrink:0,color:colors.muted}}>{item.imageUrl&&!failed?<img src={item.imageUrl} alt="" loading="lazy" onError={()=>setFailed(true)} style={{width:"100%",height:"100%",objectFit:"cover"}}/>:<CategoryGlyph category={item.category} size={size*.42}/>}</span>}
function ItemRow({item,onOpen,isDark=false}:{item:DisplayItem;onOpen:()=>void;isDark?:boolean}){
 const lost=item.status==="lost";const category=ITEM_CATEGORIES.find(c=>c.value===item.category)?.label??item.category
 return <button type="button" onClick={onOpen} style={{...resetButton,width:"100%",padding:"15px 16px",display:"flex",flexDirection:"row",alignItems:"center",gap:13,backgroundColor:isDark?"#1C1C22":colors.white,textAlign:"left",borderBottom:isDark?"1px solid #26262E":"1px solid #F2F4F6",color:isDark?"#F4F4F6":colors.ink}}>
  <ItemPhoto item={item} isDark={isDark}/><span style={{flex:1,minWidth:0}}><strong style={{display:"block",fontSize:15,fontWeight:700,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{item.name}</strong><span style={{display:"flex",alignItems:"center",gap:6,marginTop:5,fontSize:12,color:isDark?"#8E8E98":colors.subtle}}><span>{category}</span><span>·</span><span style={{color:lost?colors.red:colors.green,fontWeight:700}}>{lost?"분실 중":item.status==="recovered"?"찾음":"보호 중"}</span>{item.isShared&&<span style={{color:colors.blue}}>공동 사용</span>}</span></span><ChevronRight size={18} color="#B0B8C1"/>
 </button>
}
function DetailAction({icon:Icon,label,description,onClick,danger=false,isDark=false}:{icon:LucideIcon;label:string;description?:string;onClick:()=>void;danger?:boolean;isDark?:boolean}){
 return <button type="button" onClick={onClick} style={{...resetButton,width:"100%",padding:"14px 2px",display:"flex",flexDirection:"row",alignItems:"center",gap:13,borderBottom:"1px solid #F2F4F6",backgroundColor:"transparent",color:isDark?"#F4F4F6":colors.ink,textAlign:"left"}}>
  <span style={{width:38,height:38,borderRadius:12,backgroundColor:danger?(isDark?"#3A2025":"#FFF0F1"):(isDark?"#25252D":colors.page),color:danger?colors.red:(isDark?"#F4F4F6":colors.ink),display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><Icon size={18}/></span>
  <span style={{flex:1,minWidth:0}}><strong style={{display:"block",fontSize:14,color:danger?colors.red:colors.ink}}>{label}</strong>{description&&<span style={{display:"block",fontSize:11.5,color:colors.subtle,marginTop:3}}>{description}</span>}</span><ChevronRight size={18} color="#B0B8C1"/>
 </button>
}
export default function ItemsPage(){
 const {resolvedTheme,theme}=useTheme();const isDark=(resolvedTheme??theme)==="dark";
 const searchQuery=useBrowserSearch();const [,navigate]=useLocation()
 const {data:items=[],isLoading,isError,error:itemsError,refetch}=useItems()
 const {data:sharedItems=[],isLoading:sharedLoading,isError:sharedError,error:sharedItemsError}=useMySharedItems()
 const [showSkeleton,setShowSkeleton]=useState(false)
 useEffect(()=>{if(!isLoading&&!sharedLoading){setShowSkeleton(false);return}const timer=window.setTimeout(()=>setShowSkeleton(true),150);return()=>window.clearTimeout(timer)},[isLoading,sharedLoading])
 const deleteItem=useDeleteItem();const updateStatus=useUpdateItemStatus();const setQrActive=useSetQrActive();const updateItem=useUpdateItem()
 const [statusFilter,setStatusFilter]=useState("all");const [categoryFilter,setCategoryFilter]=useState("all");const [searchText,setSearchText]=useState("");const [sortOrder,setSortOrder]=useState<"latest"|"name">("latest");const [showFilterSheet,setShowFilterSheet]=useState(false)
 const [quota,setQuota]=useState<ItemQuota|null>(null);useEffect(()=>{let active=true;fetchItemQuota().then(value=>{if(active)setQuota(value)}).catch(()=>undefined);return()=>{active=false}},[])
 const [selectedId,setSelectedId]=useState<string|null>(null);const [deleteId,setDeleteId]=useState<string|null>(null);const [memoDraft,setMemoDraft]=useState("")
 useEffect(()=>{if(!selectedId)return;window.history.pushState({...window.history.state,safetagItemSheet:true},"",window.location.href);const onKeyDown=(event:KeyboardEvent)=>{if(event.key==="Escape"){event.preventDefault();if(window.history.state?.safetagItemSheet)window.history.back();else setSelectedId(null)}};const onPopState=()=>setSelectedId(null);window.addEventListener("keydown",onKeyDown);window.addEventListener("popstate",onPopState);return()=>{window.removeEventListener("keydown",onKeyDown);window.removeEventListener("popstate",onPopState)}},[selectedId])
 const closeSheet=()=>{if(window.history.state?.safetagItemSheet)window.history.back();else setSelectedId(null)}
 const params=new URLSearchParams(searchQuery);const editId=params.get("edit");const itemId=params.get("item");const view=params.get("view")
 const ownItems:DisplayItem[]=items.map(item=>({...item,isShared:false}))
 const shared:DisplayItem[]=sharedItems.map(item=>({id:item.id,name:item.name,description:item.description,category:item.category as Item["category"],brand:item.brand,color:item.color,status:item.status as Item["status"],imageUrl:item.imageUrl,qrToken:item.qrToken,qrActive:item.qrActive,qrDesign:item.qrDesign,createdAt:item.createdAt,updatedAt:item.updatedAt,userId:item.userId,isShared:true,ownerName:item.ownerName,ownerEmail:item.ownerEmail}))
 const displayItems=Array.from(new Map([...ownItems,...shared].map(item=>[item.id,item])).values())
 const selected=displayItems.find(item=>item.id===selectedId)??null
 const safeCount=displayItems.filter(item=>item.status!=="lost").length;const lostCount=displayItems.filter(item=>item.status==="lost").length
 const selectedNote=selected?readLostNote(selected.description??""):{base:"",note:""}
 useEffect(()=>{setMemoDraft(selectedNote.note)},[selectedId,selected?.description])
 const categoryOptions=[["all","전체"],["bag","가방"],["electronics","전자기기"],["wallet","지갑·카드"],["keys","열쇠·차키"],["sports","스포츠 용품"],["other","기타"]] as const
 const filterItems=(status:string,category:string)=>displayItems.filter(item=>{
  const statusMatch=status==="all"||(status==="lost"?item.status==="lost":status==="safe"?item.status!=="lost":item.status===status)
  const categoryMatch=category==="all"||(category==="other"?!["bag","electronics","wallet","keys","sports"].includes(item.category):item.category===category)
  const query=searchText.trim().toLocaleLowerCase()
  const categoryName=ITEM_CATEGORIES.find(c=>c.value===item.category)?.label??item.category
  const searchMatch=!query||item.name.toLocaleLowerCase().includes(query)||(item.brand??"").toLocaleLowerCase().includes(query)||categoryName.toLocaleLowerCase().includes(query)
  return statusMatch&&categoryMatch&&searchMatch
 });const filtered=filterItems(statusFilter,categoryFilter).sort((a,b)=>sortOrder==="name"?a.name.localeCompare(b.name,"ko"):new Date(b.createdAt).getTime()-new Date(a.createdAt).getTime());
 const confirmDelete=()=>{if(deleteId){deleteItem.mutate(deleteId);if(selectedId===deleteId)setSelectedId(null);setDeleteId(null)}}
 const saveLostMemo=async()=>{
  if(!selected||selected.isShared)return
  const description=(selectedNote.base+ (memoDraft.trim()?lostMarker+memoDraft.trim():"")).trim()
  try{await updateItem.mutateAsync({id:selected.id,name:selected.name,description,category:selected.category,brand:selected.brand,color:selected.color,status:"lost",photo:null})}catch{}
 }
 const toggleLost=async()=>{
  if(!selected||selected.isShared)return
  const nextStatus:ItemStatus=selected.status==="lost"?"active":"lost"
   const confirmation=nextStatus==="lost"?"이 소지품을 분실 중으로 변경할까요? 분실 신고가 활성화됩니다.":"분실 신고를 해제하고 보호 중으로 변경할까요?"
   if(!window.confirm(confirmation))return
  const hasNote=!!memoDraft.trim()||!!selectedNote.note
  if(hasNote){
   const description=(selectedNote.base+(nextStatus==="lost"&&memoDraft.trim()?lostMarker+memoDraft.trim():"")).trim()
   try{await updateItem.mutateAsync({id:selected.id,name:selected.name,description,category:selected.category,brand:selected.brand,color:selected.color,status:nextStatus,photo:null})}catch{}
  }else{
   updateStatus.mutate({id:selected.id,status:nextStatus})
  }
 }
 if(editId)return <DashboardEditItemPage itemId={editId}/>
 if(itemId&&view==="qr")return <DashboardItemQrPage/>
 if(itemId&&view==="scans")return <DashboardItemScansPage/>
 if(itemId&&view==="scan-edit"&&params.get("scan"))return <DashboardEditScanPage/>
 const selectedCategory=selected?ITEM_CATEGORIES.find(c=>c.value===selected.category)?.label??selected.category:""
 return <div style={{minHeight:"100dvh",backgroundColor:isDark?"#101013":colors.page,color:isDark?"#F4F4F6":colors.ink,fontFamily:"Pretendard Variable, Pretendard, Inter, sans-serif",WebkitFontSmoothing:"antialiased",paddingBottom:"calc(28px + env(safe-area-inset-bottom))",boxSizing:"border-box"}}>
  <div style={{maxWidth:480,width:"100%",margin:"0 auto",boxSizing:"border-box"}}>
   <header style={{display:"flex",flexDirection:"row",alignItems:"center",justifyContent:"space-between",height:"56px",padding:"12px 20px 0",width:"100%",boxSizing:"border-box"}}>
    <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:10,width:"100%"}}><h1 style={{fontSize:"24px",fontWeight:800,color:isDark?"#F4F4F6":"#191F28",letterSpacing:"-0.02em",lineHeight:1.2,margin:0}}>내 물건</h1><span style={{fontSize:11.5,fontWeight:700,color:isDark?"#A1A1AA":"#6B7684",whiteSpace:"nowrap"}}>총 {displayItems.length}개 · 무료 등록 {quota?quota.itemCount+"/"+quota.itemLimit:"—/3"}개</span></div>
   </header>
   <main style={{padding:"0 20px 30px",width:"100%",boxSizing:"border-box"}}>
    <div style={{padding:"12px 0 14px",display:"flex",alignItems:"center",gap:8}}>
     <div style={{flex:1,minWidth:0,height:46,borderRadius:14,backgroundColor:isDark?"#1C1C22":"#FFFFFF",padding:"0 14px",display:"flex",alignItems:"center",boxSizing:"border-box",boxShadow:isDark?"none":"0 1px 3px rgba(0,0,0,0.05)"}}>
      <Search size={17} color="#8B95A1" style={{marginRight:8,flexShrink:0}}/>
      <input type="search" value={searchText} onChange={e=>setSearchText(e.target.value)} placeholder="물건 이름, 브랜드 검색" aria-label="물건 이름, 브랜드 검색" style={{flex:1,minWidth:0,border:"none",backgroundColor:"transparent",fontSize:"16px",outline:"none",color:isDark?"#F4F4F6":"#191F28"}}/>
      {searchText.length>0&&<button type="button" aria-label="검색어 초기화" onClick={()=>setSearchText("")} style={{...resetButton,width:22,height:22,borderRadius:9999,backgroundColor:"#D1D6DB",color:"#FFFFFF",fontSize:12,flexShrink:0}}>✕</button>}
     </div>
     <button type="button" onClick={()=>setShowFilterSheet(true)} aria-haspopup="dialog" aria-expanded={showFilterSheet} style={{...resetButton,height:46,padding:"0 13px",borderRadius:14,backgroundColor:(statusFilter!=="all"||categoryFilter!=="all")?"#EAF2FF":isDark?"#1C1C22":"#FFFFFF",color:(statusFilter!=="all"||categoryFilter!=="all")?"#2463C7":isDark?"#F4F4F6":"#191F28",display:"inline-flex",alignItems:"center",justifyContent:"center",gap:6,flexShrink:0,border:(statusFilter!=="all"||categoryFilter!=="all")?"1px solid #B8D2FA":"1px solid transparent",boxShadow:isDark?"none":"0 1px 3px rgba(0,0,0,0.05)",fontSize:13,fontWeight:700}}>
      <SlidersHorizontal size={16}/>필터{(statusFilter!=="all"||categoryFilter!=="all")&&<span style={{minWidth:17,height:17,borderRadius:99,backgroundColor:"#3182F6",color:"#FFFFFF",fontSize:10,display:"inline-flex",alignItems:"center",justifyContent:"center"}}>{Number(statusFilter!=="all")+Number(categoryFilter!=="all")}</span>}
     </button>
     <button type="button" aria-label={sortOrder==="latest"?"이름순으로 정렬":"최신순으로 정렬"} onClick={()=>setSortOrder(value=>value==="latest"?"name":"latest")} style={{...resetButton,height:46,padding:"0 11px",borderRadius:14,backgroundColor:isDark?"#1C1C22":"#FFFFFF",color:isDark?"#F4F4F6":"#191F28",display:"inline-flex",alignItems:"center",justifyContent:"center",gap:5,flexShrink:0,boxShadow:isDark?"none":"0 1px 3px rgba(0,0,0,0.05)",fontSize:12,fontWeight:700,whiteSpace:"nowrap"}}><ArrowDownUp size={15}/>{sortOrder==="latest"?"최신순":"이름순"}</button>
    </div>
    {(statusFilter!=="all"||categoryFilter!=="all")&&<div style={{padding:"0 0 12px",display:"flex",alignItems:"center",gap:7,flexWrap:"wrap"}}>
     <span style={{fontSize:12,color:isDark?"#A1A1AA":"#6B7684",fontWeight:650}}>적용 중</span>
     {statusFilter!=="all"&&<button type="button" onClick={()=>setStatusFilter("all")} style={{...resetButton,padding:"6px 10px",borderRadius:9999,backgroundColor:isDark?"#25252D":"#EDF4FF",color:isDark?"#F4F4F6":"#3182F6",fontSize:12,fontWeight:700}}>{statusFilter==="safe"?"보호 중":"분실 중"} ×</button>}
     {categoryFilter!=="all"&&<button type="button" onClick={()=>setCategoryFilter("all")} style={{...resetButton,padding:"6px 10px",borderRadius:9999,backgroundColor:isDark?"#25252D":"#EDF4FF",color:isDark?"#F4F4F6":"#3182F6",fontSize:12,fontWeight:700}}>{categoryOptions.find(([key])=>key===categoryFilter)?.[1]} ×</button>}
     <button type="button" onClick={()=>{setStatusFilter("all");setCategoryFilter("all")}} style={{...resetButton,padding:"6px 8px",backgroundColor:"transparent",color:isDark?"#A1A1AA":"#6B7684",fontSize:12,fontWeight:700}}>전체 해제</button>
    </div>}
   {sharedError&&<div style={{marginBottom:12}}><ErrorDiagnosticView error={sharedItemsError} onRetry={()=>window.location.reload()} /></div>}
    {isError?<ErrorDiagnosticView error={itemsError} onRetry={()=>void refetch()} />
    :(isLoading||sharedLoading)&&showSkeleton?<div aria-label="소지품 불러오는 중" style={{...card,backgroundColor:isDark?"#1C1C22":colors.white,borderRadius:20,overflow:"hidden"}}><style>{`@keyframes safetagShimmer{0%{background-position:100% 0}100%{background-position:-100% 0}}`}</style>{[0,1,2,3].map(i=><div key={i} style={{padding:"15px 16px",display:"flex",flexDirection:"row",alignItems:"center",gap:13,borderBottom:i===3?"none":isDark?"1px solid #26262E":"1px solid #F2F4F6"}}><span style={{width:44,height:44,borderRadius:12,background:isDark?"linear-gradient(90deg,#1C1C22 25%,#26262E 50%,#1C1C22 75%)":"linear-gradient(90deg,#EAECEF 25%,#F5F6F8 50%,#EAECEF 75%)",backgroundSize:"200% 100%",animation:"safetagShimmer 1.35s ease-in-out infinite",flexShrink:0}}/><span style={{flex:1,display:"flex",flexDirection:"column",gap:9}}><span style={{width:"55%",height:13,borderRadius:6,background:isDark?"linear-gradient(90deg,#1C1C22 25%,#26262E 50%,#1C1C22 75%)":"linear-gradient(90deg,#EAECEF 25%,#F5F6F8 50%,#EAECEF 75%)",backgroundSize:"200% 100%",animation:"safetagShimmer 1.35s ease-in-out infinite"}}/><span style={{width:"82%",height:11,borderRadius:6,background:isDark?"linear-gradient(90deg,#1C1C22 25%,#26262E 50%,#1C1C22 75%)":"linear-gradient(90deg,#EAECEF 25%,#F5F6F8 50%,#EAECEF 75%)",backgroundSize:"200% 100%",animation:"safetagShimmer 1.35s ease-in-out infinite"}}/></span></div>)}</div>:isLoading||sharedLoading?<div style={{height:0}} aria-hidden="true"/>
    :filtered.length===0?<div style={{...card,backgroundColor:isDark?"#1C1C22":colors.white,border:isDark?"1px solid #26262E":"none",padding:"48px 20px",textAlign:"center"}}><span style={{width:52,height:52,borderRadius:18,backgroundColor:colors.page,display:"inline-flex",alignItems:"center",justifyContent:"center",color:colors.subtle}}><Tag size={25}/></span><h2 style={{fontSize:16,color:isDark?"#F4F4F6":"#191F28",margin:"14px 0 5px"}}>{displayItems.length?"검색 결과가 없어요":"등록된 소지품이 없어요"}</h2><p style={{fontSize:12.5,color:colors.subtle,margin:"0 0 15px"}}>{displayItems.length?"검색어나 필터를 변경해 보세요":"첫 번째 SafeTag QR 태그를 연결해 보세요."}</p>{displayItems.length>0&&<button type="button" onClick={()=>{setSearchText("");setCategoryFilter("all");setStatusFilter("all")}} style={{...resetButton,padding:"8px 16px",minHeight:36,borderRadius:10,backgroundColor:"#EDF4FF",color:"#3182F6",fontSize:13.5,fontWeight:700}}>필터 초기화</button>}{!displayItems.length&&<Link href="/register" style={{display:"inline-flex",alignItems:"center",height:40,padding:"0 15px",borderRadius:12,backgroundColor:colors.blue,color:colors.white,textDecoration:"none",fontSize:13,fontWeight:700}}>소지품 등록하기</Link>}</div>
    :<div style={{...card,backgroundColor:isDark?"#1C1C22":colors.white,border:isDark?"1px solid #26262E":"none",overflow:"hidden"}}>{filtered.map(item=><ItemRow key={(item.isShared?"shared-":"owned-")+item.id} item={item} isDark={isDark} onOpen={()=>setSelectedId(item.id)}/>)}</div>}
   </main>
  </div>
  {showFilterSheet&&<div role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)setShowFilterSheet(false)}} style={{position:"fixed",inset:0,zIndex:90,backgroundColor:"rgba(25,31,40,.42)",display:"flex",alignItems:"flex-end",justifyContent:"center",padding:"12px 12px calc(12px + env(safe-area-inset-bottom))",boxSizing:"border-box"}}>
   <section role="dialog" aria-modal="true" aria-label="소지품 필터 선택" style={{width:"100%",maxWidth:500,maxHeight:"82dvh",overflowY:"auto",backgroundColor:isDark?"#17171D":"#FFFFFF",borderRadius:26,padding:"20px 18px 18px",boxSizing:"border-box",color:isDark?"#F4F4F6":"#191F28"}}>
    <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:20}}>
     <div><strong style={{fontSize:18,fontWeight:800}}>필터 선택</strong><p style={{fontSize:12,color:colors.subtle,margin:"5px 0 0"}}>원하는 상태와 카테고리를 선택하세요.</p></div>
     <button type="button" aria-label="필터 닫기" onClick={()=>setShowFilterSheet(false)} style={{...resetButton,width:36,height:36,borderRadius:12,backgroundColor:isDark?"#292932":"#F2F4F6",color:isDark?"#F4F4F6":colors.ink,display:"flex",alignItems:"center",justifyContent:"center"}}><X size={18}/></button>
    </div>
    <div style={{marginBottom:22}}>
     <strong style={{display:"block",fontSize:13,fontWeight:750,marginBottom:10}}>상태</strong>
     <div style={{display:"grid",gridTemplateColumns:"repeat(3,minmax(0,1fr))",gap:8}}>
      {([[ "all", "전체", displayItems.length ],[ "safe", "보호 중", safeCount ],[ "lost", "분실 중", lostCount ]] as const).map(([value,label,count])=><button key={value} type="button" aria-pressed={statusFilter===value} onClick={()=>setStatusFilter(value)} style={{...resetButton,minHeight:58,padding:"9px 6px",borderRadius:13,border:statusFilter===value?"1.5px solid #3182F6":isDark?"1px solid #34343D":"1px solid #E5E8EB",backgroundColor:statusFilter===value?(isDark?"#202D42":"#EDF4FF"):isDark?"#202026":"#FFFFFF",color:statusFilter===value?"#3182F6":isDark?"#E4E4E7":"#475467",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:4,fontSize:13,fontWeight:750}}><span>{label}</span><span style={{fontSize:11,fontWeight:600,opacity:.75}}>{count}개</span></button>)}
     </div>
    </div>
    <div style={{marginBottom:22}}>
     <strong style={{display:"block",fontSize:13,fontWeight:750,marginBottom:10}}>카테고리</strong>
     <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:8}}>
      {categoryOptions.map(([value,label])=><button key={value} type="button" aria-pressed={categoryFilter===value} onClick={()=>setCategoryFilter(value)} style={{...resetButton,minHeight:46,padding:"0 13px",borderRadius:12,border:categoryFilter===value?"1.5px solid #3182F6":isDark?"1px solid #34343D":"1px solid #E5E8EB",backgroundColor:categoryFilter===value?(isDark?"#202D42":"#EDF4FF"):isDark?"#202026":"#FFFFFF",color:categoryFilter===value?"#3182F6":isDark?"#E4E4E7":"#475467",display:"flex",alignItems:"center",justifyContent:"space-between",fontSize:13,fontWeight:700,textAlign:"left"}}>{label}{categoryFilter===value&&<Check size={16}/>}</button>)}
     </div>
    </div>
    <div style={{display:"flex",gap:9,paddingTop:12,borderTop:isDark?"1px solid #34343D":"1px solid #E5E8EB"}}>
     <button type="button" onClick={()=>{setStatusFilter("all");setCategoryFilter("all")}} style={{...resetButton,height:48,padding:"0 18px",borderRadius:13,backgroundColor:isDark?"#292932":"#F2F4F6",color:isDark?"#E4E4E7":"#475467",fontSize:13,fontWeight:750}}>초기화</button>
     <button type="button" onClick={()=>setShowFilterSheet(false)} style={{...resetButton,flex:1,height:48,borderRadius:13,backgroundColor:"#3182F6",color:"#FFFFFF",fontSize:14,fontWeight:800}}>적용하기</button>
    </div>
   </section>
  </div>}
  {selected&&<div role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)closeSheet()}} style={{position:"fixed",inset:0,zIndex:80,backgroundColor:"rgba(25,31,40,.38)",display:"flex",alignItems:"flex-end",justifyContent:"center",padding:"16px 12px calc(12px + env(safe-area-inset-bottom))",boxSizing:"border-box"}}>
   <section role="dialog" aria-modal="true" aria-label={selected.name+" 관리"} style={{width:"100%",maxWidth:500,maxHeight:"88dvh",overflowY:"auto",backgroundColor:isDark?"#101013":colors.page,borderRadius:26,padding:"18px 18px 20px",boxSizing:"border-box"}}>
    <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:15}}><strong style={{fontSize:16}}>소지품 관리</strong><button type="button" aria-label="닫기" onClick={closeSheet} style={{...resetButton,width:34,height:34,borderRadius:11,backgroundColor:isDark?"#25252D":colors.white,color:isDark?"#F4F4F6":colors.ink,display:"flex",alignItems:"center",justifyContent:"center"}}><X size={18}/></button></div>
    <div style={{...card,backgroundColor:isDark?"#1C1C22":colors.white,border:isDark?"1px solid #26262E":"none",padding:16,display:"flex",alignItems:"center",gap:13}}>
     <ItemPhoto item={selected} size={64} isDark={isDark}/><div style={{minWidth:0,flex:1}}><strong style={{fontSize:17,display:"block",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{selected.name}</strong><span style={{fontSize:12,color:colors.subtle,display:"block",marginTop:4}}>{selectedCategory}</span><span style={{fontSize:12,fontWeight:700,color:selected.status==="lost"?colors.red:colors.green,display:"block",marginTop:5}}>{selected.status==="lost"?"분실 중":selected.status==="recovered"?"찾음":"보호 중"}</span></div>
    </div>
    {!selected.isShared&&<div style={{...card,backgroundColor:isDark?"#1C1C22":colors.white,border:isDark?"1px solid #26262E":"none",padding:16,marginTop:12}}>
     <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12}}><div><strong style={{fontSize:14}}>분실 상태</strong><p style={{fontSize:11.5,color:colors.subtle,margin:"4px 0 0"}}>{selected.status==="lost"?"분실 신고가 활성화되었습니다":"현재 안전하게 보호 중입니다"}</p></div><button type="button" role="switch" aria-checked={selected.status==="lost"} disabled={updateStatus.isPending||updateItem.isPending} onClick={()=>void toggleLost()} style={{...resetButton,width:52,height:30,borderRadius:9999,padding:3,backgroundColor:selected.status==="lost"?"#F04438":"#D8DDE3",display:"flex",alignItems:"center",justifyContent:selected.status==="lost"?"flex-end":"flex-start"}}><span style={{width:24,height:24,borderRadius:9999,backgroundColor:colors.white,boxShadow:"0 1px 3px rgba(0,0,0,.18)"}}/></button></div>
     {selected.status==="lost"&&<div style={{marginTop:14}}><label htmlFor="lost-note" style={{fontSize:12,fontWeight:700,display:"block",marginBottom:7}}>습득자에게 보여줄 분실 긴급 메모</label><textarea id="lost-note" value={memoDraft} onChange={e=>setMemoDraft(e.target.value)} maxLength={250} rows={3} placeholder="예: 검정 케이스가 씌워져 있습니다. 발견하시면 연락 부탁드립니다." style={{width:"100%",minHeight:78,boxSizing:"border-box",resize:"vertical",border:0,borderRadius:12,backgroundColor:isDark?"#25252D":colors.page,color:isDark?"#F4F4F6":colors.ink,padding:12,fontFamily:"inherit",fontSize:13,outline:"none"}}/><button type="button" disabled={updateItem.isPending} onClick={()=>void saveLostMemo()} style={{...resetButton,marginTop:8,padding:"9px 13px",borderRadius:10,backgroundColor:colors.blue,color:colors.white,fontSize:12,fontWeight:700}}>{updateItem.isPending?"저장 중...":"긴급 메모 저장"}</button><p style={{fontSize:10.5,color:colors.subtle,lineHeight:1.5,margin:"7px 0 0"}}>기존 물건 설명은 유지되며, 긴급 메모는 공개 QR 안내의 설명에 함께 표시됩니다.</p></div>}
    </div>}
    {!selected.isShared&&<div style={{...card,backgroundColor:isDark?"#1C1C22":colors.white,border:isDark?"1px solid #26262E":"none",padding:16,marginTop:12}}><div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12}}><div><strong style={{fontSize:14}}>QR 스티커 사용 상태</strong><p style={{fontSize:11.5,color:colors.subtle,margin:"4px 0 0"}}>{selected.qrActive?"스티커가 활성화되어 있어요.":"일시 정지된 태그입니다."}</p></div><button type="button" role="switch" aria-checked={selected.qrActive} disabled={setQrActive.isPending} onClick={()=>setQrActive.mutate({id:selected.id,active:!selected.qrActive})} style={{...resetButton,width:52,height:30,borderRadius:9999,padding:3,backgroundColor:selected.qrActive?colors.blue:"#D8DDE3",display:"flex",alignItems:"center",justifyContent:selected.qrActive?"flex-end":"flex-start"}}><span style={{width:24,height:24,borderRadius:9999,backgroundColor:colors.white,boxShadow:"0 1px 3px rgba(0,0,0,.18)"}}/></button></div></div>}
    <div style={{...card,backgroundColor:isDark?"#1C1C22":colors.white,border:isDark?"1px solid #26262E":"none",padding:"2px 16px",marginTop:12}}>
     <DetailAction icon={QrCode} label="QR 코드 보기" description="QR 이미지 저장 및 공유" onClick={()=>navigate("/items?item="+encodeURIComponent(selected.id)+"&view=qr")} isDark={isDark}/>
     {!selected.isShared&&<DetailAction icon={Pencil} label="정보 수정" description="이름, 사진, 카테고리 및 설명" onClick={()=>navigate("/items?edit="+encodeURIComponent(selected.id))} isDark={isDark}/>}
     <DetailAction icon={MapPin} label="스캔 위치 및 기록" description="QR 스캔 내역 확인" onClick={()=>navigate("/items?item="+encodeURIComponent(selected.id)+"&view=scans")} isDark={isDark}/>

    </div>
    {selected.isShared&&<p style={{fontSize:11.5,color:colors.subtle,textAlign:"center",margin:"12px 4px 0"}}><UsersRound size={13} style={{verticalAlign:"middle",marginRight:4}}/>공유받은 소지품은 소유자만 수정하거나 삭제할 수 있습니다.</p>}
   </section>
  </div>}
 </div>
}