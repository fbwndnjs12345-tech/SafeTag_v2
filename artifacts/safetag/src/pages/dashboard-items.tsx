import { useState } from "react"
import { Link, useLocation } from "wouter"
import { useSearch as useBrowserSearch } from "wouter/use-browser-location"
import { MoreVertical, Pencil, Trash2, Eye, PlusCircle, Search, Package, ImageOff, MapPin, UsersRound } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { EmptyState } from "@/components/ui/feedback"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ITEM_CATEGORIES, ITEM_STATUSES } from "@/constants"
import { useItems, useDeleteItem, useItemQuota } from "@/hooks/use-items"
import { useMySharedItems } from "@/hooks/use-item-sharing"
import type { Item } from "@/types"
import DashboardEditItemPage from "@/pages/dashboard-edit-item"

const categoryLabel = (cat: string) => ITEM_CATEGORIES.find((c) => c.value === cat)?.label ?? cat
const dateLabel = (iso: string) => new Date(iso).toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric" })
type DisplayItem = Item & { isShared?: boolean; ownerName?: string; ownerEmail?: string }

function ItemCard({ item, onDelete }: { item: DisplayItem; onDelete: (id: string) => void }) {
  const [, setLocation] = useLocation()
  const statusInfo = ITEM_STATUSES[item.status]
  const badgeVariant: "success" | "destructive" | "default" = item.status === "active" ? "success" : item.status === "lost" ? "destructive" : "default"
  return <Card className="overflow-hidden hover:shadow-soft-lg transition-all group"><div className="relative h-40 bg-gradient-to-br from-muted to-accent flex items-center justify-center overflow-hidden">{item.imageUrl ? <img src={item.imageUrl} alt={item.name} className="h-full w-full object-cover" loading="lazy" /> : <ImageOff className="h-12 w-12 text-muted-foreground/30 group-hover:text-muted-foreground/50 transition-colors" />}<div className="absolute top-3 left-3 flex items-center gap-2"><Badge variant={badgeVariant} className="text-xs shadow-soft">{statusInfo?.label ?? item.status}</Badge>{item.isShared && <Badge variant="secondary" className="gap-1 text-xs"><UsersRound className="h-3 w-3" />공동 사용</Badge>}</div>{!item.isShared && <div className="absolute top-3 right-3"><DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label={`${item.name} 메뉴`} className="h-8 w-8 rounded-xl bg-background/80 backdrop-blur-sm hover:bg-background shadow-soft"><MoreVertical className="h-4 w-4" /></Button></DropdownMenuTrigger><DropdownMenuContent align="end" className="w-44"><DropdownMenuItem asChild><Link href={`/dashboard/items/${item.id}/qr`} className="gap-2 cursor-pointer"><Eye className="h-4 w-4" />자세히 보기</Link></DropdownMenuItem><DropdownMenuItem asChild><Link href={`/dashboard/items/${item.id}/scans`} className="gap-2 cursor-pointer"><MapPin className="h-4 w-4" />스캔 위치</Link></DropdownMenuItem><DropdownMenuItem className="gap-2 cursor-pointer" onSelect={() => setLocation(`/dashboard/items?edit=${item.id}`)}><Pencil className="h-4 w-4" />수정</DropdownMenuItem><DropdownMenuSeparator /><DropdownMenuItem className="gap-2 cursor-pointer text-destructive focus:text-destructive focus:bg-destructive/10" onClick={() => onDelete(item.id)}><Trash2 className="h-4 w-4" />삭제</DropdownMenuItem></DropdownMenuContent></DropdownMenu></div>}</div><CardContent className="p-4 space-y-3"><div><h3 className="font-semibold text-sm leading-tight truncate">{item.name}</h3><p className="text-xs text-muted-foreground mt-0.5">{item.isShared ? `소유자: ${item.ownerName ?? item.ownerEmail ?? "알 수 없음"}` : dateLabel(item.createdAt)}</p>{item.isShared && item.ownerEmail && <p className="text-xs text-muted-foreground mt-0.5 break-all">{item.ownerEmail}</p>}</div><div className="flex items-center gap-2 flex-wrap"><span className="text-xs bg-muted text-muted-foreground rounded-lg px-2 py-0.5">{categoryLabel(item.category)}</span>{item.color && <span className="text-xs bg-muted text-muted-foreground rounded-lg px-2 py-0.5">{item.color}</span>}</div>{item.isShared ? <Link href={`/dashboard/items/${item.id}/qr`}><Button variant="outline" size="sm" className="w-full gap-1.5 text-xs"><Eye className="h-3.5 w-3.5" />물품 확인</Button></Link> : <div className="grid grid-cols-2 gap-2 pt-1"><Link href={`/dashboard/items/${item.id}/qr`}><Button variant="outline" size="sm" className="w-full gap-1.5 text-xs"><Eye className="h-3.5 w-3.5" />보기</Button></Link><Link href={`/dashboard/items/${item.id}/scans`}><Button variant="outline" size="sm" className="w-full gap-1.5 text-xs"><MapPin className="h-3.5 w-3.5" />위치</Button></Link></div>}</CardContent></Card>
}

function ItemCardSkeleton() { return <Card className="overflow-hidden"><Skeleton className="h-40 w-full rounded-none" /><CardContent className="p-4 space-y-3"><div className="space-y-1.5"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-3 w-1/3" /></div><div className="flex gap-2"><Skeleton className="h-5 w-16 rounded-lg" /><Skeleton className="h-5 w-12 rounded-lg" /></div><div className="grid grid-cols-2 gap-2 pt-1"><Skeleton className="h-8 rounded-xl" /><Skeleton className="h-8 rounded-xl" /></div></CardContent></Card> }

export default function ItemsPage() {
  const searchQuery = useBrowserSearch()
  const { data: items = [], isLoading, isError } = useItems()
  const { data: quota, isLoading: quotaLoading } = useItemQuota()
  const { data: sharedItems = [], isLoading: sharedItemsLoading, isError: sharedItemsError } = useMySharedItems()
  const deleteItem = useDeleteItem()
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [categoryFilter, setCategoryFilter] = useState("all")
  const [sourceFilter, setSourceFilter] = useState("all")
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const editId = new URLSearchParams(searchQuery).get("edit")
  if (editId) return <DashboardEditItemPage itemId={editId} />

  const ownDisplayItems: DisplayItem[] = items.map((item) => ({ ...item, isShared: false }))
  const sharedDisplayItems: DisplayItem[] = sharedItems.map((item) => ({
    id: item.id,
    name: item.name,
    description: item.description,
    category: item.category as Item["category"],
    brand: item.brand,
    color: item.color,
    status: item.status as Item["status"],
    imageUrl: item.imageUrl,
    qrToken: item.qrToken,
    qrActive: item.qrActive,
    qrDesign: item.qrDesign,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
    userId: item.userId,
    isShared: true,
    ownerName: item.ownerName,
    ownerEmail: item.ownerEmail,
  }))
  const displayItems = Array.from(new Map([...ownDisplayItems, ...sharedDisplayItems].map((item) => [item.id, item])).values())
  const filtered = displayItems.filter((item) => {
    const query = search.toLowerCase()
    const matchSearch = item.name.toLowerCase().includes(query) || item.description.toLowerCase().includes(query) || (item.ownerName ?? "").toLowerCase().includes(query) || (item.ownerEmail ?? "").toLowerCase().includes(query)
    const matchStatus = statusFilter === "all" || item.status === statusFilter
    const matchCategory = categoryFilter === "all" || item.category === categoryFilter
    const matchSource = sourceFilter === "all" || (sourceFilter === "owned" && !item.isShared) || (sourceFilter === "shared" && item.isShared)
    return matchSearch && matchStatus && matchCategory && matchSource
  })
  const confirmDelete = () => { if (deleteId) { deleteItem.mutate(deleteId); setDeleteId(null) } }
  const hasNoItemsAtAll = !isLoading && !sharedItemsLoading && displayItems.length === 0
  const itemCount = quota?.itemCount ?? items.length
  const itemLimit = quota?.itemLimit ?? 5
  const atLimit = !quotaLoading && itemCount >= itemLimit
  const statusOptions = ["all", "active", "lost", "recovered"]
  const sourceOptions = ["all", "owned", "shared"]
  const hasActiveFilters = search.trim().length > 0 || statusFilter !== "all" || categoryFilter !== "all" || sourceFilter !== "all"
  const resetFilters = () => { setSearch(""); setStatusFilter("all"); setCategoryFilter("all"); setSourceFilter("all") }

  return <div className="space-y-6 max-w-6xl mx-auto animate-fade-in">
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"><div><h1 className="text-2xl font-extrabold">내 물건</h1><p className="text-muted-foreground text-sm mt-0.5">{isLoading || sharedItemsLoading ? "불러오는 중..." : `총 ${displayItems.length}개 표시됨`}</p></div><div className="flex flex-col gap-2 sm:flex-row"><Link href="/dashboard/transfers"><Button variant="outline" className="gap-2 w-full sm:w-auto"><UsersRound className="h-4 w-4" />공유 · 양도</Button></Link><Link href="/dashboard/register" className={atLimit ? "pointer-events-none" : ""}><Button disabled={atLimit} className="gap-2 w-full sm:w-auto"><PlusCircle className="h-4 w-4" />{atLimit ? "등록 한도 도달" : "물건 등록"}</Button></Link></div></div>
    <div className={`rounded-2xl border p-4 ${atLimit ? "border-destructive/30 bg-destructive/5" : "border-border bg-card"}`}><div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between"><p className="text-sm font-semibold">내 물품 등록</p><p className="text-lg font-bold">{quotaLoading ? "-" : `${itemCount} / ${itemLimit}`}</p></div><p className="mt-1 text-xs text-muted-foreground">{atLimit ? `물품 등록 한도에 도달했습니다. 현재 등록 가능한 물품은 최대 ${itemLimit}개입니다.` : `현재 최대 ${itemLimit}개의 물품을 등록할 수 있습니다.`}</p></div>
    {sharedItemsError && <div className="rounded-2xl border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive">공동 사용 중인 물품을 불러오지 못했습니다. 잠시 후 다시 시도해주세요.</div>}
    {isError && <div className="rounded-2xl border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive">물건 목록을 불러오지 못했습니다. 잠시 후 다시 시도해주세요.</div>}
    {!hasNoItemsAtAll && <Card className="border-border/80 shadow-soft-sm"><CardContent className="p-4 sm:p-5 space-y-5">
      <div className="space-y-2"><div><h2 className="text-sm font-semibold">물품 찾기</h2><p className="text-xs text-muted-foreground mt-0.5">물건 이름, 설명 또는 소유자로 빠르게 찾아보세요.</p></div><div className="relative"><Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" /><Input placeholder="물건 이름, 설명 또는 소유자 검색..." aria-label="물건 검색" className="h-11 pl-10 pr-3" value={search} onChange={(e) => setSearch(e.target.value)} /></div></div>
      <div className="space-y-2"><div><p className="text-sm font-semibold">물품 구분</p><p className="text-xs text-muted-foreground mt-0.5">내 물건과 공동 사용 물품을 구분합니다.</p></div><div className="grid grid-cols-3 gap-2">{sourceOptions.map((source) => { const count = source === "all" ? displayItems.length : source === "owned" ? ownDisplayItems.length : sharedDisplayItems.length; const label = source === "all" ? "전체" : source === "owned" ? "내 물건" : "공동 사용"; const selected = sourceFilter === source; return <button type="button" key={source} onClick={() => setSourceFilter(source)} aria-pressed={selected} className={`min-w-0 min-h-11 rounded-xl border px-2.5 sm:px-3 py-2 flex items-center justify-center gap-1.5 sm:gap-2 text-xs sm:text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 ${selected ? "border-primary bg-primary text-primary-foreground shadow-soft" : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"}`}><span className="min-w-0 truncate">{label}</span><span className={`shrink-0 inline-flex min-w-5 h-5 items-center justify-center rounded-full px-1.5 text-[11px] leading-none ${selected ? "bg-primary-foreground/15 text-primary-foreground" : "bg-muted text-muted-foreground"}`}>{count}</span></button> })}</div></div>
      <div className="space-y-3"><div><p className="text-sm font-semibold">필터</p><p className="text-xs text-muted-foreground mt-0.5">상태와 카테고리로 결과를 좁혀보세요.</p></div><div className="grid grid-cols-1 sm:grid-cols-2 gap-4"><div className="space-y-2"><label className="text-sm font-semibold" htmlFor="item-status-filter">상태</label><Select value={statusFilter} onValueChange={setStatusFilter}><SelectTrigger id="item-status-filter" className="h-10"><SelectValue placeholder="모든 상태" /></SelectTrigger><SelectContent><SelectItem value="all">모든 상태</SelectItem>{statusOptions.filter((status) => status !== "all").map((status) => { const label = ITEM_STATUSES[status as keyof typeof ITEM_STATUSES]?.label ?? status; return <SelectItem key={status} value={status}>{label}</SelectItem> })}</SelectContent></Select></div><div className="space-y-2"><label className="text-sm font-semibold" htmlFor="item-category-filter">카테고리</label><Select value={categoryFilter} onValueChange={setCategoryFilter}><SelectTrigger id="item-category-filter" className="h-10"><SelectValue placeholder="모든 카테고리" /></SelectTrigger><SelectContent><SelectItem value="all">모든 카테고리</SelectItem>{ITEM_CATEGORIES.map((cat) => <SelectItem key={cat.value} value={cat.value}>{cat.label}</SelectItem>)}</SelectContent></Select></div></div></div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-t pt-4"><div className="min-w-0"><p className="text-sm font-semibold">{search.trim() ? "검색 결과" : "표시 결과"} <span className="ml-1 text-primary">{filtered.length}개</span></p>{hasActiveFilters ? <p className="mt-0.5 text-xs text-muted-foreground">현재 선택한 검색 및 필터 조건이 적용되었습니다.</p> : <p className="mt-0.5 text-xs text-muted-foreground">전체 {displayItems.length}개의 물품을 표시하고 있습니다.</p>}</div>{hasActiveFilters && <Button type="button" variant="ghost" size="sm" className="shrink-0 self-start sm:self-auto" onClick={resetFilters}>필터 초기화</Button>}</div>
    </CardContent></Card>}
    {isLoading || sharedItemsLoading ? <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">{Array.from({ length: 4 }).map((_, i) => <ItemCardSkeleton key={i} />)}</div> : hasNoItemsAtAll ? <EmptyState icon={<Package className="h-8 w-8" />} title="아직 등록되거나 공유받은 물건이 없습니다." description="첫 물건을 등록하거나 다른 SafeTag 사용자와 물품을 공동 사용해보세요." action={<Link href="/dashboard/register"><Button className="gap-2"><PlusCircle className="h-4 w-4" />첫 물건 등록하기</Button></Link>} /> : filtered.length === 0 ? <EmptyState icon={<Package className="h-8 w-8" />} title="물건이 없습니다" description="현재 검색 및 필터 조건에 맞는 물건이 없습니다." action={<Button variant="outline" onClick={resetFilters}>필터 초기화</Button>} /> : <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">{filtered.map((item) => <ItemCard key={item.id} item={item} onDelete={(id) => setDeleteId(id)} />)}</div>}
    <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>물건을 삭제하시겠어요?</AlertDialogTitle><AlertDialogDescription>이 작업은 취소할 수 없습니다. 물건과 관련된 QR코드도 함께 삭제됩니다.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel className="!bg-background !text-black !opacity-100 !visible !overflow-visible" style={{ color: "#000000", backgroundColor: "#ffffff", opacity: 1, visibility: "visible", overflow: "visible" }}>취소</AlertDialogCancel><AlertDialogAction onClick={confirmDelete} className="bg-destructive text-white hover:bg-destructive/90">삭제</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </div>
}
