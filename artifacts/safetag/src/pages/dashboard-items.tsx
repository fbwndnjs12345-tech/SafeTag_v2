import { useEffect, useState, type CSSProperties } from "react"
import { useTheme } from "next-themes"
import { Link, useLocation } from "wouter"
import { useSearch as useBrowserSearch } from "wouter/use-browser-location"
import { ChevronRight, Briefcase, Smartphone, Wallet, Key, Trophy, Tag, QrCode, Pencil, MapPin, UsersRound, X, Search, Copy, SlidersHorizontal, type LucideIcon } from "lucide-react"
import { ITEM_CATEGORIES, type ItemStatus } from "@/constants"
import { useItems, useDeleteItem, useUpdateItemStatus, useUpdateItem, useSetQrActive } from "@/hooks/use-items"
import { useMySharedItems } from "@/hooks/use-item-sharing"
import type { Item } from "@/types"
import { ErrorDiagnosticView } from "@/components/error-diagnostic-view"
import DashboardEditItemPage from "@/pages/dashboard-edit-item"
import DashboardItemQrPage from "@/pages/dashboard-item-qr"
import DashboardItemScansPage from "@/pages/dashboard-item-scans"
import DashboardEditScanPage from "@/pages/dashboard-edit-scan"
import { ItemStatusBadge } from "@/components/items/item-ui"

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
  <ItemPhoto item={item} isDark={isDark}/><span style={{flex:1,minWidth:0}}><strong style={{display:"block",fontSize:15,fontWeight:700,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{item.name}</strong><span style={{display:"flex",alignItems:"center",gap:6,marginTop:5,fontSize:12,color:isDark?"#8E8E98":colors.subtle}}><span>{category}</span><span>·</span><ItemStatusBadge status={item.status} />{item.isShared&&<span style={{color:colors.blue}}>공동 사용</span>}</span></span><ChevronRight size={18} color="#B0B8C1"/>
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
 const [statusFilter,setStatusFilter]=useState("all");const [categoryFilter,setCategoryFilter]=useState("all");const [searchText,setSearchText]=useState("");const [isFilterOpen,setIsFilterOpen]=useState(false);const [draftStatus,setDraftStatus]=useState("all");const [draftCategory,setDraftCategory]=useState("all")
 const [selectedId,setSelectedId]=useState<string|null>(null);const [deleteId,setDeleteId]=useState<string|null>(null);const [memoDraft,setMemoDraft]=useState("")
 useEffect(()=>{if(!selectedId)return;window.history.pushState({...window.history.state,safetagItemSheet:true},"",window.location.href);const onKeyDown=(event:KeyboardEvent)=>{if(event.key==="Escape"){event.preventDefault();if(window.history.state?.safetagItemSheet)window.history.back();else setSelectedId(null)}};const onPopState=()=>setSelectedId(null);window.addEventListener("keydown",onKeyDown);window.addEventListener("popstate",onPopState);return()=>{window.removeEventListener("keydown",onKeyDown);window.removeEventListener("popstate",onPopState)}},[selectedId])
 const closeSheet=()=>{if(window.history.state?.safetagItemSheet)window.history.back();else setSelectedId(null)}
 const params=new URLSearchParams(searchQuery);const editId=params.get("edit");const itemId=params.get("item");const view=params.get("view")
 const ownItems:DisplayItem[]=items.map(item=>({...item,isShared:false}))
 const shared:DisplayItem[]=sharedItems.map(item=>({id:item.id,name:item.name,description:item.description,category:item.category as Item["category"],brand:item.brand,color:item.color,status:item.status as Item["status"],imageUrl:item.imageUrl,qrToken:item.qrToken,qrActive:item.qrActive,qrDesign:item.qrDesign,createdAt:item.createdAt,updatedAt:item.updatedAt,userId:item.userId,isShared:true,ownerName:item.ownerName,ownerEmail:item.ownerEmail}))
 const displayItems=Array.from(new Map([...ownItems,...shared].map(item=>[item.id,item])).values())
 const selected=displayItems.find(item=>item.id===selectedId)??null
 const selectedNote=selected?readLostNote(selected.description??""):{base:"",note:""}
 useEffect(()=>{setMemoDraft(selectedNote.note)},[selectedId,selected?.description])
 const categoryOptions=[["all","전체"],["bag","가방"],["electronics","전자기기"],["wallet","지갑·카드"],["keys","열쇠·차키"],["sports","스포츠 용품"],["other","기타"]] as const
 const filterItems=(status:string,category:string)=>displayItems.filter(item=>{
  const statusMatch=status==="all"||(status==="lost"?item.status==="lost":status==="safe"?item.status!=="lost":item.status===status)
  const categoryMatch=category==="all"||(category==="other"?!["bag","electronics","wallet","keys","sports"].includes(item.category):item.category===category)
  const query=searchText.trim().toLocaleLowerCase()
  const categoryName=ITEM_CATEGORIES.find(c=>c.value===item.category)?.label??item.category
  const searchMatch=!query||item.name.toLocaleLowerCase().includes(query)||categoryName.toLocaleLowerCase().includes(query)
  return statusMatch&&categoryMatch&&searchMatch
 });const filteredItems=filterItems(draftStatus,draftCategory);const filtered=filterItems(statusFilter,categoryFilter);const activeFilterCount=(statusFilter!=="all"?1:0)+(categoryFilter!=="all"?1:0);const openFilter=()=>{setDraftStatus(statusFilter);setDraftCategory(categoryFilter);setIsFilterOpen(true)};const resetDraftFilters=()=>{setDraftStatus("all");setDraftCategory("all")};
 const confirmDelete=()=>{if(deleteId){deleteItem.mutate(deleteId);if(selectedId===deleteId)setSelectedId(null);setDeleteId(null)}}
 const saveLostMemo=async()=>{
  if(!selected||selected.isShared)return
  const description=(selectedNote.base+ (memoDraft.trim()?lostMarker+memoDraft.trim():"")).trim()
  try{await updateItem.mutateAsync({id:selected.id,name:selected.name,description,category:selected.category,brand:selected.brand,color:selected.color,status:"lost",photo:null})}catch{}
 }
 const toggleLost=async()=>{
  if(!selected||selected.isShared)return
  const nextStatus:ItemStatus=selected.status==="lost"?"active":"lost"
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
    <h1 style={{fontSize:"24px",fontWeight:800,color:isDark?"#F4F4F6":"#191F28",letterSpacing:"-0.02em",lineHeight:1.2,margin:0}}>소지품</h1>
   </header>
   <main style={{padding:"0 20px 30px",width:"100%",boxSizing:"border-box"}}>
    <div style={{padding:"4px 0 14px",width:"100%",boxSizing:"border-box",display:"flex",alignItems:"center",gap:"8px"}}>
     <div style={{flex:1,minWidth:0,height:"44px",borderRadius:"14px",backgroundColor:isDark?"#1C1C22":"#FFFFFF",padding:"0 14px",display:"flex",alignItems:"center",boxSizing:"border-box",boxShadow:isDark?"none":"0 1px 3px rgba(0,0,0,0.05)"}}>
      <Search size={17} color="#8B95A1" style={{marginRight:8,flexShrink:0}}/>
      <input type="search" value={searchText} onChange={e=>setSearchText(e.target.value)} placeholder="소지품 검색" aria-label="소지품 검색" style={{flex:1,minWidth:0,border:"none",backgroundColor:"transparent",fontSize:"16px",outline:"none",color:isDark?"#F4F4F6":"#191F28"}}/>
      {searchText.length>0&&<button type="button" aria-label="검색어 초기화" onClick={()=>setSearchText("")} style={{...resetButton,width:22,height:22,borderRadius:9999,backgroundColor:"#D1D6DB",color:"#FFFFFF",fontSize:12,flexShrink:0}}>✕</button>}
     </div>
     <button type="button" aria-label="필터 열기" onClick={openFilter} style={{position:"relative",width:"44px",height:"44px",borderRadius:"14px",backgroundColor:activeFilterCount>0?"#3182F6":isDark?"#1C1C22":"#FFFFFF",color:activeFilterCount>0?"#FFFFFF":isDark?"#F4F4F6":"#191F28",border:"none",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,cursor:"pointer",boxShadow:isDark?"none":"0 1px 3px rgba(0,0,0,0.05)"}}><SlidersHorizontal size={18}/>{activeFilterCount>0&&<span style={{position:"absolute",top:-4,right:-4,minWidth:17,height:17,padding:"0 4px",borderRadius:9999,backgroundColor:"#F04452",color:"#FFFFFF",fontSize:10,fontWeight:700,display:"flex",alignItems:"center",justifyContent:"center",boxSizing:"border-box"}}>{activeFilterCount}</span>}</button>
    </div>
    <div role="group" aria-label="소지품 상태 빠른 필터" style={{display:"flex",gap:8,overflowX:"auto",padding:"0 0 12px",scrollbarWidth:"none"}}>
     {([["all","전체"],["safe","보호 중"],["lost","분실 중"]] as const).map(([key,label])=><button key={key} type="button" aria-pressed={statusFilter===key} onClick={()=>setStatusFilter(key)} style={{...resetButton,minHeight:36,padding:"0 14px",borderRadius:9999,whiteSpace:"nowrap",backgroundColor:statusFilter===key?"#3182F6":isDark?"#25252D":"#FFFFFF",color:statusFilter===key?"#FFFFFF":isDark?"#D1D1D8":"#4E5968",fontSize:12.5,fontWeight:650,border:statusFilter===key?"1px solid #3182F6":isDark?"1px solid #353540":"1px solid #E5E8EB"}}>{label}</button>)}
    </div>
    {(statusFilter!=="all"||categoryFilter!=="all")&&<div style={{padding:"0 0 12px",width:"100%",boxSizing:"border-box",display:"flex",alignItems:"center",gap:7,flexWrap:"wrap"}}>
     {statusFilter!=="all"&&<button type="button" onClick={()=>setStatusFilter("all")} style={{...resetButton,padding:"6px 10px",borderRadius:9999,backgroundColor:isDark?"#25252D":"#EDF4FF",color:isDark?"#F4F4F6":"#3182F6",fontSize:12,fontWeight:700}}>{statusFilter==="safe"?"보호 중":"분실 중"} ✕</button>}
     {categoryFilter!=="all"&&<button type="button" onClick={()=>setCategoryFilter("all")} style={{...resetButton,padding:"6px 10px",borderRadius:9999,backgroundColor:isDark?"#25252D":"#EDF4FF",color:isDark?"#F4F4F6":"#3182F6",fontSize:12,fontWeight:700}}>{categoryOptions.find(([key])=>key===categoryFilter)?.[1]} ✕</button>}
     <button type="button" onClick={()=>{setStatusFilter("all");setCategoryFilter("all")}} style={{...resetButton,padding:"6px 8px",backgroundColor:"transparent",color:isDark?"#A1A1AA":"#6B7684",fontSize:12,fontWeight:700}}>초기화</button>
    </div>}
   {isFilterOpen&&<div role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)setIsFilterOpen(false)}} style={{position:"fixed",inset:0,zIndex:9999,backgroundColor:"rgba(0,0,0,0.42)",display:"flex",alignItems:"flex-end",justifyContent:"center"}}>
    <section role="dialog" aria-modal="true" aria-label="필터" style={{width:"100%",maxWidth:480,backgroundColor:isDark?"#1C1C22":"#FFFFFF",color:isDark?"#F4F4F6":"#191F28",borderRadius:"22px 22px 0 0",padding:"22px 20px calc(20px + env(safe-area-inset-bottom))",boxSizing:"border-box",boxShadow:"0 -8px 30px rgba(0,0,0,0.16)"}}>
     <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:24}}><strong style={{fontSize:18,fontWeight:700}}>필터</strong><button type="button" onClick={resetDraftFilters} style={{...resetButton,background:"transparent",color:"#3182F6",fontSize:13,fontWeight:700}}>초기화</button></div>
     <div style={{fontSize:14,fontWeight:700,marginBottom:10}}>보호 상태</div>
     <div style={{display:"flex",flexWrap:"wrap",gap:8}}>
      {([["all","전체"],["safe","보호 중"],["lost","분실"]] as const).map(([key,label])=><button key={key} type="button" aria-pressed={draftStatus===key} onClick={()=>setDraftStatus(key)} style={{...resetButton,padding:"9px 15px",borderRadius:9999,backgroundColor:draftStatus===key?"#3182F6":(isDark?"#25252D":"#F2F4F6"),color:draftStatus===key?"#FFFFFF":(isDark?"#D1D1D8":"#4E5968"),fontSize:13,fontWeight:700}}>{label}</button>)}
     </div>
     <div style={{fontSize:14,fontWeight:700,margin:"20px 0 10px"}}>카테고리</div>
     <div style={{display:"flex",flexWrap:"wrap",gap:8}}>
      {categoryOptions.map(([key,label])=><button key={key} type="button" aria-pressed={draftCategory===key} onClick={()=>setDraftCategory(key)} style={{...resetButton,padding:"9px 14px",borderRadius:9999,backgroundColor:draftCategory===key?"#3182F6":isDark?"#25252D":"#F2F4F6",color:draftCategory===key?"#FFFFFF":isDark?"#D1D1D8":"#4E5968",fontSize:13,fontWeight:700}}>{label}</button>)}
     </div>
     <button type="button" onClick={()=>{setStatusFilter(draftStatus);setCategoryFilter(draftCategory);setIsFilterOpen(false)}} style={{...resetButton,marginTop:24,width:"100%",height:50,borderRadius:14,backgroundColor:"#3182F6",color:"#FFFFFF",fontSize:15.5,fontWeight:700,border:"none"}}>{filteredItems.length}개의 소지품 보기</button>
    </section>
   </div>}
   {sharedError&&<div style={{marginBottom:12}}><ErrorDiagnosticView error={sharedItemsError} onRetry={()=>window.location.reload()} /></div>}
    {isError?<ErrorDiagnosticView error={itemsError} onRetry={()=>void refetch()} />
    :(isLoading||sharedLoading)&&showSkeleton?<div aria-label="소지품 불러오는 중" style={{...card,backgroundColor:isDark?"#1C1C22":colors.white,borderRadius:20,overflow:"hidden"}}><style>{`@keyframes safetagShimmer{0%{background-position:100% 0}100%{background-position:-100% 0}}`}</style>{[0,1,2,3].map(i=><div key={i} style={{padding:"15px 16px",display:"flex",flexDirection:"row",alignItems:"center",gap:13,borderBottom:i===3?"none":isDark?"1px solid #26262E":"1px solid #F2F4F6"}}><span style={{width:44,height:44,borderRadius:12,background:isDark?"linear-gradient(90deg,#1C1C22 25%,#26262E 50%,#1C1C22 75%)":"linear-gradient(90deg,#EAECEF 25%,#F5F6F8 50%,#EAECEF 75%)",backgroundSize:"200% 100%",animation:"safetagShimmer 1.35s ease-in-out infinite",flexShrink:0}}/><span style={{flex:1,display:"flex",flexDirection:"column",gap:9}}><span style={{width:"55%",height:13,borderRadius:6,background:isDark?"linear-gradient(90deg,#1C1C22 25%,#26262E 50%,#1C1C22 75%)":"linear-gradient(90deg,#EAECEF 25%,#F5F6F8 50%,#EAECEF 75%)",backgroundSize:"200% 100%",animation:"safetagShimmer 1.35s ease-in-out infinite"}}/><span style={{width:"82%",height:11,borderRadius:6,background:isDark?"linear-gradient(90deg,#1C1C22 25%,#26262E 50%,#1C1C22 75%)":"linear-gradient(90deg,#EAECEF 25%,#F5F6F8 50%,#EAECEF 75%)",backgroundSize:"200% 100%",animation:"safetagShimmer 1.35s ease-in-out infinite"}}/></span></div>)}</div>:isLoading||sharedLoading?<div style={{height:0}} aria-hidden="true"/>
    :filtered.length===0?<div style={{...card,backgroundColor:isDark?"#1C1C22":colors.white,border:isDark?"1px solid #26262E":"none",padding:"48px 20px",textAlign:"center"}}><span style={{width:52,height:52,borderRadius:18,backgroundColor:colors.page,display:"inline-flex",alignItems:"center",justifyContent:"center",color:colors.subtle}}><Tag size={25}/></span><h2 style={{fontSize:16,color:isDark?"#F4F4F6":"#191F28",margin:"14px 0 5px"}}>{displayItems.length?"검색 결과가 없어요":"등록된 소지품이 없어요"}</h2><p style={{fontSize:12.5,color:colors.subtle,margin:"0 0 15px"}}>{displayItems.length?"검색어나 필터를 변경해 보세요":"첫 번째 SafeTag QR 태그를 연결해 보세요."}</p>{displayItems.length>0&&<button type="button" onClick={()=>{setSearchText("");setCategoryFilter("all");setStatusFilter("all")}} style={{...resetButton,padding:"8px 16px",minHeight:36,borderRadius:10,backgroundColor:"#EDF4FF",color:"#3182F6",fontSize:13.5,fontWeight:700}}>필터 초기화</button>}{!displayItems.length&&<Link href="/register" style={{display:"inline-flex",alignItems:"center",height:40,padding:"0 15px",borderRadius:12,backgroundColor:colors.blue,color:colors.white,textDecoration:"none",fontSize:13,fontWeight:700}}>소지품 등록하기</Link>}</div>
    :<div style={{...card,backgroundColor:isDark?"#1C1C22":colors.white,border:isDark?"1px solid #26262E":"none",overflow:"hidden"}}>{filtered.map(item=><ItemRow key={(item.isShared?"shared-":"owned-")+item.id} item={item} isDark={isDark} onOpen={()=>setSelectedId(item.id)}/>)}</div>}
   </main>
  </div>
  {selected&&<div role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)closeSheet()}} style={{position:"fixed",inset:0,zIndex:80,backgroundColor:"rgba(25,31,40,.38)",display:"flex",alignItems:"flex-start",justifyContent:"center",padding:0,boxSizing:"border-box"}}>
   <section role="dialog" aria-modal="true" aria-label={selected.name+" 관리"} style={{width:"100%",maxWidth:480,height:"100dvh",maxHeight:"100dvh",overflowY:"auto",backgroundColor:isDark?"#101013":colors.page,borderRadius:0,padding:"calc(12px + env(safe-area-inset-top)) 18px calc(20px + env(safe-area-inset-bottom))",boxSizing:"border-box"}}>
    <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:15}}><strong style={{fontSize:16}}>소지품 상세</strong><button type="button" aria-label="닫기" onClick={closeSheet} style={{...resetButton,width:34,height:34,borderRadius:11,backgroundColor:isDark?"#25252D":colors.white,color:isDark?"#F4F4F6":colors.ink,display:"flex",alignItems:"center",justifyContent:"center"}}><X size={18}/></button></div>
    <div style={{...card,backgroundColor:isDark?"#1C1C22":colors.white,border:isDark?"1px solid #26262E":"none",padding:16,display:"flex",alignItems:"center",gap:13}}>
     <ItemPhoto item={selected} size={64} isDark={isDark}/><div style={{minWidth:0,flex:1}}><strong style={{fontSize:17,display:"block",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{selected.name}</strong><span style={{fontSize:12,color:colors.subtle,display:"block",marginTop:4}}>{selectedCategory}</span><span style={{fontSize:12,fontWeight:700,color:selected.status==="lost"?colors.red:colors.green,display:"block",marginTop:5}}>{selected.status==="lost"?"분실 중":selected.status==="recovered"?"찾음":"보호 중"}</span></div>
    </div>
    <div role="tablist" aria-label="소지품 상세 메뉴" style={{display:"grid",gridTemplateColumns:"repeat(3,minmax(0,1fr))",gap:6,marginTop:12,padding:4,borderRadius:13,backgroundColor:isDark?"#25252D":"#E9EDF2"}}>
      <button type="button" role="tab" aria-selected={view==="qr"||!view} onClick={()=>navigate("/items?item="+encodeURIComponent(selected.id)+"&view=qr")} style={{...resetButton,minHeight:42,borderRadius:10,backgroundColor:view==="qr"||!view?"#3182F6":"transparent",color:view==="qr"||!view?"#FFFFFF":isDark?"#D1D1D8":"#4E5968",fontSize:12,fontWeight:650}}>QR 태그</button>
      <button type="button" role="tab" aria-selected={view==="scans"} onClick={()=>navigate("/items?item="+encodeURIComponent(selected.id)+"&view=scans")} style={{...resetButton,minHeight:42,borderRadius:10,backgroundColor:view==="scans"?"#3182F6":"transparent",color:view==="scans"?"#FFFFFF":isDark?"#D1D1D8":"#4E5968",fontSize:11.5,fontWeight:650}}>스캔 위치·이력</button>
      <button type="button" role="tab" aria-selected={view==="edit"} onClick={()=>navigate("/items?edit="+encodeURIComponent(selected.id))} style={{...resetButton,minHeight:42,borderRadius:10,backgroundColor:view==="edit"?"#3182F6":"transparent",color:view==="edit"?"#FFFFFF":isDark?"#D1D1D8":"#4E5968",fontSize:12,fontWeight:650}}>정보 수정</button>
    </div>
    {!selected.isShared&&<div style={{...card,backgroundColor:isDark?"#1C1C22":colors.white,border:isDark?"1px solid #26262E":"none",padding:16,marginTop:12}}>
     <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12}}><div><strong style={{fontSize:14}}>분실 상태</strong><p style={{fontSize:11.5,color:colors.subtle,margin:"4px 0 0"}}>보호 중 ↔ 분실 신고됨</p></div><button type="button" role="switch" aria-checked={selected.status==="lost"} disabled={updateStatus.isPending||updateItem.isPending} onClick={()=>{if(window.confirm(selected.status==="lost"?"분실 신고를 해제할까요?":"이 소지품을 분실 신고할까요?"))void toggleLost()}} style={{...resetButton,width:44,height:24,borderRadius:9999,padding:2,backgroundColor:selected.status==="lost"?"#F04438":"#D8DDE3",display:"flex",alignItems:"center",justifyContent:selected.status==="lost"?"flex-end":"flex-start"}}><span style={{width:20,height:20,borderRadius:9999,backgroundColor:colors.white,boxShadow:"0 1px 3px rgba(0,0,0,.18)"}}/></button></div>
     {selected.status==="lost"&&<div style={{marginTop:14}}><label htmlFor="lost-note" style={{fontSize:12,fontWeight:700,display:"block",marginBottom:7}}>습득자에게 보여줄 분실 긴급 메모</label><textarea id="lost-note" value={memoDraft} onChange={e=>setMemoDraft(e.target.value)} maxLength={250} rows={3} placeholder="예: 검정 케이스가 씌워져 있습니다. 발견하시면 연락 부탁드립니다." style={{width:"100%",minHeight:78,boxSizing:"border-box",resize:"vertical",border:0,borderRadius:12,backgroundColor:isDark?"#25252D":colors.page,color:isDark?"#F4F4F6":colors.ink,padding:12,fontFamily:"inherit",fontSize:13,outline:"none"}}/><button type="button" disabled={updateItem.isPending} onClick={()=>void saveLostMemo()} style={{...resetButton,marginTop:8,padding:"9px 13px",borderRadius:10,backgroundColor:colors.blue,color:colors.white,fontSize:12,fontWeight:700}}>{updateItem.isPending?"저장 중...":"긴급 메모 저장"}</button><p style={{fontSize:10.5,color:colors.subtle,lineHeight:1.5,margin:"7px 0 0"}}>기존 물건 설명은 유지되며, 긴급 메모는 공개 QR 안내의 설명에 함께 표시됩니다.</p></div>}
    </div>}
    {!selected.isShared&&<div style={{...card,backgroundColor:isDark?"#1C1C22":colors.white,border:isDark?"1px solid #26262E":"none",padding:16,marginTop:12}}><div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12}}><div><strong style={{fontSize:14}}>QR 스티커 사용 상태</strong><p style={{fontSize:11.5,color:colors.subtle,margin:"4px 0 0"}}>{selected.qrActive?"스티커가 활성화되어 있어요.":"일시 정지된 태그입니다."}</p></div><button type="button" role="switch" aria-checked={selected.qrActive} disabled={setQrActive.isPending} onClick={()=>{if(window.confirm(selected.qrActive?"QR 스티커를 비활성화할까요?":"QR 스티커를 활성화할까요?"))setQrActive.mutate({id:selected.id,active:!selected.qrActive})}} style={{...resetButton,width:52,height:30,borderRadius:9999,padding:3,backgroundColor:selected.qrActive?colors.blue:"#D8DDE3",display:"flex",alignItems:"center",justifyContent:selected.qrActive?"flex-end":"flex-start"}}><span style={{width:24,height:24,borderRadius:9999,backgroundColor:colors.white,boxShadow:"0 1px 3px rgba(0,0,0,.18)"}}/></button></div></div>}
    <div style={{...card,backgroundColor:isDark?"#1C1C22":colors.white,border:isDark?"1px solid #26262E":"none",padding:"2px 16px",marginTop:12}}>
     <div style={{padding:"12px 0",borderBottom:"1px solid #F2F4F6"}}><span style={{display:"block",fontSize:11.5,color:colors.subtle,marginBottom:5}}>QR 태그 코드</span><div style={{display:"flex",alignItems:"center",gap:8}}><code style={{flex:1,minWidth:0,overflowWrap:"anywhere",fontSize:12,fontWeight:700}}>{selected.qrToken||"연결된 QR 코드 없음"}</code><button type="button" aria-label="QR 태그 코드 복사" disabled={!selected.qrToken} onClick={()=>{if(selected.qrToken)void navigator.clipboard.writeText(selected.qrToken)}} style={{...resetButton,width:44,height:44,minWidth:44,minHeight:44,borderRadius:10,backgroundColor:isDark?"#25252D":"#F2F4F6",color:colors.blue,display:"grid",placeItems:"center"}}><Copy size={17}/></button></div></div>
     <DetailAction icon={QrCode} label="QR 코드 보기" description="QR 이미지 저장 및 공유" onClick={()=>navigate("/items?item="+encodeURIComponent(selected.id)+"&view=qr")} isDark={isDark}/>
     {!selected.isShared&&<DetailAction icon={Pencil} label="정보 수정" description="이름, 사진, 카테고리 및 설명" onClick={()=>navigate("/items?edit="+encodeURIComponent(selected.id))} isDark={isDark}/>}
     <DetailAction icon={MapPin} label="스캔 위치 및 기록" description="QR 스캔 내역 확인" onClick={()=>navigate("/items?item="+encodeURIComponent(selected.id)+"&view=scans")} isDark={isDark}/>

    </div>
    {selected.isShared&&<p style={{fontSize:11.5,color:colors.subtle,textAlign:"center",margin:"12px 4px 0"}}><UsersRound size={13} style={{verticalAlign:"middle",marginRight:4}}/>공유받은 소지품은 소유자만 수정하거나 삭제할 수 있습니다.</p>}
   </section>
  </div>}
 </div>
}