import { useState } from "react"
import type { MouseEvent as ReactMouseEvent, KeyboardEvent as ReactKeyboardEvent } from "react"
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
import { PageHeader } from "@/components/ui/page-header"
import { ITEM_CATEGORIES, ITEM_STATUSES } from "@/constants"
import { useItems, useDeleteItem, useItemQuota } from "@/hooks/use-items"
import { useMySharedItems } from "@/hooks/use-item-sharing"
import type { Item } from "@/types"
import DashboardEditItemPage from "@/pages/dashboard-edit-item"
import DashboardItemQrPage from "@/pages/dashboard-item-qr"
import DashboardItemScansPage from "@/pages/dashboard-item-scans"
import DashboardEditScanPage from "@/pages/dashboard-edit-scan"

const categoryLabel = (cat: string) => ITEM_CATEGORIES.find((c) => c.value === cat)?.label ?? cat
const dateLabel = (iso: string) => new Date(iso).toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric" })
type DisplayItem = Item & { isShared?: boolean; ownerName?: string; ownerEmail?: string }

function ItemCard({ item, onDelete }: { item: DisplayItem; onDelete: (id: string) => void }) {
  const [, setLocation] = useLocation()
  const statusInfo = ITEM_STATUSES[item.status]
  const badgeVariant: "success" | "destructive" | "default" = item.status === "active" ? "success" : item.status === "lost" ? "destructive" : "default"
  const openItem = () => setLocation(`/dashboard/items?item=${encodeURIComponent(item.id)}&view=qr`)
  const handleCardClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement
    if (target.closest("a,button,input,select,textarea,[role=\"button\"]")) return
    openItem()
  }
  const handleCardKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Enter" && event.key !== " ") return
    if ((event.target as HTMLElement).closest("a,button,input,select,textarea,[role=\"button\"]")) return
    event.preventDefault()
    openItem()
  }
  return <Card onClick={handleCardClick} onKeyDown={handleCardKeyDown} role="link" tabIndex={0} aria-label={`${item.name} 자세히 보기`} className="h-full cursor-pointer overflow-hidden border-border/80 shadow-soft-sm hover:shadow-soft-lg transition-all duration-200 group flex flex-col">
    <div className="relative h-44 xs:h-48 sm:h-44 md:h-48 lg:h-52 bg-gradient-to-br from-muted to-accent flex items-center justify-center overflow-hidden shrink-0">
      {item.imageUrl ? <img src={item.imageUrl} alt={item.name} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]" loading="lazy" /> : <ImageOff className="h-11 w-11 sm:h-12 sm:w-12 text-muted-foreground/30 group-hover:text-muted-foreground/50 transition-colors" />}
      <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2"><div className="flex min-w-0 flex-wrap items-center gap-1.5"><Badge variant={badgeVariant} className="text-[11px] sm:text-xs shadow-soft">{statusInfo?.label ?? item.status}</Badge>{item.isShared && <Badge variant="secondary" className="gap-1 text-[11px] sm:text-xs"><UsersRound className="h-3 w-3" />공동 사용</Badge>}</div>{!item.isShared && <DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label={`${item.name} 메뉴`} className="h-8 w-8 shrink-0 rounded-xl bg-background/80 backdrop-blur-sm hover:bg-background shadow-soft"><MoreVertical className="h-4 w-4" /></Button></DropdownMenuTrigger><DropdownMenuContent align="end" className="w-44"><DropdownMenuItem asChild><Link href={`/dashboard/items?item=${encodeURIComponent(item.id)}&view=qr`} className="gap-2 cursor-pointer"><Eye className="h-4 w-4" />자세히 보기</Link></DropdownMenuItem><DropdownMenuItem asChild><Link href={`/dashboard/items?item=${encodeURIComponent(item.id)}&view=scans`} className="gap-2 cursor-pointer"><MapPin className="h-4 w-4" />스캔 위치</Link></DropdownMenuItem><DropdownMenuItem className="gap-2 cursor-pointer" onSelect={() => setLocation(`/dashboard/items?edit=${item.id}`)}><Pencil className="h-4 w-4" />수정</DropdownMenuItem><DropdownMenuSeparator /><DropdownMenuItem className="gap-2 cursor-pointer text-destructive focus:text-destructive focus:bg-destructive/10" onClick={() => onDelete(item.id)}><Trash2 className="h-4 w-4" />삭제</DropdownMenuItem></DropdownMenuContent></DropdownMenu>}</div>
    </div>
    <CardContent className="flex flex-1 flex-col p-3.5 sm:p-4">
      <div className="flex flex-1 flex-col justify-center min-h-0 gap-3.5 translate-y-1 sm:translate-y-1.5">
        <div className="min-w-0">
          <h3 className="font-semibold text-sm sm:text-[15px] leading-tight truncate">{item.name}</h3>
          <p className="text-xs text-muted-foreground mt-1 truncate">{item.isShared ? `소유자: ${item.ownerName ?? item.ownerEmail ?? "알 수 없음"}` : dateLabel(item.createdAt)}</p>
          {item.isShared && item.ownerEmail && <p className="text-xs text-muted-foreground mt-0.5 break-all">{item.ownerEmail}</p>}
        </div>
        <div className="flex items-center gap-1.5 flex-wrap min-h-6">
          <span className="text-[11px] sm:text-xs bg-muted text-muted-foreground rounded-lg px-2 py-1">{categoryLabel(item.category)}</span>
          {item.color && <span className="text-[11px] sm:text-xs bg-muted text-muted-foreground rounded-lg px-2 py-1">{item.color}</span>}
        </div>
      </div>
      {item.isShared ? <Link href={`/dashboard/items?item=${encodeURIComponent(item.id)}&view=qr`} className="mt-3"><Button variant="outline" size="sm" className="w-full min-h-9 gap-1.5 text-xs"><Eye className="h-3.5 w-3.5" />물품 확인</Button></Link> : <div className="grid grid-cols-2 gap-2 pt-3"><Link href={`/dashboard/items?item=${encodeURIComponent(item.id)}&view=qr`}><Button variant="outline" size="sm" className="w-full min-h-9 gap-1.5 text-xs"><Eye className="h-3.5 w-3.5" />보기</Button></Link><Link href={`/dashboard/items?item=${encodeURIComponent(item.id)}&view=scans`}><Button variant="outline" size="sm" className="w-full min-h-9 gap-1.5 text-xs"><MapPin className="h-3.5 w-3.5" />위치</Button></Link></div>}
    </CardContent>
  </Card>
}
function ItemCardSkeleton() { return <Card className="overflow-hidden"><Skeleton className="h-44 sm:h-44 md:h-48 lg:h-52 w-full rounded-none" /><CardContent className="p-3.5 sm:p-4 space-y-3"><div className="space-y-1.5"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-3 w-1/3" /></div><div className="flex gap-2"><Skeleton className="h-5 w-16 rounded-lg" /><Skeleton className="h-5 w-12 rounded-lg" /></div><div className="grid grid-cols-2 gap-2 pt-1"><Skeleton className="h-9 rounded-xl" /><Skeleton className="h-9 rounded-xl" /></div></CardContent></Card> }

export default function ItemsPage() {
  const searchQuery = useBrowserSearch(); const { data: items = [], isLoading, isError } = useItems(); const { data: quota, isLoading: quotaLoading } = useItemQuota(); const { data: sharedItems = [], isLoading: sharedItemsLoading, isError: sharedItemsError } = useMySharedItems(); const deleteItem = useDeleteItem()
  const [search, setSearch] = useState(""); const [statusFilter, setStatusFilter] = useState("all"); const [categoryFilter, setCategoryFilter] = useState("all"); const [sourceFilter, setSourceFilter] = useState("all"); const [deleteId, setDeleteId] = useState<string | null>(null)
  const searchParams = new URLSearchParams(searchQuery); const editId = searchParams.get("edit"); const itemViewId = searchParams.get("item"); const itemView = searchParams.get("view"); if (editId) return <DashboardEditItemPage itemId={editId} />; if (itemViewId && itemView === "qr") return <DashboardItemQrPage />; if (itemViewId && itemView === "scans") return <DashboardItemScansPage />; const scanEditId = searchParams.get("scan"); if (itemViewId && scanEditId && itemView === "scan-edit") return <DashboardEditScanPage />
  const ownDisplayItems: DisplayItem[] = items.map((item) => ({ ...item, isShared: false })); const sharedDisplayItems: DisplayItem[] = sharedItems.map((item) => ({ id: item.id, name: item.name, description: item.description, category: item.category as Item["category"], brand: item.brand, color: item.color, status: item.status as Item["status"], imageUrl: item.imageUrl, qrToken: item.qrToken, qrActive: item.qrActive, qrDesign: item.qrDesign, createdAt: item.createdAt, updatedAt: item.updatedAt, userId: item.userId, isShared: true, ownerName: item.ownerName, ownerEmail: item.ownerEmail })); const displayItems = Array.from(new Map([...ownDisplayItems, ...sharedDisplayItems].map((item) => [item.id, item])).values())
  const filtered = displayItems.filter((item) => {
    const query = search.trim().toLocaleLowerCase()
    const searchableText = [
      item.name,
      item.description,
      item.brand,
      item.color,
      item.category,
      categoryLabel(item.category),
      item.status,
      ITEM_STATUSES[item.status]?.label,
      item.ownerName,
      item.ownerEmail,
    ].map((value) => String(value ?? "").toLocaleLowerCase()).join(" ")
    const matchSearch = !query || searchableText.includes(query)
    const matchStatus = statusFilter === "all" || String(item.status ?? "") === statusFilter
    const matchCategory = categoryFilter === "all" || String(item.category ?? "") === categoryFilter
    const matchSource = sourceFilter === "all" || (sourceFilter === "owned" && !item.isShared) || (sourceFilter === "shared" && item.isShared)
    return matchSearch && matchStatus && matchCategory && matchSource
  })
  const confirmDelete = () => { if (deleteId) { deleteItem.mutate(deleteId); setDeleteId(null) } }; const hasNoItemsAtAll = !isLoading && !sharedItemsLoading && displayItems.length === 0; const itemCount = quota?.itemCount ?? items.length; const itemLimit = quota?.itemLimit ?? 5; const atLimit = !quotaLoading && itemCount >= itemLimit; const statusOptions = ["all", "active", "lost", "recovered"]; const sourceOptions = ["all", "owned", "shared"]; const hasActiveFilters = search.trim().length > 0 || statusFilter !== "all" || categoryFilter !== "all" || sourceFilter !== "all"; const resetFilters = () => { setSearch(""); setStatusFilter("all"); setCategoryFilter("all"); setSourceFilter("all") }

  return <div className="w-full max-w-6xl mx-auto space-y-4 sm:space-y-5 animate-fade-in px-0">
    <PageHeader title="내 물건" description={`등록한 물품을 한곳에서 관리하세요. ${isLoading || sharedItemsLoading ? "불러오는 중..." : `총 ${displayItems.length}개 표시됨`}`} actions={<div className="grid w-full grid-cols-2 gap-2 sm:w-auto sm:flex"><Link href="/dashboard/transfers" className="min-w-0"><Button variant="outline" className="w-full sm:w-auto h-10 sm:h-9 gap-1.5 sm:gap-2 px-3 sm:px-4 text-xs sm:text-sm"><UsersRound className="h-4 w-4 shrink-0" />공유 · 양도</Button></Link><Link href="/dashboard/register" className={atLimit ? "pointer-events-none min-w-0" : "min-w-0"}><Button disabled={atLimit} className="w-full sm:w-auto h-10 sm:h-9 gap-1.5 sm:gap-2 px-3 sm:px-4 text-xs sm:text-sm"><PlusCircle className="h-4 w-4 shrink-0" />{atLimit ? "등록 한도 도달" : "물건 등록"}</Button></Link></div>} />
    {sharedItemsError && <div className="rounded-xl border border-destructive/20 bg-destructive/5 p-3 text-sm text-destructive">공동 사용 중인 물품을 불러오지 못했습니다. 잠시 후 다시 시도해주세요.</div>}{isError && <div className="rounded-xl border border-destructive/20 bg-destructive/5 p-3 text-sm text-destructive">물건 목록을 불러오지 못했습니다. 잠시 후 다시 시도해주세요.</div>}
    {!hasNoItemsAtAll && <Card className="border-border/80 shadow-soft-sm overflow-hidden"><CardContent className="space-y-5 px-4 pt-7 pb-4.5 sm:space-y-6 sm:px-6 sm:pt-8 sm:pb-6 lg:px-7">
      <div className="space-y-5 sm:space-y-6">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="item-search" className="text-sm font-semibold text-foreground">물품 검색</label>
            {search.trim() && <span className="text-xs font-medium text-muted-foreground">{filtered.length}개 결과</span>}
          </div>
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" aria-hidden="true" />
            <Input id="item-search" type="search" inputMode="search" autoComplete="off" placeholder="물건 이름, 설명, 브랜드, 색상 검색..." aria-label="물품 검색" className="h-12 sm:h-[52px] pl-10 pr-4 text-sm sm:text-[15px] leading-5 bg-background" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        </div>

        <div className="rounded-xl border border-border/70 bg-muted/20 p-3 sm:p-4">
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.85fr)] lg:items-center lg:gap-6">
            <div className="space-y-2">
              <div className="text-sm font-semibold text-foreground">물품 구분</div>
              <div className="grid grid-cols-3 gap-2" role="group" aria-label="물품 구분">
                {sourceOptions.map((source) => {
                  const count = source === "all" ? displayItems.length : source === "owned" ? ownDisplayItems.length : sharedDisplayItems.length
                  const label = source === "all" ? "전체" : source === "owned" ? "내 물건" : "공동 사용"
                  const selected = sourceFilter === source
                  return <button type="button" key={source} onClick={() => setSourceFilter(source)} aria-pressed={selected} className={`min-h-10 rounded-lg border px-2.5 py-1.5 flex items-center justify-center gap-1.5 text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 ${selected ? "border-primary bg-primary text-primary-foreground shadow-soft" : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"}`}><span className="whitespace-nowrap">{label}</span><span className={`shrink-0 inline-flex min-w-5 h-5 items-center justify-center rounded-full px-1.5 text-[11px] leading-none ${selected ? "bg-primary-foreground/15 text-primary-foreground" : "bg-muted text-muted-foreground"}`}>{count}</span></button>
                })}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-sm font-semibold text-foreground">상세 필터</div>
              <div className="grid grid-cols-2 gap-2.5">
                <div className="min-w-0">
                  <label className="sr-only" htmlFor="item-status-filter">상태</label>
                  <Select value={statusFilter} onValueChange={setStatusFilter}><SelectTrigger id="item-status-filter" className="h-10.5 w-full px-3 text-sm font-medium bg-background"><SelectValue placeholder="모든 상태" /></SelectTrigger><SelectContent><SelectItem value="all">모든 상태</SelectItem>{statusOptions.filter((status) => status !== "all").map((status) => { const label = ITEM_STATUSES[status as keyof typeof ITEM_STATUSES]?.label ?? status; return <SelectItem key={status} value={status}>{label}</SelectItem> })}</SelectContent></Select>
                </div>
                <div className="min-w-0">
                  <label className="sr-only" htmlFor="item-category-filter">카테고리</label>
                  <Select value={categoryFilter} onValueChange={setCategoryFilter}><SelectTrigger id="item-category-filter" className="h-10.5 w-full px-3 text-sm font-medium bg-background"><SelectValue placeholder="모든 카테고리" /></SelectTrigger><SelectContent><SelectItem value="all">모든 카테고리</SelectItem>{ITEM_CATEGORIES.map((cat) => <SelectItem key={cat.value} value={cat.value}>{cat.label}</SelectItem>)}</SelectContent></Select>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-border/60 pt-4">
          <p className="text-sm font-medium tabular-nums text-muted-foreground"><span className="text-foreground">{filtered.length}개</span>의 물품</p>
          {hasActiveFilters && <Button type="button" variant="ghost" size="sm" className="h-9 shrink-0 px-3 text-sm" onClick={resetFilters}>필터 초기화</Button>}
        </div>
      </div>
    </CardContent></Card>}
    {!hasNoItemsAtAll && <div className={`rounded-xl border px-3 py-2.5 sm:px-3.5 ${atLimit ? "border-destructive/30 bg-destructive/5" : "border-border/70 bg-muted/30"}`}><div className="flex items-center justify-between gap-3"><p className="text-xs sm:text-sm font-semibold">내 물품 등록</p><p className="text-xs sm:text-sm font-bold tabular-nums">{quotaLoading ? "-" : `${itemCount} / ${itemLimit}`}</p></div></div>}
    {isLoading || sharedItemsLoading ? <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 lg:gap-5"><ItemCardSkeleton /><ItemCardSkeleton /><ItemCardSkeleton /></div> : filtered.length > 0 ? <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 lg:gap-5">{filtered.map((item) => <ItemCard key={`${item.isShared ? "shared" : "owned"}-${item.id}`} item={item} onDelete={setDeleteId} />)}</div> : <EmptyState icon={<Package className="h-8 w-8" />} title={displayItems.length === 0 ? "아직 등록된 물건이 없습니다." : "검색 결과가 없습니다."} description={displayItems.length === 0 ? "QR코드로 물건을 안전하게 지켜보세요. 첫 물건을 등록하고 나만의 QR 태그를 만들어보세요." : "검색어나 필터 조건을 변경해보세요."} action={displayItems.length === 0 ? <Link href="/dashboard/register"><Button>첫 물건 등록하기</Button></Link> : undefined} />}
    <AlertDialog open={!!deleteId} onOpenChange={(open) => !open && setDeleteId(null)}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>물건을 삭제하시겠습니까?</AlertDialogTitle><AlertDialogDescription>삭제한 물건과 연결된 QR 정보도 더 이상 사용할 수 없습니다. 이 작업은 되돌릴 수 없습니다.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>취소</AlertDialogCancel><AlertDialogAction onClick={confirmDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">삭제</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </div>
}