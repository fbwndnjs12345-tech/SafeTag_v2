import { useState } from "react"
import { Link, useLocation } from "wouter"
import { useSearch as useBrowserSearch } from "wouter/use-browser-location"
import { useQueryClient } from "@tanstack/react-query"
import { MoreVertical, Pencil, Trash2, Eye, PlusCircle, Search, Package, ImageOff, MapPin, ArrowLeftRight } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { EmptyState } from "@/components/ui/feedback"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ITEM_CATEGORIES, ITEM_STATUSES } from "@/constants"
import { useItems, useDeleteItem, useItemQuota } from "@/hooks/use-items"
import { requestItemTransfer } from "@/lib/transfers"
import { useToast } from "@/hooks/use-toast"
import type { Item } from "@/types"
import DashboardEditItemPage from "@/pages/dashboard-edit-item"

const categoryLabel = (cat: string) => ITEM_CATEGORIES.find((c) => c.value === cat)?.label ?? cat
const dateLabel = (iso: string) => new Date(iso).toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric" })

function ItemCard({ item, onDelete }: { item: Item; onDelete: (id: string) => void }) {
  const [, setLocation] = useLocation()
  const { toast } = useToast()
  const queryClient = useQueryClient()
  const [transferOpen, setTransferOpen] = useState(false)
  const [recipientEmail, setRecipientEmail] = useState("")
  const [isTransferring, setIsTransferring] = useState(false)
  const statusInfo = ITEM_STATUSES[item.status]
  const badgeVariant: "success" | "destructive" | "default" = item.status === "active" ? "success" : item.status === "lost" ? "destructive" : "default"

  const handleTransfer = async () => {
    if (!recipientEmail.trim() || isTransferring) return
    setIsTransferring(true)
    try {
      await requestItemTransfer(item.id, recipientEmail)
      await queryClient.invalidateQueries({ queryKey: ["item-transfers"] })
      toast({ title: "양도 요청을 보냈습니다.", description: "상대방이 수락하면 물품 소유권이 변경됩니다." })
      setTransferOpen(false)
      setRecipientEmail("")
    } catch (error) {
      toast({ title: "양도 요청을 보내지 못했습니다.", description: error instanceof Error ? error.message : "잠시 후 다시 시도해주세요.", variant: "destructive" })
    } finally {
      setIsTransferring(false)
    }
  }

  return <>
    <Card className="overflow-hidden hover:shadow-soft-lg transition-all group"><div className="relative h-40 bg-gradient-to-br from-muted to-accent flex items-center justify-center overflow-hidden">{item.imageUrl ? <img src={item.imageUrl} alt={item.name} className="h-full w-full object-cover" loading="lazy" /> : <ImageOff className="h-12 w-12 text-muted-foreground/30 group-hover:text-muted-foreground/50 transition-colors" />}<div className="absolute top-3 right-3"><DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label={`${item.name} 메뉴`} className="h-8 w-8 rounded-xl bg-background/80 backdrop-blur-sm hover:bg-background shadow-soft"><MoreVertical className="h-4 w-4" /></Button></DropdownMenuTrigger><DropdownMenuContent align="end" className="w-44"><DropdownMenuItem asChild><Link href={`/dashboard/items/${item.id}/qr`} className="gap-2 cursor-pointer"><Eye className="h-4 w-4" />자세히 보기</Link></DropdownMenuItem><DropdownMenuItem asChild><Link href={`/dashboard/items/${item.id}/scans`} className="gap-2 cursor-pointer"><MapPin className="h-4 w-4" />스캔 위치</Link></DropdownMenuItem><DropdownMenuItem className="gap-2 cursor-pointer" onSelect={() => setLocation(`/dashboard/items?edit=${item.id}`)}><Pencil className="h-4 w-4" />수정</DropdownMenuItem><DropdownMenuItem className="gap-2 cursor-pointer" onSelect={() => setTransferOpen(true)}><ArrowLeftRight className="h-4 w-4" />물품 양도</DropdownMenuItem><DropdownMenuSeparator /><DropdownMenuItem className="gap-2 cursor-pointer text-destructive focus:text-destructive focus:bg-destructive/10" onClick={() => onDelete(item.id)}><Trash2 className="h-4 w-4" />삭제</DropdownMenuItem></DropdownMenuContent></DropdownMenu></div><div className="absolute top-3 left-3"><Badge variant={badgeVariant} className="text-xs shadow-soft">{statusInfo.label}</Badge></div></div><CardContent className="p-4 space-y-3"><div><h3 className="font-semibold text-sm leading-tight truncate">{item.name}</h3><p className="text-xs text-muted-foreground mt-0.5">{dateLabel(item.createdAt)}</p></div><div className="flex items-center gap-2 flex-wrap"><span className="text-xs bg-muted text-muted-foreground rounded-lg px-2 py-0.5">{categoryLabel(item.category)}</span>{item.color && <span className="text-xs bg-muted text-muted-foreground rounded-lg px-2 py-0.5">{item.color}</span>}</div><div className="grid grid-cols-2 gap-2 pt-1"><Link href={`/dashboard/items/${item.id}/qr`}><Button variant="outline" size="sm" className="w-full gap-1.5 text-xs"><Eye className="h-3.5 w-3.5" />보기</Button></Link><Link href={`/dashboard/items/${item.id}/scans`}><Button variant="outline" size="sm" className="w-full gap-1.5 text-xs"><MapPin className="h-3.5 w-3.5" />위치</Button></Link></div></CardContent></Card>
    <Dialog open={transferOpen} onOpenChange={(open) => { if (!isTransferring) setTransferOpen(open) }}><DialogContent><DialogHeader><DialogTitle>물품 양도</DialogTitle><DialogDescription><strong>{item.name}</strong>을 다른 SafeTag 사용자에게 양도합니다. 상대방이 수락하기 전까지 소유권은 변경되지 않습니다.</DialogDescription></DialogHeader><div className="space-y-2"><label htmlFor={`transfer-email-${item.id}`} className="text-sm font-medium">양도받을 사용자 이메일</label><Input id={`transfer-email-${item.id}`} type="email" value={recipientEmail} onChange={(event) => setRecipientEmail(event.target.value)} placeholder="example@email.com" autoComplete="email" /></div><DialogFooter><Button variant="outline" disabled={isTransferring} onClick={() => setTransferOpen(false)}>취소</Button><Button disabled={!recipientEmail.trim() || isTransferring} onClick={() => void handleTransfer}>{isTransferring ? "요청 중..." : "양도 요청 보내기"}</Button></DialogFooter></DialogContent></Dialog>
  </>
}
function ItemCardSkeleton() { return <Card className="overflow-hidden"><Skeleton className="h-40 w-full rounded-none" /><CardContent className="p-4 space-y-3"><div className="space-y-1.5"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-3 w-1/3" /></div><div className="flex gap-2"><Skeleton className="h-5 w-16 rounded-lg" /><Skeleton className="h-5 w-12 rounded-lg" /></div><div className="grid grid-cols-2 gap-2 pt-1"><Skeleton className="h-8 rounded-xl" /><Skeleton className="h-8 rounded-xl" /></div></CardContent></Card> }

export default function ItemsPage() {
  const searchQuery = useBrowserSearch(); const { data: items = [], isLoading, isError } = useItems(); const { data: quota, isLoading: quotaLoading } = useItemQuota(); const deleteItem = useDeleteItem(); const [search, setSearch] = useState(""); const [statusFilter, setStatusFilter] = useState("all"); const [categoryFilter, setCategoryFilter] = useState("all"); const [deleteId, setDeleteId] = useState<string | null>(null); const editId = new URLSearchParams(searchQuery).get("edit")
  if (editId) return <DashboardEditItemPage itemId={editId} />
  const filtered = items.filter((item) => { const matchSearch = item.name.toLowerCase().includes(search.toLowerCase()) || item.description.toLowerCase().includes(search.toLowerCase()); const matchStatus = statusFilter === "all" || item.status === statusFilter; const matchCategory = categoryFilter === "all" || item.category === categoryFilter; return matchSearch && matchStatus && matchCategory })
  const confirmDelete = () => { if (deleteId) { deleteItem.mutate(deleteId); setDeleteId(null) } }; const hasNoItemsAtAll = !isLoading && items.length === 0; const itemCount = quota?.itemCount ?? items.length; const itemLimit = quota?.itemLimit ?? 5; const atLimit = !quotaLoading && itemCount >= itemLimit
  return <div className="space-y-6 max-w-6xl mx-auto animate-fade-in">
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"><div><h1 className="text-2xl font-extrabold">내 물건</h1><p className="text-muted-foreground text-sm mt-0.5">{isLoading ? "불러오는 중..." : `총 ${items.length}개 등록됨`}</p></div><div className="flex flex-col gap-2 sm:flex-row"><Link href="/dashboard/transfers"><Button variant="outline" className="gap-2 w-full sm:w-auto"><ArrowLeftRight className="h-4 w-4" />양도 요청</Button></Link><Link href="/dashboard/register" className={atLimit ? "pointer-events-none" : ""}><Button disabled={atLimit} className="gap-2 w-full sm:w-auto"><PlusCircle className="h-4 w-4" />{atLimit ? "등록 한도 도달" : "물건 등록"}</Button></Link></div></div>
    <div className={`rounded-2xl border p-4 ${atLimit ? "border-destructive/30 bg-destructive/5" : "border-border bg-card"}`}><div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between"><p className="text-sm font-semibold">등록된 물품</p><p className="text-lg font-bold">{quotaLoading ? "-" : `${itemCount} / ${itemLimit}`}</p></div><p className="mt-1 text-xs text-muted-foreground">{atLimit ? `물품 등록 한도에 도달했습니다. 현재 등록 가능한 물품은 최대 ${itemLimit}개입니다.` : `현재 최대 ${itemLimit}개의 물품을 등록할 수 있습니다.`}</p></div>
    {isError && <div className="rounded-2xl border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive">물건 목록을 불러오지 못했습니다. 잠시 후 다시 시도해주세요.</div>}
    {!hasNoItemsAtAll && <><div className="flex flex-col sm:flex-row gap-3"><div className="relative flex-1"><Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" /><Input placeholder="물건 이름 또는 설명 검색..." className="pl-10" value={search} onChange={(e) => setSearch(e.target.value)} /></div><Select value={statusFilter} onValueChange={setStatusFilter}><SelectTrigger className="sm:w-36"><SelectValue placeholder="상태" /></SelectTrigger><SelectContent><SelectItem value="all">모든 상태</SelectItem><SelectItem value="active">등록됨</SelectItem><SelectItem value="lost">분실</SelectItem><SelectItem value="recovered">찾음</SelectItem></SelectContent></Select><Select value={categoryFilter} onValueChange={setCategoryFilter}><SelectTrigger className="sm:w-36"><SelectValue placeholder="카테고리" /></SelectTrigger><SelectContent><SelectItem value="all">모든 카테고리</SelectItem>{ITEM_CATEGORIES.map((cat) => <SelectItem key={cat.value} value={cat.value}>{cat.label}</SelectItem>)}</SelectContent></Select></div><div className="flex flex-wrap gap-2">{["all", "active", "lost", "recovered"].map((status) => { const count = status === "all" ? items.length : items.filter((i) => i.status === status).length; const label = status === "all" ? "전체" : ITEM_STATUSES[status as keyof typeof ITEM_STATUSES]?.label; return <button key={status} onClick={() => setStatusFilter(status)} className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all ${statusFilter === status ? "bg-primary text-white shadow-soft" : "bg-muted text-muted-foreground hover:bg-accent hover:text-foreground"}`}>{label} {count}</button> })}</div></>}
    {isLoading ? <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">{Array.from({ length: 4 }).map((_, i) => <ItemCardSkeleton key={i} />)}</div> : hasNoItemsAtAll ? <EmptyState icon={<Package className="h-8 w-8" />} title="아직 등록된 물건이 없습니다." description="QR코드로 물건을 안전하게 지켜보세요. 첫 물건을 등록하고 나만의 QR 태그를 만들어보세요." action={<Link href="/dashboard/register"><Button className="gap-2"><PlusCircle className="h-4 w-4" />첫 물건 등록하기</Button></Link>} /> : filtered.length === 0 ? <EmptyState icon={<Package className="h-8 w-8" />} title="물건이 없습니다" description="검색 조건에 맞는 물건이 없습니다. 필터를 변경해보세요." action={<Button variant="outline" onClick={() => { setSearch(""); setStatusFilter("all"); setCategoryFilter("all") }}>필터 초기화</Button>} /> : <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">{filtered.map((item) => <ItemCard key={item.id} item={item} onDelete={(id) => setDeleteId(id)} />)}</div>}
    <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>물건을 삭제하시겠어요?</AlertDialogTitle><AlertDialogDescription>이 작업은 취소할 수 없습니다. 물건과 관련된 QR코드도 함께 삭제됩니다.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel className="!bg-background !text-black !opacity-100 !visible !overflow-visible" style={{ color: "#000000", backgroundColor: "#ffffff", opacity: 1, visibility: "visible", overflow: "visible" }}>취소</AlertDialogCancel><AlertDialogAction onClick={confirmDelete} className="bg-destructive text-white hover:bg-destructive/90">삭제</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </div>
}
