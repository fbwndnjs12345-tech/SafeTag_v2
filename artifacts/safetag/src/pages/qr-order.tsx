import { ExternalLink, Mail, ShoppingBag } from "lucide-react"

const SMARTSTORE_URL = (import.meta.env.VITE_SMARTSTORE_PRODUCT_URL as string | undefined)?.trim() ?? ""

export default function QrOrderPage() {
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-xl flex-col items-center justify-center px-6 py-12 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
        <ShoppingBag className="h-7 w-7" aria-hidden="true" />
      </div>
      <h1 className="mt-5 text-2xl font-bold">SafeTag QR 스티커 구매</h1>
      <p className="mt-3 text-sm leading-6 text-muted-foreground">
        QR 스티커 주문과 결제는 네이버 스마트스토어에서 진행됩니다.
        <br />
        구매 확인 후 QR 등록 안내를 주문 시 입력한 이메일로 보내드립니다.
      </p>

      {SMARTSTORE_URL ? (
        <a
          href={SMARTSTORE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-6 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          네이버 스마트스토어에서 구매하기
          <ExternalLink className="h-4 w-4" aria-hidden="true" />
        </a>
      ) : (
        <div className="mt-6 flex max-w-md items-start gap-3 rounded-xl border border-border bg-muted/30 p-4 text-left">
          <Mail className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
          <p className="text-sm leading-6 text-muted-foreground">
            스마트스토어 상품 페이지가 준비 중입니다. 구매 페이지가 연결되면 이곳에서 바로 이동할 수 있습니다.
          </p>
        </div>
      )}

      <p className="mt-5 text-xs leading-5 text-muted-foreground">
        SafeTag 웹사이트에서는 주문·결제 정보를 수집하거나 결제를 처리하지 않습니다.
      </p>
    </main>
  )
}
