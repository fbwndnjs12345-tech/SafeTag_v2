import { useEffect, useRef, useState } from "react"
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
    <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-center gap-2 py-5 sm:py-6">
      <SafeTagLogo className="h-8 w-8 rounded-xl bg-background p-1 shadow-sm" />
      <span className="text-lg font-bold tracking-tight">SafeTag</span>
    </div>
  )
}

function ScanShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="public-shell relative min-h-[100svh] bg-muted/40 flex flex-col">
      <ScanBrandHeader />
      <div className="flex min-h-[100svh] items-center justify-center px-4 py-16 sm:py-12">{children}</div>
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
  const [scanSessionError, setScanSessionError] = useState<string | null>(null)
  const locationAttemptedForToken = useRef<string | null>(null)

  const cacheScanToken = (token: string) => {
    setScanToken(token)
    storeFinderConversationToken(qrToken, token)
    try { window.sessionStorage.setItem(scanSessionKey(qrToken), token) } catch { /* Storage is optional in private and embedded browsers. */ }
  }

  const createScanSession = async () => {
    if (!qrToken) return null
    setScanSessionError(null)
    try {
      const token = await startFinderConversation(qrToken)
      cacheScanToken(token)
      return token
    } catch {
      setScanSessionError("스캔 세션을 시작하지 못했습니다. 연결 상태를 확인한 뒤 다시 시도해주세요.")
      return null
    }
  }

  useEffect(() => {
    if (!qrToken || !item || isLoading || isError) return
    let cancelled = false
    const existingSessionToken = (() => {
      try { return window.sessionStorage.getItem(scanSessionKey(qrToken)) } catch { return null }
    })()
    if (existingSessionToken && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(existingSessionToken)) {
      setScanToken(existingSessionToken)
      return
    }
    void startFinderConversation(qrToken)
      .then((token) => {
        if (cancelled) return
        setScanSessionError(null)
        cacheScanToken(token)
      })
      .catch(() => {
        // Keep the public item page usable and expose an explicit retry for scan/location features.
        if (!cancelled) setScanSessionError("스캔 세션을 시작하지 못했습니다. 연결 상태를 확인한 뒤 다시 시도해주세요.")
      })
    return () => { cancelled = true }
  }, [qrToken, item, isLoading, isError])

  const markLocationUnavailable = (token = scanToken) => {
    if (qrToken && token) void markFinderScanLocationUnavailable(qrToken, token).catch(() => undefined)
  }

  const requestLocation = () => {
    if (!qrToken || !scanToken) return
    if (!window.isSecureContext || !navigator.geolocation) {
      setLocationStatus("unavailable")
      setLocationError("이 환경에서 위치 기능을 사용할 수 없습니다. 카카오톡 메뉴에서 외부 브라우저로 열어 다시 시도해주세요.")
      markLocationUnavailable()
      return
    }
    setLocationStatus("requesting")
    setLocationError(null)
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const location = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: Number.isFinite(position.coords.accuracy) ? position.coords.accuracy : null,
        }
        void updateFinderScanLocation(qrToken, scanToken, location)
          .then(() => {
            setLocationStatus("saved")
            setLocationError(null)
          })
          .catch(async () => {
            // A QR link may reopen with an expired session token (common in in-app browsers
            // and restored tabs). Create one fresh server session and retry the same location once.
            try {
              const freshToken = await startFinderConversation(qrToken)
              cacheScanToken(freshToken)
              await updateFinderScanLocation(qrToken, freshToken, location)
              setLocationStatus("saved")
              setLocationError(null)
            } catch {
              setLocationStatus("unavailable")
              setLocationError("위치는 확인했지만 서버 저장에 실패했습니다. 연결 상태를 확인한 뒤 다시 시도해주세요.")
              markLocationUnavailable()
            }
          })
      },
      (error) => {
        setLocationStatus("unavailable")
        if (error.code === error.PERMISSION_DENIED) {
          setLocationError("위치 권한이 차단되어 있습니다. 카카오톡 또는 브라우저의 사이트 권한에서 위치를 허용한 뒤 다시 시도해주세요.")
        } else if (error.code === error.TIMEOUT) {
          setLocationError("위치 확인 시간이 초과되었습니다. 잠시 후 다시 시도하거나 외부 브라우저로 열어주세요.")
        } else {
          setLocationError("현재 위치를 확인하지 못했습니다. 기기의 위치 서비스가 켜져 있는지 확인해주세요.")
        }
        markLocationUnavailable()
      },
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 0 },
    )
  }

  // Automatically request location after the QR scan session exists. If permission
  // is denied in an in-app browser, the existing button remains available for retry.
  useEffect(() => {
    if (!qrToken || !scanToken || !item || locationStatus !== "pending") return
    if (locationAttemptedForToken.current === scanToken) return
    locationAttemptedForToken.current = scanToken
    requestLocation()
  }, [qrToken, scanToken, item, locationStatus])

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

  if (!item && !isError && !stickerStatusLoading && stickerStatus === "delivered") {
    return (
      <ScanShell>
        <Card className="relative w-full max-w-lg overflow-hidden rounded-[2rem] border-0 bg-card shadow-2xl animate-fade-in">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-primary via-primary/70 to-primary/20" />
          <div className="relative overflow-hidden px-6 pb-7 pt-10 text-center sm:px-10 sm:pt-12">
            <div className="absolute -right-20 -top-20 h-52 w-52 rounded-full bg-primary/10 blur-2xl" />
            <div className="absolute -left-20 bottom-0 h-44 w-44 rounded-full bg-primary/5 blur-2xl" />
            <div className="relative mx-auto flex h-20 w-20 items-center justify-center rounded-[1.75rem] bg-primary/10 text-primary shadow-inner ring-8 ring-primary/5">
              <Package className="h-9 w-9" />
            </div>
            <div className="relative mt-7">
              <p className="text-xs font-bold uppercase tracking-[0.22em] text-primary">WELCOME TO SAFETAG</p>
              <h1 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">새로운 SafeTag QR입니다</h1>
              <p className="mx-auto mt-3 max-w-md text-sm leading-7 text-muted-foreground sm:text-base">
                이 QR 스티커는 아직 물건에 연결되지 않았어요.<br className="hidden sm:block" />
                스티커를 붙인 물건을 등록하면 분실 시 안전하게 주인과 연결할 수 있어요.
              </p>
            </div>
            <div className="relative mt-7 grid gap-2 text-left sm:grid-cols-3">
              {[["01","스티커를 붙여요"],["02","물건 정보를 등록해요"],["03","분실 시 연결돼요"]].map(([n,t])=>(
                <div key={n} className="rounded-2xl border border-border/70 bg-muted/40 p-3">
                  <span className="text-[10px] font-bold text-primary">{n}</span>
                  <p className="mt-1 text-xs font-semibold leading-5">{t}</p>
                </div>
              ))}
            </div>
            <div className="relative mt-7">
              {user ? (
                <Link href={`/dashboard/register?qr=${encodeURIComponent(qrToken)}`} className="block w-full">
                  <Button size="lg" className="h-13 w-full rounded-2xl text-sm font-bold shadow-lg shadow-primary/20">이 QR을 내 물건에 등록 <span className="ml-1">→</span></Button>
                </Link>
              ) : (
                <div className="space-y-3">
                  <Link href={`/login?redirect=${encodeURIComponent("/dashboard/register?qr="+qrToken)}`} className="block w-full">
                    <Button size="lg" className="h-13 w-full rounded-2xl text-sm font-bold shadow-lg shadow-primary/20">로그인하고 바로 등록하기 <span className="ml-1">→</span></Button>
                  </Link>
                  <p className="text-xs text-muted-foreground">로그인하면 이 QR의 등록 화면으로 자동 이동합니다.</p>
                </div>
              )}
            </div>
          </div>
          <div className="border-t border-border/70 bg-muted/20 px-6 py-4 text-center sm:px-10">
            <p className="text-xs text-muted-foreground">SafeTag QR 스티커 하나로 내 물건을 더 안전하게 지켜보세요.</p>
          </div>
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
                {scanSessionError && !scanToken && (
                  <p className="mt-2 text-xs text-destructive" role="alert">{scanSessionError}</p>
                )}
                {!scanToken && (
                  <Button type="button" variant="outline" size="sm" className="mt-3 rounded-xl" onClick={() => void createScanSession()}>스캔 다시 시도</Button>
                )}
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
