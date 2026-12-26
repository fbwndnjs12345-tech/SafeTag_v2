import { useEffect, useState } from "react"
import { Link, useLocation } from "wouter"
import { useSearch as useBrowserSearch } from "wouter/use-browser-location"
import { ChevronRight, Briefcase, Smartphone, Wallet, Key, Trophy, Tag, QrCode, Pencil, MapPin, UsersRound, X, Search, SlidersHorizontal, Trash2, type LucideIcon } from "lucide-react"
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
const lostMarker="\n\n[SafeTag 분실 안내] "
function readLostNote(description:string){const index=description.lastIndexOf(lostMarker);return index<0?{base:description,note:""}:{base:description.slice(0,index),note:description.slice(index+lostMarker.length)}}
function CategoryGlyph({category,size=20}:{category:string;size?:number}){const value=category.toLowerCase();const Icon=/electronics|phone|tablet/.test(value)?Smartphone:/bag|backpack/.test(value)?Briefcase:/wallet/.test(value)?Wallet:/key/.test(value)?Key:/sports|bicycle/.test(value)?Trophy:Tag;return <Icon size={size}/>}
function ItemPhoto({item,size=48}:{item:DisplayItem;size?:number}){const [failed,setFailed]=useState(false);return <span className={`grid shrink-0 place-items-center overflow-hidden rounded-[16px] bg-[#E8F3FF] text-[#6B7684] ${size>=64?"h-16 w-16":"h-12 w-12"}`}>{item.imageUrl&&!failed?<img src={item.imageUrl} alt="" loading="lazy" onError={()=>setFailed(true)} className="h-full w-full object-cover"/>:<CategoryGlyph category={item.category} size={size*.42}/>}</span>}
function ItemRow({item,onOpen}:{item:DisplayItem;onOpen:()=>void}){
 const lost=item.status==="lost";const category=ITEM_CATEGORIES.find(c=>c.value===item.category)?.label??item.category
 return <button type="button" onClick={onOpen} className="flex w-full items-center justify-between gap-3 rounded-[22px] bg-white p-5 text-left text-[#191F28] transition-transform active:scale-[0.98]">
  <ItemPhoto item={item}/><span className="min-w-0 flex-1"><strong className="block truncate text-[16px] font-semibold text-[#191F28]">{item.name}</strong><span className="mt-1 flex flex-wrap items-center gap-1.5 text-[13px] text-[#6B7684]"><span>{category}</span><span>·</span><span className={`font-semibold ${lost?"text-[#F04452]":item.status==="recovered"?"text-[#12B76A]":"text-[#1B64DA"}`}>{lost?"분실 중":item.status==="recovered"?"찾음":"보호 중"}</span>{item.isShared&&<span className="text-[#3182F6]">공동 사용</span>}</span></span><span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${lost?"bg-[#FFEBEE] text-[#F04452]":"bg-[#E8F3FF] text-[#1B64DA]"}`}>{lost?"분실 중":item.status==="recovered"?"찾음":"보호 중"}</span><ChevronRight size={18} className="shrink-0 text-[#B0B8C1]"/>
 </button>
}
function DetailAction({icon:Icon,label,description,onClick,danger=false}:{icon:LucideIcon;label:string;description?:string;onClick:()=>void;danger?:boolean}){
 return <button type="button" onClick={onClick} className="flex w-full items-center gap-3 py-3.5 text-left text-[#191F28]">
  <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-[13px] ${danger?"bg-[#FFEBEE] text-[#F04452]":"bg-[#F2F4F6] text-[#475569]"}`}><Icon size={18}/></span>
  <span className="min-w-0 flex-1"><strong className={`block text-sm ${danger?"text-[#F04452]":"text-[#191F28]"}`}>{label}</strong>{description&&<span className="mt-1 block text-[13px] text-[#8B95A1]">{description}</span>}</span><ChevronRight size={18} className="text-[#B0B8C1]"/>
 </button>
}
export default function ItemsPage(){

 const searchQuery=useBrowserSearch();const [,navigate]=useLocation()
 const {data:items=[],isLoading,isError,error:itemsError,refetch}=useItems()
 const {data:sharedItems=[],isLoading:sharedLoading,isError:sharedError,error:sharedItemsError}=useMySharedItems()
 const [showSkeleton,setShowSkeleton]=useState(false)
 useEffect(()=>{if(!isLoading&&!sharedLoading){setShowSkeleton(false);return}const timer=window.setTimeout(()=>setShowSkeleton(true),150);return()=>window.clearTimeout(timer)},[isLoading,sharedLoading])
 const deleteItem=useDeleteItem();const updateStatus=useUpdateItemStatus();const setQrActive=useSetQrActive();const updateItem=useUpdateItem()
 const [statusFilter,setStatusFilter]=useState("all");const [categoryFilter,setCategoryFilter]=useState("all");const [searchText,setSearchText]=useState("");const [sortOrder,setSortOrder]=useState<"latest"|"name">("latest");const [filterSheetOpen,setFilterSheetOpen]=useState(false)
 const [quota,setQuota]=useState<ItemQuota|null>(null);useEffect(()=>{let active=true;fetchItemQuota().then(value=>{if(active)setQuota(value)}).catch(()=>undefined);return()=>{active=false}},[])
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
 return <div className="px-4 pt-4 text-[#191F28] antialiased sm:px-6 lg:px-10 lg:pt-8">
  <div className="mx-auto max-w-6xl space-y-5">
   <header className="flex items-center justify-between gap-3">
    <h1 className="text-[24px] font-bold tracking-tight text-[#191F28]">내 물건</h1>
    <div className="flex items-center gap-3"><span className="text-right"><strong className="block whitespace-nowrap text-[20px] font-bold text-[#3182F6]">{displayItems.length}개</strong><span className="block text-xs text-[#6B7684]">무료 등록 {quota?quota.itemCount+"/"+quota.itemLimit:"—/3"}</span></span><Link href="/register" className="hidden min-h-11 items-center rounded-xl bg-[#3182F6] px-4 text-sm font-bold text-white no-underline lg:inline-flex">물건 등록</Link></div>
   </header>
   <main className="space-y-4">
    <div className="flex items-center gap-2">
     <div className="flex h-[50px] min-w-0 flex-1 items-center rounded-[16px] bg-white px-4">
      <Search size={18} className="mr-2 shrink-0 text-[#8B95A1]"/>
      <input type="search" value={searchText} onChange={e=>setSearchText(e.target.value)} placeholder="물건 이름, 브랜드, 카테고리 검색" aria-label="물건 이름, 브랜드, 카테고리 검색" className="h-full min-w-0 flex-1 bg-transparent text-[15px] text-[#191F28] outline-none placeholder:text-[#8B95A1]"/>
      {searchText.length>0&&<button type="button" aria-label="검색어 초기화" onClick={()=>setSearchText("")} className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#F2F4F6] text-sm text-[#6B7684]">✕</button>}
     </div>
     <button type="button" aria-label="필터 및 정렬 열기" aria-expanded={filterSheetOpen} onClick={()=>setFilterSheetOpen(true)} className="relative flex h-[50px] w-[50px] shrink-0 items-center justify-center rounded-[16px] bg-white text-[#191F28]">
      <SlidersHorizontal size={19}/>{(statusFilter!=="all"||categoryFilter!=="all"||sortOrder!=="latest")&&<span aria-label="필터 적용 중" className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#3182F6]"/>}
     </button>
    </div>
    {sharedError&&<ErrorDiagnosticView error={sharedItemsError} onRetry={()=>window.location.reload()} />}
    {isError?<ErrorDiagnosticView error={itemsError} onRetry={()=>void refetch()} />
    :(isLoading||sharedLoading)&&showSkeleton?<div aria-label="소지품 불러오는 중" className="space-y-3">{[0,1,2,3].map(i=><div key={i} className="flex items-center gap-3 rounded-[22px] bg-white p-5"><span className="h-12 w-12 animate-pulse rounded-[16px] bg-[#F2F4F6]"/><span className="flex-1 space-y-2"><span className="block h-4 w-1/2 animate-pulse rounded bg-[#F2F4F6]"/><span className="block h-3 w-1/3 animate-pulse rounded bg-[#F2F4F6]"/></span></div>)}</div>:isLoading||sharedLoading?<div className="h-0" aria-hidden="true"/>
    :filtered.length===0?<div className="rounded-[24px] bg-white px-5 py-12 text-center"><span className="mx-auto grid h-14 w-14 place-items-center rounded-[18px] bg-[#E8F3FF] text-[#3182F6]"><Tag size={25}/></span><h2 className="mt-4 text-base font-bold text-[#191F28]">{displayItems.length?"검색 결과가 없어요":"등록된 소지품이 없어요"}</h2><p className="mb-4 mt-1 text-[13px] text-[#8B95A1]">{displayItems.length?"검색어나 필터를 변경해 보세요":"첫 번째 SafeTag QR 태그를 연결해 보세요."}</p>{displayItems.length>0&&<button type="button" onClick={()=>{setSearchText("");setCategoryFilter("all");setStatusFilter("all")}} className="min-h-11 rounded-[12px] bg-[#E8F3FF] px-4 text-sm font-bold text-[#3182F6]">필터 초기화</button>}{!displayItems.length&&<Link href="/register" className="inline-flex h-11 items-center rounded-[12px] bg-[#3182F6] px-4 text-sm font-semibold text-white no-underline">소지품 등록하기</Link>}</div>
    :<div className="grid grid-cols-1 gap-3 xl:grid-cols-2">{filtered.map(item=><ItemRow key={(item.isShared?"shared-":"owned-")+item.id} item={item} onOpen={()=>setSelectedId(item.id)}/>)}</div>}
   </main>
  </div>
  {filterSheetOpen&&<div role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)setFilterSheetOpen(false)}} className="fixed inset-0 z-[90] flex items-end justify-center bg-[#191F28]/40">
   <section role="dialog" aria-modal="true" aria-label="소지품 필터 및 정렬" className="max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-t-[28px] bg-white p-6 pb-[calc(24px+env(safe-area-inset-bottom))] text-[#191F28]">
    <div className="mx-auto mb-5 h-1 w-9 rounded-full bg-[#D8DDE3]"/>
    <div className="mb-6 flex items-center justify-between"><strong className="text-lg font-bold">필터 및 정렬</strong><button type="button" onClick={()=>{setStatusFilter("all");setCategoryFilter("all");setSortOrder("latest")}} className="min-h-11 px-2 text-sm font-bold text-[#3182F6]">초기화</button></div>
    <div className="mb-6"><h3 className="mb-3 text-sm font-bold">정렬 기준</h3><div className="grid grid-cols-2 gap-2">{([{value:"latest",label:"최신 등록순"},{value:"name",label:"이름순"}] as const).map(option=><button key={option.value} type="button" aria-pressed={sortOrder===option.value} onClick={()=>setSortOrder(option.value)} className={`min-h-11 rounded-[14px] border-0 text-sm font-semibold ${sortOrder===option.value?"bg-[#E8F3FF] text-[#1B64DA]":"bg-[#F2F4F6] text-[#6B7684]"}`}>{option.label}</button>)}</div></div>
    <div className="mb-6"><h3 className="mb-3 text-sm font-bold">보호 상태</h3><div className="grid grid-cols-3 gap-2">{([{value:"all",label:"전체"},{value:"safe",label:"보호 중"},{value:"lost",label:"분실 중"}] as const).map(option=><button key={option.value} type="button" aria-pressed={statusFilter===option.value} onClick={()=>setStatusFilter(option.value)} className={`min-h-11 rounded-[14px] border-0 text-sm font-semibold ${statusFilter===option.value?"bg-[#E8F3FF] text-[#1B64DA]":"bg-[#F2F4F6] text-[#6B7684]"}`}>{option.label}</button>)}</div></div>
    <div className="mb-6"><h3 className="mb-3 text-sm font-bold">카테고리</h3><div className="grid grid-cols-3 gap-2">{categoryOptions.map(([value,label])=><button key={value} type="button" aria-pressed={categoryFilter===value} onClick={()=>setCategoryFilter(value)} className={`min-h-11 rounded-[14px] border-0 px-1 text-[13px] font-semibold ${categoryFilter===value?"bg-[#E8F3FF] text-[#1B64DA]":"bg-[#F2F4F6] text-[#6B7684]"}`}>{label}</button>)}</div></div>
    <button type="button" onClick={()=>setFilterSheetOpen(false)} className="h-[54px] w-full rounded-[16px] bg-[#3182F6] text-[15px] font-semibold text-white">{filtered.length}개의 소지품 보기</button>
   </section>
  </div>}
  {selected&&<div role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)closeSheet()}} className="fixed inset-0 z-[80] flex items-end justify-center bg-[#191F28]/40">
   <section role="dialog" aria-modal="true" aria-label={selected.name+" 관리"} className="max-h-[90dvh] w-full max-w-lg space-y-3 overflow-y-auto rounded-t-[28px] bg-white p-6 pb-[calc(24px+env(safe-area-inset-bottom))] text-[#191F28]">
    <div className="mx-auto h-1 w-9 rounded-full bg-[#D8DDE3]"/>
    <div className="flex items-center justify-between"><strong className="text-lg font-bold">소지품 관리</strong><button type="button" aria-label="닫기" onClick={closeSheet} className="grid h-11 w-11 place-items-center rounded-full bg-[#F2F4F6] text-[#6B7684]"><X size={18}/></button></div>
    <div className="flex items-center gap-3 rounded-[22px] bg-[#F2F4F6] p-4">
     <ItemPhoto item={selected} size={64}/><div className="min-w-0 flex-1"><strong className="block truncate text-[17px] font-bold">{selected.name}</strong><span className="mt-1 block text-[13px] text-[#6B7684]">{selectedCategory}</span><span className={`mt-1 block text-[13px] font-bold ${selected.status==="lost"?"text-[#F04452]":"text-[#1B64DA]"}`}>{selected.status==="lost"?"분실 중":selected.status==="recovered"?"찾음":"보호 중"}</span></div>
    </div>
    {!selected.isShared&&<div className="rounded-[20px] bg-[#F2F4F6] p-4">
     <div className="flex items-center justify-between gap-3"><div><strong className="text-sm font-bold">분실 상태</strong><p className="mt-1 text-[13px] text-[#6B7684]">{selected.status==="lost"?"분실 신고가 활성화되었습니다":"현재 안전하게 보호 중입니다"}</p></div><button type="button" role="switch" aria-checked={selected.status==="lost"} disabled={updateStatus.isPending||updateItem.isPending} onClick={()=>void toggleLost()} className={`flex h-8 w-[52px] shrink-0 items-center rounded-full p-1 disabled:opacity-50 ${selected.status==="lost"?"justify-end bg-[#F04452]":"justify-start bg-[#D8DDE3]"}`}><span className="h-6 w-6 rounded-full bg-white"/></button></div>
     {selected.status==="lost"&&<div className="mt-4"><label htmlFor="lost-note" className="mb-2 block text-[13px] font-bold">습득자에게 보여줄 분실 긴급 메모</label><textarea id="lost-note" value={memoDraft} onChange={e=>setMemoDraft(e.target.value)} maxLength={250} rows={3} placeholder="예: 검정 케이스가 씌워져 있습니다. 발견하시면 연락 부탁드립니다." className="min-h-20 w-full resize-y rounded-[14px] bg-white p-3 text-[13px] text-[#191F28] outline-none placeholder:text-[#8B95A1]"/><button type="button" disabled={updateItem.isPending} onClick={()=>void saveLostMemo()} className="mt-3 h-[54px] w-full rounded-[16px] bg-[#3182F6] font-semibold text-white disabled:opacity-50">{updateItem.isPending?"저장 중...":"긴급 메모 저장"}</button><p className="mt-2 text-[12px] leading-relaxed text-[#8B95A1]">기존 물건 설명은 유지되며, 긴급 메모는 공개 QR 안내의 설명에 함께 표시됩니다.</p></div>}
    </div>}
    {!selected.isShared&&<div className="rounded-[20px] bg-[#F2F4F6] p-4"><div className="flex items-center justify-between gap-3"><div><strong className="text-sm font-bold">QR 스티커 사용 상태</strong><p className="mt-1 text-[13px] text-[#6B7684]">{selected.qrActive?"스티커가 활성화되어 있어요.":"일시 정지된 태그입니다."}</p></div><button type="button" role="switch" aria-checked={selected.qrActive} disabled={setQrActive.isPending} onClick={()=>setQrActive.mutate({id:selected.id,active:!selected.qrActive})} className={`flex h-8 w-[52px] shrink-0 items-center rounded-full p-1 disabled:opacity-50 ${selected.qrActive?"justify-end bg-[#3182F6]":"justify-start bg-[#D8DDE3]"}`}><span className="h-6 w-6 rounded-full bg-white"/></button></div></div>}
    <div className="rounded-[20px] bg-[#F2F4F6] px-4 py-1">
     <DetailAction icon={QrCode} label="QR 코드 보기" description="QR 이미지 저장 및 공유" onClick={()=>navigate("/items?item="+encodeURIComponent(selected.id)+"&view=qr")}/>
     {!selected.isShared&&<DetailAction icon={Pencil} label="정보 수정" description="이름, 사진, 카테고리 및 설명" onClick={()=>navigate("/items?edit="+encodeURIComponent(selected.id))}/>}
     <DetailAction icon={MapPin} label="스캔 위치 및 기록" description="QR 스캔 내역 확인" onClick={()=>navigate("/items?item="+encodeURIComponent(selected.id)+"&view=scans")}/>
    </div>
    {selected.isShared?<p className="px-2 text-center text-[13px] text-[#8B95A1]"><UsersRound size={13} className="mr-1 inline-block align-middle"/>공유받은 소지품은 소유자만 수정하거나 삭제할 수 있습니다.</p>:<button type="button" onClick={()=>setDeleteId(selected.id)} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-[14px] bg-[#FFEBEE] text-sm font-semibold text-[#F04452]"><Trash2 size={17}/> 소지품 삭제</button>}
   </section>
  </div>}
  {deleteId&&<div role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)setDeleteId(null)}} className="fixed inset-0 z-[110] flex items-center justify-center bg-[#191F28]/50 px-5">
   <section role="alertdialog" aria-modal="true" aria-label="소지품 삭제 확인" className="w-full max-w-sm rounded-[24px] bg-white p-6 text-[#191F28]">
    <h2 className="text-lg font-bold">소지품을 삭제할까요?</h2><p className="mt-2 text-sm leading-relaxed text-[#6B7684]">삭제한 소지품은 목록에서 제거되며 되돌릴 수 없습니다.</p>
    <div className="mt-6 grid grid-cols-2 gap-2"><button type="button" onClick={()=>setDeleteId(null)} className="h-[50px] rounded-[14px] bg-[#F2F4F6] text-sm font-semibold text-[#475569]">취소</button><button type="button" onClick={confirmDelete} disabled={deleteItem.isPending} className="h-[50px] rounded-[14px] bg-[#F04452] text-sm font-semibold text-white disabled:opacity-50">{deleteItem.isPending?"삭제 중...":"삭제하기"}</button></div>
   </section>
  </div>}
 </div>
}
