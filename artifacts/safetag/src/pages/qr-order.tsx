import { useEffect, useState } from "react"
import { ExternalLink, ShoppingBag } from "lucide-react"

const SMARTSTORE_URL = (import.meta.env.VITE_SMARTSTORE_PRODUCT_URL as string | undefined)?.trim() ?? ""

export default function QrOrderPage() {
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (!SMARTSTORE_URL) return
    const timer = window.setTimeout(() => {
      setReady(true)
      window.location.replace(SMARTSTORE_URL)
    }, 350)
    return () => window.clearTimeout(timer)
  }, [])

  if (!SMARTSTORE_URL) {
    return (
      <div className="mx-auto flex min-h-[70vh] max-w-xl flex-col items-center justify-center px-6 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <ShoppingBag className="h-7 w-7" />
        </div>
        <h1 className="mt-5 text-2xl font-bold">QR 스티커 구매</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          SafeTag QR 스티커는 네이버 스마트스토어에서 구매할 수 있습니다.
          <br />
          스마트스토어 상품 주소가 아직 설정되지 않았습니다.
        </p>
        <p className="mt-5 rounded-xl border border-border bg-muted/30 px-4 py-3 text-xs text-muted-foreground">
          관리자: VITE_SMARTSTORE_PRODUCT_URL 환경변수에 실제 스마트스토어 상품 URL을 설정해주세요.
        </p>
      </div>
    )
  }

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-xl flex-col items-center justify-center px-6 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
        <ShoppingBag className="h-7 w-7" />
      </div>
      <h1 className="mt-5 text-2xl font-bold">네이버 스마트스토어로 이동합니다</h1>
      <p className="mt-3 text-sm leading-6 text-muted-foreground">
        SafeTag QR 스티커의 상품 선택과 결제는 네이버 스마트스토어에서 진행됩니다.
      </p>
      <a
        href={SMARTSTORE_URL}
        onClick={() => setReady(true)}
        className="mt-6 inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
      >
        {ready ? "스마트스토어 열기" : "스마트스토어로 이동"}
        <ExternalLink className="h-4 w-4" />
      </a>
      <p className="mt-3 text-[11px] text-muted-foreground">
        네이버에서 상품 옵션 선택, 결제 및 배송을 진행합니다.
      </p>
    </div>
  )
}
