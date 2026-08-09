import { useLocation, useParams, Link } from "wouter"
import { Package, ImageOff, MessageCircle, Tag } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { ITEM_CATEGORIES, ITEM_STATUSES } from "@/constants"
import { usePublicItem } from "@/hooks/use-items"

const categoryLabel = (cat: string) => ITEM_CATEGORIES.find((c) => c.value === cat)?.label ?? cat

function ScanBrandHeader() {
  return (
    <div className="flex items-center justify-center gap-2 py-6">
      <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary">
        <Tag className="h-4 w-4 text-white" />
      </div>
      <span className="text-lg font-bold tracking-tight">SafeTag</span>
    </div>
  )
}

function ScanShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-muted/40 flex flex-col">
      <ScanBrandHeader />
      <div className="flex-1 flex items-center justify-center px-4 pb-10">{children}</div>
    </div>
  )
}

/** Public, unauthenticated item page reached by scanning an item's QR code. */
export default function ScanPage() {
  const { qrToken } = useParams<{ qrToken: string }>()
  const [, navigate] = useLocation()
  const { data: item, isLoading, isError } = usePublicItem(qrToken)

  if (isLoading) {
    return (
      <ScanShell>
        <Card className="w-full max-w-md rounded-3xl shadow-soft-lg">
          <CardContent className="p-6 flex flex-col items-center gap-4">
            <Skeleton className="h-56 w-full rounded-2xl" />
            <Skeleton className="h-6 w-40" />
            <Skeleton className="h-4 w-24" />
          </CardContent>
        </Card>
      </ScanShell>
    )
  }

  if (isError || !item) {
    return (
      <ScanShell>
        <Card className="w-full max-w-md rounded-3xl shadow-soft-lg animate-fade-in">
          <CardContent className="p-10 flex flex-col items-center gap-4 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-destructive/10 text-destructive text-3xl">
              ❌
            </div>
            <h1 className="text-lg font-bold leading-relaxed">
              이 QR 코드는 존재하지 않거나
              <br />
              비활성화되었습니다.
            </h1>
            <p className="text-sm text-muted-foreground">
              QR코드를 다시 확인하거나 물건 주인에게 문의해주세요.
            </p>
            <Link href="/landing" className="mt-2">
              <Button variant="outline" size="sm">SafeTag 알아보기</Button>
            </Link>
          </CardContent>
        </Card>
      </ScanShell>
    )
  }

  const statusInfo = ITEM_STATUSES[item.status]
  const badgeVariant: "success" | "destructive" | "default" =
    item.status === "active" ? "success" : item.status === "lost" ? "destructive" : "default"

  return (
    <ScanShell>
      <Card className="w-full max-w-md overflow-hidden rounded-3xl shadow-soft-lg animate-scale-in">
        <div className="aspect-square w-full bg-muted flex items-center justify-center overflow-hidden">
          {item.imageUrl ? (
            <img src={item.imageUrl} alt={item.name} className="h-full w-full object-cover" />
          ) : (
            <ImageOff className="h-16 w-16 text-muted-foreground/40" />
          )}
        </div>
        <CardContent className="p-6 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h1 className="text-xl font-extrabold leading-tight truncate">{item.name}</h1>
              <p className="text-sm text-muted-foreground flex items-center gap-1.5">
                <Package className="h-3.5 w-3.5" />
                {categoryLabel(item.category)}
              </p>
            </div>
            <Badge variant={badgeVariant} className="shrink-0">{statusInfo.label}</Badge>
          </div>

          {item.description && (
            <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-line">
              {item.description}
            </p>
          )}

          <Button
            size="lg"
            className="w-full gap-2 font-semibold h-12 rounded-2xl"
            onClick={() => navigate(`/scan/${qrToken}/contact`)}
          >
            <MessageCircle className="h-4 w-4" />
            주인에게 연락하기
          </Button>

          <p className="text-center text-xs text-muted-foreground">
            SafeTag는 개인정보를 공개하지 않고 안전하게 연결해드립니다.
          </p>
        </CardContent>
      </Card>
    </ScanShell>
  )
}
