import { useParams, Link } from "wouter"
import { ArrowLeft, MessageCircle, Tag } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { usePublicItem } from "@/hooks/use-items"
import { Skeleton } from "@/components/ui/skeleton"

/**
 * Placeholder landing spot for "주인에게 연락하기". Messaging isn't built yet
 * (Phase 4 scope is just the public scan flow) — this just confirms the item
 * is valid and sets expectations, without exposing any owner/private data.
 */
export default function ScanContactPage() {
  const { qrToken } = useParams<{ qrToken: string }>()
  const { data: item, isLoading } = usePublicItem(qrToken)

  return (
    <div className="min-h-screen bg-muted/40 flex flex-col">
      <div className="flex items-center justify-center gap-2 py-6">
        <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary">
          <Tag className="h-4 w-4 text-white" />
        </div>
        <span className="text-lg font-bold tracking-tight">SafeTag</span>
      </div>

      <div className="flex-1 flex items-center justify-center px-4 pb-10">
        <Card className="w-full max-w-md rounded-3xl shadow-soft-lg animate-fade-in">
          <CardContent className="p-8 flex flex-col items-center gap-4 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-primary/10 text-primary">
              <MessageCircle className="h-7 w-7" />
            </div>

            {isLoading ? (
              <Skeleton className="h-5 w-40" />
            ) : (
              <h1 className="text-lg font-bold leading-relaxed">
                {item ? `"${item.name}" 주인에게` : "주인에게"}
                <br />
                연락하기 기능은 준비 중입니다.
              </h1>
            )}

            <p className="text-sm text-muted-foreground leading-relaxed">
              메시지 기능은 곧 제공됩니다. 개인정보 없이 안전하게
              <br />
              주인과 연락할 수 있도록 준비하고 있어요.
            </p>

            <Link href={`/scan/${qrToken}`} className="mt-2">
              <Button variant="outline" size="sm" className="gap-2">
                <ArrowLeft className="h-4 w-4" />
                물건 정보로 돌아가기
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
