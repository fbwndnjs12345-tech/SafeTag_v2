import { useCallback, useEffect, useRef, useState } from "react"
import { useLocation, useParams, Link } from "wouter"
import { ImageOff, MessageCircle, MapPin, Loader2, ShieldCheck, Package, RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { ITEM_CATEGORIES, ITEM_STATUSES } from "@/constants"
import { usePublicItem, useQrStickerStatus } from "@/hooks/use-items"
import { useAuth } from "@/hooks/use-auth"
import {
  markFinderScanLocationUnavailable,
  startFinderConversation,
  storeFinderConversationToken,
  updateFinderScanLocation,
} from "@/lib/messages"
import { SafeTagLogo } from "@/components/ui/safetag-logo"

const categoryLabel = (category: string) =>
  ITEM_CATEGORIES.find((entry) => entry.value === category)?.label ?? category

const scanSessionKey = (qrToken: string) => `safetag:qr-scan-session:${qrToken}`

type LocationStatus = "idle" | "requesting" | "saved" | "denied" | "error"

function ScanHeader() {
  return (
    <header className="flex h-14 shrink-0 items-center justify-center gap-2">
      <SafeTagLogo className="h-7 w-7" />
      <span className="text-[17px] font-bold tracking-[-0.04em] text-[#191F28]">SafeTag</span>
    </header>
  )
}

function ScanShell({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="flex min-h-[100svh] flex-col bg-white text-[#191F28]"
      style={{
        paddingTop: "max(env(safe-area-inset-top), 8px)",
        paddingBottom: "max(env(safe-area-inset-bottom), 16px)",
      }}
    >
      <ScanHeader />
      {children}
    </div>
  )
}

function LoadingState() {
  return (
    <ScanShell>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pt-6">
        <div className="h-40 w-full animate-pulse rounded-xl bg-[#F2F4F6]" />
        <div className="mt-6 h-7 w-2/3 animate-pulse rounded bg-[#F2F4F6]" />
        <div className="mt-3 h-4 w-1/3 animate-pulse rounded bg-[#F2F4F6]" />
        <div className="mt-8 h-5 w-full animate-pulse rounded bg-[#F2F4F6]" />
        <div className="mt-auto h-[52px] w-full animate-pulse rounded-xl bg-[#F2F4F6]" />
      </main>
    </ScanShell>
  )
}

function MessageState({
  title,
  description,
  action,
}: {
  title: string
  description: string
  action?: React.ReactNode
}) {
  return (
    <ScanShell>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-6 pb-8 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#F2F4F6]">
          <Package className="h-6 w-6 text-[#8B95A1]" />
        </div>
        <h1 className="mt-6 text-[22px] font-bold leading-[1.35] tracking-[-0.04em]">{title}</h1>
        <p className="mt-2 max-w-[280px] text-[15px] leading-6 text-[#8B95A1]">{description}</p>
        {action && <div className="mt-7 w-full">{action}</div>}
      </main>
    </ScanShell>
  )
}

/** Public, unauthenticated item page reached by scanning an item's QR code. */
export default function ScanPage() {
  const { qrToken: routeQrToken } = useParams<{ qrToken: string }>()
  const qrToken =
    routeQrToken || new URLSearchParams(window.location.search).get("qr")?.trim() || ""
  const [, navigate] = useLocation()
  const { data: item, isLoading, isError, refetch } = usePublicItem(qrToken)
  const { data: stickerStatus, isLoading: stickerStatusLoading } = useQrStickerStatus(qrToken)
  const { user } = useAuth()

  const [scanToken, setScanToken] = useState<string | null>(null)
  const [sessionError, setSessionError] = useState(false)
  const [locationStatus, setLocationStatus] = useState<LocationStatus>("idle")
  const [locationMessage, setLocationMessage] = useState("")
  const locationAttemptedForToken = useRef<string | null>(null)

  // Create/reuse the anonymous finder session without requesting device location.
  // The QR scan notification path remains server-side and does not depend on location permission.
  useEffect(() => {
    if (!qrToken || !item || isLoading || isError) return

    let cancelled = false
    setSessionError(false)

    const existingSessionToken = (() => {
      try {
        return window.sessionStorage.getItem(scanSessionKey(qrToken))
      } catch {
        return null
      }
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
        try {
          window.sessionStorage.setItem(scanSessionKey(qrToken), token)
        } catch {
          // Session storage is optional; the in-memory token remains usable.
        }
      })
      .catch(() => {
        if (!cancelled) setSessionError(true)
      })

    return () => {
      cancelled = true
    }
  }, [qrToken, item, isLoading, isError])

  const requestLocation = useCallback(() => {
    if (!qrToken || !scanToken || locationStatus === "requesting") return

    if (!window.isSecureContext || !navigator.geolocation) {
      setLocationStatus("error")
      setLocationMessage("이 브라우저에서는 위치를 공유할 수 없습니다.")
      void markFinderScanLocationUnavailable(qrToken, scanToken).catch(() => undefined)
      return
    }

    setLocationStatus("requesting")
    setLocationMessage("")

    navigator.geolocation.getCurrentPosition(
      (position) => {
        void updateFinderScanLocation(qrToken, scanToken, {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: Number.isFinite(position.coords.accuracy)
            ? position.coords.accuracy
            : null,
        })
          .then(() => {
            setLocationStatus("saved")
            setLocationMessage("발견 위치를 주인에게 전달했습니다.")
          })
          .catch(() => {
            setLocationStatus("error")
            setLocationMessage("위치를 저장하지 못했습니다. 다시 시도할 수 있습니다.")
            void markFinderScanLocationUnavailable(qrToken, scanToken).catch(() => undefined)
          })
      },
      (error) => {
        setLocationStatus(error.code === error.PERMISSION_DENIED ? "denied" : "error")
        setLocationMessage(
          error.code === error.PERMISSION_DENIED
            ? "위치 권한이 허용되지 않았습니다. 메시지는 계속 이용할 수 있습니다."
            : "현재 위치를 확인하지 못했습니다. 다시 시도할 수 있습니다.",
        )
        void markFinderScanLocationUnavailable(qrToken, scanToken).catch(() => undefined)
      },
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 30000 },
    )
  }, [qrToken, scanToken, locationStatus])

  // Reset optional location UI when a different QR session is loaded.
  useEffect(() => {
    if (!scanToken || locationAttemptedForToken.current === scanToken) return
    locationAttemptedForToken.current = scanToken
    setLocationStatus("idle")
    setLocationMessage("")
  }, [scanToken])

  if (!qrToken) {
    return (
      <MessageState
        title="QR 정보를 확인할 수 없습니다."
        description="QR 코드를 다시 스캔해 주세요."
      />
    )
  }

  if (isLoading || stickerStatusLoading) return <LoadingState />

  if (!item && !isError && stickerStatus === "delivered") {
    return (
      <ScanShell>
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pb-5 pt-8">
          <div className="flex flex-1 flex-col justify-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F2F4F6]">
              <Package className="h-7 w-7 text-[#3182F6]" />
            </div>
            <p className="mt-7 text-[13px] font-medium text-[#8B95A1]">SAFETAG QR</p>
            <h1 className="mt-2 text-[24px] font-bold leading-[1.35] tracking-[-0.04em]">
              아직 등록되지 않은 QR입니다.
            </h1>
            <p className="mt-3 text-[15px] leading-6 text-[#8B95A1]">
              물건에 연결되면 발견한 사람이 주인에게 연락할 수 있습니다.
            </p>
          </div>
          {user ? (
            <Link
              href={`/dashboard/register?qr=${encodeURIComponent(qrToken)}`}
              className="flex min-h-[52px] w-full items-center justify-center rounded-xl bg-[#3182F6] px-5 text-[15px] font-semibold text-white"
            >
              이 QR을 내 물건에 등록하기
            </Link>
          ) : (
            <Link
              href={`/login?redirect=${encodeURIComponent("/dashboard/register?qr=" + qrToken)}`}
              className="flex min-h-[52px] w-full items-center justify-center rounded-xl bg-[#3182F6] px-5 text-[15px] font-semibold text-white"
            >
              로그인하고 QR 등록하기
            </Link>
          )}
        </main>
      </ScanShell>
    )
  }

  if (isError || !item) {
    return (
      <MessageState
        title="물건 정보를 찾을 수 없습니다."
        description="QR 코드가 올바른지 다시 확인해 주세요."
        action={
          <Button
            type="button"
            onClick={() => void refetch()}
            className="h-[52px] w-full rounded-xl bg-[#3182F6] px-5 text-[15px] font-semibold text-white hover:bg-[#1B6FE5]"
          >
            <RefreshCw className="mr-2 h-4 w-4" />
            다시 불러오기
          </Button>
        }
      />
    )
  }

  const statusInfo = ITEM_STATUSES[item.status]
  const isLost = item.status === "lost"

  return (
    <ScanShell>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pb-4 pt-4">
        <section className="flex flex-1 flex-col">
          <div className="relative flex h-[clamp(150px,26svh,220px)] w-full items-center justify-center overflow-hidden rounded-xl bg-[#F2F4F6]">
            {item.imageUrl ? (
              <img
                src={item.imageUrl}
                alt={item.name}
                className="h-full w-full object-contain"
              />
            ) : (
              <div className="flex flex-col items-center gap-2 text-[#8B95A1]">
                <ImageOff className="h-8 w-8" />
                <span className="text-[13px] font-medium">등록된 사진이 없습니다.</span>
              </div>
            )}
          </div>

          <div className="mt-5">
            <div className="flex items-center gap-2">
              <span className="text-[13px] font-medium text-[#8B95A1]">
                {categoryLabel(item.category)}
              </span>
              {statusInfo && (
                <span
                  className={
                    isLost
                      ? "text-[13px] font-semibold text-[#F04452]"
                      : "text-[13px] font-medium text-[#8B95A1]"
                  }
                >
                  · {statusInfo.label}
                </span>
              )}
            </div>
            <h1 className="mt-1 break-words text-[24px] font-bold leading-[1.35] tracking-[-0.04em] text-[#191F28]">
              {item.name}
            </h1>
            {item.description && (
              <p className="mt-2 line-clamp-2 whitespace-pre-line text-[15px] leading-[1.5] text-[#8B95A1]">
                {item.description}
              </p>
            )}
          </div>

          <div className="mt-6 flex items-start gap-3 border-y border-[#F2F4F6] py-4">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#3182F6]" />
            <div>
              <p className="text-[15px] font-semibold leading-5 text-[#191F28]">
                연락처는 공개되지 않습니다.
              </p>
              <p className="mt-1 text-[13px] leading-5 text-[#8B95A1]">
                SafeTag 메시지로 주인에게 안전하게 전달됩니다.
              </p>
            </div>
          </div>

          <div className="mt-4">
            {locationStatus === "saved" ? (
              <p className="flex items-center gap-2 text-[13px] font-medium text-[#3182F6]" role="status">
                <MapPin className="h-4 w-4" />
                {locationMessage}
              </p>
            ) : (
              <button
                type="button"
                onClick={requestLocation}
                disabled={!scanToken || locationStatus === "requesting"}
                className="inline-flex min-h-10 items-center gap-2 text-left text-[13px] font-medium text-[#8B95A1] underline-offset-4 hover:text-[#3182F6] hover:underline disabled:opacity-60"
              >
                {locationStatus === "requesting" ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <MapPin className="h-4 w-4" />
                )}
                {locationStatus === "requesting"
                  ? "발견 위치 확인 중"
                  : "발견 위치도 함께 알리기 (선택)"}
              </button>
            )}
            {locationMessage && locationStatus !== "saved" && (
              <p className="mt-1 text-[13px] leading-5 text-[#8B95A1]" role="status">
                {locationMessage}
              </p>
            )}
            {sessionError && (
              <p className="mt-1 text-[13px] leading-5 text-[#8B95A1]" role="status">
                위치 공유는 사용할 수 없지만 주인에게 메시지를 보낼 수 있습니다.
              </p>
            )}
          </div>
        </section>

        <div className="mt-5">
          <Button
            type="button"
            onClick={() => navigate(`/scan/${qrToken}/contact`)}
            className="flex h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-[#3182F6] px-5 text-[15px] font-semibold text-white hover:bg-[#1B6FE5] active:bg-[#155FC4]"
          >
            <MessageCircle className="h-[18px] w-[18px]" />
            주인에게 발견 알리기
          </Button>
          <p className="mt-3 text-center text-[13px] font-medium text-[#8B95A1]">
            앱 설치나 회원가입 없이 메시지를 보낼 수 있습니다.
          </p>
        </div>
      </main>
    </ScanShell>
  )
}
