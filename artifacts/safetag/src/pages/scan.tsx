import { useEffect, useState } from "react"
import { useLocation, useParams, Link } from "wouter"
import { Package, ImageOff, MessageCircle, MapPin, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { ITEM_CATEGORIES, ITEM_STATUSES } from "@/constants"
import { usePublicItem, useQrStickerStatus } from "@/hooks/use-items"
import { useAuth } from "@/hooks/use-auth"
import { markFinderScanLocationUnavailable, startFinderConversation, storeFinderConversationToken, updateFinderScanLocation } from "@/lib/messages"
import { SafeTagLogo } from "@/components/ui/safetag-logo"

const categoryLabel = (cat: string) => ITEM_CATEGORIES.find((c) => c.value === cat)?.label ?? cat
const scanSessionKey = (qrToken: string) => `safetag:qr-scan-session:${qrToken}`

function ScanBrandHeader() {
  return (
    <div className="flex items-center justify-center gap-2 py-6">
      <SafeTagLogo className="h-8 w-8 rounded-xl bg-background p-1 shadow-sm" />
      <span className="text-lg font-bold tracking-tight">SafeTag</span>
    </div>
  )
}

function ScanShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="public-shell min-h-screen bg-muted/40 flex flex-col">
      <ScanBrandHeader />
      <div className="flex-1 flex items-center justify-center px-4 pb-10">{children}</div>
    </div>
  )
}

/** Public, unauthenticated item page reached by scanning an item's QR code. */
export default function ScanPage() {
  const { qrToken: routeQrToken } = useParams<{ qrToken: string }>()
  const qrToken = routeQrToken || new URLSearchParams(window.location.search).get("qr")?.trim() || ""
  const [, navigate] = useLocation()
  const { data: item, isLoading, isError } = usePublicItem(qrToken)
  const { data: stickerStatus, isLoading: stickerStatusLoading } = useQrStickerStatus(qrToken)
  const { user } = useAuth()
  const [scanToken, setScanToken] = useState<string | null>(null)
  const [locationStatus, setLocationStatus] = useState<"pending" | "requesting" | "saved" | "unavailable">("pending")
  const [locationError, setLocationError] = useState<string | null>(null)

  useEffect(() => {
    if (!qrToken || !item || isLoading || isError) return
    let cancelled = false
    const existingSessionToken = (() => {
      try { return window.sessionStorage.getItem(scanSessionKey(qrToken)) } catch { return null }
    })()
    if (existingSessionToken) {
      setScanToken(existingSessionToken)
      return
    }
    void startFinderConversation(qrToken)
      .then((token) => {
        if (cancelled) return
        setScanToken(token)
        storeFinderConversationToken(qrToken, token)
        try { window.sessionStorage.setItem(scanSessionKey(qrToken), token) } catch { /* Optional browser storage. */ }
      })
      .catch(() => {
        // A scan record is ancillary to the public item page; keep the QR page usable.
      })
    return () => { cancelled = true }
  }, [qrToken, item, isLoading, isError])

  const markLocationUnavailable = () => {
    if (qrToken && scanToken) void markFinderScanLocationUnavailable(qrToken, scanToken)
  }

  const requestLocation = () => {
    if (!qrToken || !scanToken || !navigator.geolocation) {
      setLocationStatus("unavailable")
      setLocationError("이 브라우저에서는 위치정보를 사용할 수 없습니다.")
      markLocationUnavailable()
      return
    }
    setLocationStatus("requesting")
    setLocationError(null)
    navigator.geolocation.getCurrentPosition(
      (position) => {
        void updateFinderScanLocation(qrToken, scanToken, {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: Number.isFinite(position.coords.accuracy) ? position.coords.accuracy : null,
        })
          .then(() => setLocationStatus("saved"))
          .catch(() => {
            setLocationStatus("unavailable")
            setLocationError("스캔 위치를 저장하지 못했습니다. QR 스캔은 계속 이용할 수 있습니다.")
            markLocationUnavailable()
          })
      },
      (error) => {
        setLocationStatus("unavailable")
        setLocationError(error.code === error.PERMISSION_DENIED ? "위치정보 제공을 허용하지 않았습니다. QR 스캔은 계속 이용할 수 있습니다." : "현재 위치를 확인하지 못했습니다. QR 스캔은 계속 이용할 수 있습니다.")
        markLocationUnavailable()
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 },
    )
  }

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

  if (!item && !isError && !stickerStatusLoading && (stickerStatus === "available" || stickerStatus === "delivered")) {
    return (
      <ScanShell>
        <Card className="w-full max-w-md rounded-3xl shadow-soft-lg animate-fade-in">
          <CardContent className="p-8 flex flex-col items-center gap-5 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-primary/10 text-primary"><Package className="h-8 w-8" /></div>
            <div>
              <h1 className="text-xl font-extrabold">SafeTag에 오신 것을 환영합니다</h1>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">이 QR 스티커는 아직 물건에 등록되지 않았습니다. 스티커를 붙인 물건의 정보를 등록하면 분실 시 안전하게 주인과 연결할 수 있습니다.</p>
            </div>
            {user ? (
              <Link href={`/dashboard/register?qr=${encodeURIComponent(qrToken ?? "")}`} className="w-full"><Button size="lg" className="w-full rounded-2xl">이 QR을 내 물건에 등록</Button></Link>
            ) : (
              <div className="w-full space-y-2"><Link href="/login" className="block w-full"><Button size="lg" className="w-full rounded-2xl">로그인 후 물건 등록</Button></Link><p className="text-xs text-muted-foreground">로그인한 뒤 이 QR을 다시 스캔하면 바로 등록할 수 있습니다.</p></div>
            )}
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
            <p className="text-sm text-muted-foreground">QR코드를 다시 확인하거나 물건 주인에게 문의해주세요.</p>
            <Link href="/landing" className="mt-2"><Button variant="outline" size="sm">SafeTag 알아보기</Button></Link>
          </CardContent>
        </Card>
      </ScanShell>
    )
  }

  const statusInfo = ITEM_STATUSES[item.status]
  const badgeVariant: "success" | "destructive" | "default" = item.status === "active" ? "success" : item.status === "lost" ? "destructive" : "default"

  return (
    <ScanShell>
      <Card className="w-full max-w-md overflow-hidden rounded-3xl shadow-soft-lg animate-scale-in">
        <div className="aspect-square w-full bg-muted flex items-center justify-center overflow-hidden">
          {item.imageUrl ? <img src={item.imageUrl} alt={item.name} className="h-full w-full object-cover" /> : <ImageOff className="h-16 w-16 text-muted-foreground/40" />}
        </div>
        <CardContent className="p-6 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h1 className="text-xl font-extrabold leading-tight truncate">{item.name}</h1>
              <p className="text-sm text-muted-foreground flex items-center gap-1.5"><Package className="h-3.5 w-3.5" />{categoryLabel(item.category)}</p>
            </div>
            <Badge variant={badgeVariant} className="shrink-0">{statusInfo.label}</Badge>
          </div>

          {item.description && <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-line">{item.description}</p>}

          <div className="rounded-2xl border border-border bg-muted/40 p-4">
            <div className="flex items-start gap-3">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">스캔 위치정보 제공</p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">분실물 반환을 돕기 위해 QR 코드가 스캔된 위치를 저장할 수 있습니다. 위치정보 제공을 허용하면 물품 소유자가 QR 코드가 스캔된 위치를 확인할 수 있습니다.</p>
                {locationStatus === "saved" ? (
                  <p className="mt-2 text-xs font-medium text-success">스캔 위치가 저장되었습니다.</p>
                ) : locationStatus === "requesting" ? (
                  <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground"><Loader2 className="h-3.5 w-3.5 animate-spin" />현재 위치를 확인하는 중...</p>
                ) : locationError ? (
                  <p className="mt-2 text-xs text-muted-foreground">{locationError}</p>
                ) : null}
                {locationStatus !== "saved" && locationStatus !== "requesting" && scanToken && (
                  <Button type="button" variant="outline" size="sm" className="mt-3 rounded-xl" onClick={requestLocation}>위치정보 제공 허용</Button>
                )}
              </div>
            </div>
          </div>

          <Button size="lg" className="w-full gap-2 font-semibold h-12 rounded-2xl" onClick={() => navigate(`/scan/${qrToken}/contact`)}>
            <MessageCircle className="h-4 w-4" />
            주인에게 연락하기
          </Button>

          <p className="text-center text-xs text-muted-foreground">SafeTag는 개인정보를 공개하지 않고 안전하게 연결해드립니다.</p>
        </CardContent>
      </Card>
    </ScanShell>
  )
}
