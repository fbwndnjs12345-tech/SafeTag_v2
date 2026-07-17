
import { useState } from "react"
import { Link } from "wouter"
import { QrCode, MoreVertical, Pencil, Trash2, Eye, PlusCircle, Search, Package, ImageOff } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { EmptyState } from "@/components/ui/feedback"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel,
  AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ITEM_CATEGORIES, ITEM_STATUSES } from "@/constants"
import { useItems, useDeleteItem } from "@/hooks/use-items"
import type { Item } from "@/types"

const categoryLabel = (cat: string) =>
  ITEM_CATEGORIES.find((c) => c.value === cat)?.label ?? cat

const dateLabel = (iso: string) =>
  new Date(iso).toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric" })

function ItemCard({ item, onDelete }: { item: Item; onDelete: (id: string) => void }) {
  const statusInfo = ITEM_STATUSES[item.status]
  const badgeVariant: "success" | "destructive" | "default" =
    item.status === "active" ? "success" : item.status === "lost" ? "destructive" : "default"

  return (
    <Card className="overflow-hidden hover:shadow-soft-lg transition-all group">
      {/* Image */}
      <div className="relative h-40 bg-gradient-to-br from-muted to-accent flex items-center justify-center overflow-hidden">
        {item.imageUrl ? (
          <img
            src={item.imageUrl}
            alt={item.name}
            className="h-full w-full object-cover"
            loading="lazy"
          />
        ) : (
          <ImageOff className="h-12 w-12 text-muted-foreground/30 group-hover:text-muted-foreground/50 transition-colors" />
        )}
        <div className="absolute top-3 right-3">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 rounded-xl bg-background/80 backdrop-blur-sm hover:bg-background shadow-soft"
              >
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuItem asChild>
                <Link href={`/dashboard/items/${item.id}/qr`} className="gap-2 cursor-pointer">
                  <Eye className="h-4 w-4" />
                  자세히 보기
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href={`/dashboard/items/${item.id}/qr`} className="gap-2 cursor-pointer">
                  <QrCode className="h-4 w-4" />
                  QR 보기
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href={`/dashboard/register?edit=${item.id}`} className="gap-2 cursor-pointer">
                  <Pencil className="h-4 w-4" />
                  수정
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="gap-2 cursor-pointer text-destructive focus:text-destructive focus:bg-destructive/10"
                onClick={() => onDelete(item.id)}
              >
                <Trash2 className="h-4 w-4" />
                삭제
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <div className="absolute top-3 left-3">
          <Badge variant={badgeVariant} className="text-xs shadow-soft">
            {statusInfo.label}
          </Badge>
        </div>
      </div>

      <CardContent className="p-4 space-y-3">
        <div>
          <h3 className="font-semibold text-sm leading-tight truncate">{item.name}</h3>
          <p className="text-xs text-muted-foreground mt-0.5">{dateLabel(item.createdAt)}</p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs bg-muted text-muted-foreground rounded-lg px-2 py-0.5">
            {categoryLabel(item.category)}
          </span>
          {item.color && (
            <span className="text-xs bg-muted text-muted-foreground rounded-lg px-2 py-0.5">
              {item.color}
            </span>
          )}
        </div>

        <div className="flex gap-2 pt-1">
          <Link href={`/dashboard/items/${item.id}/qr`} className="flex-1">
            <Button variant="outline" size="sm" className="w-full gap-1.5 text-xs">
              <Eye className="h-3.5 w-3.5" />
              보기
            </Button>
          </Link>
          <Link href={`/dashboard/items/${item.id}/qr`} className="flex-1">
            <Button variant="outline" size="sm" className="w-full gap-1.5 text-xs">
              <QrCode className="h-3.5 w-3.5" />
              QR
            </Button>
          </Link>
        </div>
      </CardContent>
    </Card>
  )
}

function ItemCardSkeleton() {
  return (
    <Card className="overflow-hidden">
      <Skeleton className="h-40 w-full rounded-none" />
      <CardContent className="p-4 space-y-3">
        <div className="space-y-1.5">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-3 w-1/3" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-5 w-16 rounded-lg" />
          <Skeleton className="h-5 w-12 rounded-lg" />
        </div>
        <div className="flex gap-2 pt-1">
          <Skeleton className="h-8 flex-1 rounded-xl" />
          <Skeleton className="h-8 flex-1 rounded-xl" />
        </div>
      </CardContent>
    </Card>
  )
}

export default function ItemsPage() {
  const { data: items = [], isLoading, isError } = useItems()
  const deleteItem = useDeleteItem()
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [categoryFilter, setCategoryFilter] = useState("all")
  const [deleteId, setDeleteId] = useState<string | null>(null)

  const filtered = items.filter((item) => {
    const matchSearch =
      item.name.toLowerCase().includes(search.toLowerCase()) ||
      item.description.toLowerCase().includes(search.toLowerCase())
    const matchStatus = statusFilter === "all" || item.status === statusFilter
    const matchCategory = categoryFilter === "all" || item.category === categoryFilter
    return matchSearch && matchStatus && matchCategory
  })

  const handleDelete = (id: string) => setDeleteId(id)

  const confirmDelete = () => {
    if (deleteId) {
      deleteItem.mutate(deleteId)
      setDeleteId(null)
    }
  }

  const hasNoItemsAtAll = !isLoading && items.length === 0

  return (
    <div className="space-y-6 max-w-6xl mx-auto animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold">내 물건</h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            {isLoading ? "불러오는 중..." : `총 ${items.length}개 등록됨`}
          </p>
        </div>
        <Link href="/dashboard/register">
          <Button className="gap-2 w-full sm:w-auto">
            <PlusCircle className="h-4 w-4" />
            물건 등록
          </Button>
        </Link>
      </div>

      {isError && (
        <div className="rounded-2xl border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive">
          물건 목록을 불러오지 못했습니다. 잠시 후 다시 시도해주세요.
        </div>
      )}

      {!hasNoItemsAtAll && (
        <>
          {/* Filters */}
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="물건 이름 또는 설명 검색..."
                className="pl-10"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="sm:w-36">
                <SelectValue placeholder="상태" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">모든 상태</SelectItem>
                <SelectItem value="active">등록됨</SelectItem>
                <SelectItem value="lost">분실</SelectItem>
                <SelectItem value="recovered">찾음</SelectItem>
              </SelectContent>
            </Select>
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="sm:w-36">
                <SelectValue placeholder="카테고리" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">모든 카테고리</SelectItem>
                {ITEM_CATEGORIES.map((cat) => (
                  <SelectItem key={cat.value} value={cat.value}>{cat.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Status summary */}
          <div className="flex flex-wrap gap-2">
            {["all", "active", "lost", "recovered"].map((status) => {
              const count = status === "all"
                ? items.length
                : items.filter((i) => i.status === status).length
              const label = status === "all" ? "전체" : ITEM_STATUSES[status as keyof typeof ITEM_STATUSES]?.label
              return (
                <button
                  key={status}
                  onClick={() => setStatusFilter(status)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all ${
                    statusFilter === status
                      ? "bg-primary text-white shadow-soft"
                      : "bg-muted text-muted-foreground hover:bg-accent hover:text-foreground"
                  }`}
                >
                  {label} {count}
                </button>
              )
            })}
          </div>
        </>
      )}

      {/* Items grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => <ItemCardSkeleton key={i} />)}
        </div>
      ) : hasNoItemsAtAll ? (
        <EmptyState
          icon={<Package className="h-8 w-8" />}
          title="아직 등록된 물건이 없습니다."
          description="QR코드로 물건을 안전하게 지켜보세요. 첫 물건을 등록하고 나만의 QR 태그를 만들어보세요."
          action={
            <Link href="/dashboard/register">
              <Button className="gap-2">
                <PlusCircle className="h-4 w-4" />
                첫 물건 등록하기
              </Button>
            </Link>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Package className="h-8 w-8" />}
          title="물건이 없습니다"
          description="검색 조건에 맞는 물건이 없습니다. 필터를 변경해보세요."
          action={
            <Button variant="outline" onClick={() => { setSearch(""); setStatusFilter("all"); setCategoryFilter("all") }}>
              필터 초기화
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((item) => (
            <ItemCard key={item.id} item={item} onDelete={handleDelete} />
          ))}
        </div>
      )}

      {/* Delete Confirm Dialog */}
      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>물건을 삭제하시겠어요?</AlertDialogTitle>
            <AlertDialogDescription>
              이 작업은 취소할 수 없습니다. 물건과 관련된 QR코드도 함께 삭제됩니다.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>취소</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              삭제
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
