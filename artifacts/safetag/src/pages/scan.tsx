import { useCallback, useEffect, useRef, useState } from "react"
import { Link, useLocation, useParams } from "wouter"
import {
  Backpack,
  BriefcaseBusiness,
  Check,
  Headphones,
  KeyRound,
  Laptop,
  Loader2,
  LockKeyhole,
  MapPin,
  MessageCircle,
  Package,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Wallet,
  Watch,
} from "lucide-react"
import type { LucideIcon } from "lucide-react"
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

function getCategoryIcon(category: string): LucideIcon {
  const value = category.toLowerCase()
  if (/가방|백팩|bag|backpack/.test(value)) return Backpack
  if (/지갑|카드|wallet|card/.test(value)) return Wallet
  if (/전자|휴대폰|스마트폰|phone|전자기기/.test(value)) return Smartphone
  if (/노트북|컴퓨터|laptop/.test(value)) return Laptop
  if (/이어폰|헤드폰|audio|headphone/.test(value)) return Headphones
  if (/열쇠|키|key/.test(value)) return KeyRound
  if (/시계|watch/.test(value)) return Watch
  if (/서류|가방|briefcase/.test(value)) return BriefcaseBusiness
  return Package
}

function ScanHeader() {
  return (
    <header className="flex h-[52px] shrink-0 items-center justify-between border-b border-[#F2F4F6] px-5">
      <div className="flex items-center gap-2">
        <SafeTagLogo className="h-6 w-6" />
        <span className="text-[16px] font-bold tracking-[-0.04em] text-[#191F28]">SafeTag</span>
      </div>
      <div className="inline-flex h-7 items-center gap-1.5 rounded-full bg-[#EFF6FF] px-2.5 text-[12px] font-semibold text-[#3182F6]">
        <ShieldCheck className="h-3.5 w-3.5" />
        보안 연결됨
      </div>
    </header>
  )
}

function ScanShell({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="min-h-[100svh] bg-white text-[#191F28]"
      style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}
    >
      <ScanHeader />
      {children}
    </div>
  )
}

function LoadingState() {
  return (
    <ScanShell>
      <main className="mx-auto w-full max-w-md px-5 pb-48 pt-5" aria-label="물건 정보 불러오는 중">
        <div className="h-[220px] animate-pulse rounded-2xl bg-[#F2F4F6]" />
        <div className="mt-6 h-4 w-24 animate-pulse rounded bg-[#F2F4F6]" />
        <div className="mt-3 h-8 w-2/3 animate-pulse rounded bg-[#F2F4F6]" />
        <div className="mt-8 h-16 animate-pulse rounded-xl bg-[#F2F4F6]" />
      </main>
      <div className="fixed inset-x-0 bottom-0 border-t border-[#F2F4F6] bg-white/95 px-5 pt-4 backdrop-blur">
        <div className="mx-auto h-14 max-w-md animate-pulse rounded-[14px] bg-[#F2F4F6]" />
        <div style={{ height: "max(env(safe-area-inset-bottom), 12px)" }} />
      </div>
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
      <main className="mx-auto flex min-h-[calc(100svh-52px)] w-full max-w-md flex-col items-center justify-center px-6 pb-12 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#F2F4F6]">
          <Package className="h-7 w-7 text-[#8B95A1]" />
        </div>
        <h1 className="mt-6 text-[22px] font-bold leading-[1.35] tracking-[-0.04em]">{title}</h1>
        <p className="mt-2 max-w-[280px] text-[15px] leading-6 text-[#8B95A1]">{description}</p>
        {action && <div className="mt-7 w-full">{action}</div>}
      </main>
    </ScanShell>
  )
}

function LocationOnlyAction({
  disabled,
  status,
  message,
  onShare,
}: {
  disabled: boolean
  status: LocationStatus
  message: string
  onShare: () => void
}) {
  return (
    <div className="mt-1">
      <button
        type="button"
        onClick={onShare}
        disabled={disabled || status === "requesting" || status === "saved"}
        className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-3 text-[14px] font-semibold text-[#6B7684] transition-colors hover:bg-[#F7F8FA] hover:text-[#3182F6] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {status === "requesting" ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : status === "saved" ? (
          <Check className="h-4 w-4 text-[#3182F6]" />
        ) : (
          <MapPin className="h-4 w-4" />
        )}
        {status === "requesting"
          ? "발견 위치 공유 중"
          : status === "saved"
            ? "발견 위치를 공유했습니다"
            : "현재 발견 위치만 빠르게 공유하기"}
      </button>
      {message && (
        <p className="px-2 pb-1 text-center text-[12px] leading-5 text-[#8B95A1]" role="status" aria-live="polite">
          {message}
        </p>
      )}
    </div>
  )
}

/** Public item landing page opened after scanning a SafeTag QR code. */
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

  // Keep the existing server-side QR scan/conversation RPC. Location permission
  // is deliberately not requested until the finder chooses the location action.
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
      storeFinderConversationToken(qrToken, existingSessionToken)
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
          // The current in-memory session remains usable if storage is unavailable.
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
    if (!qrToken || !scanToken || locationStatus === "requesting" || locationStatus === "saved") return

    if (!window.isSecureContext || !navigator.geolocation) {
      setLocationStatus("error")
      setLocationMessage("이 기기에서는 위치 공유를 사용할 수 없습니다.")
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
            setLocationMessage("발견 위치가 물건 주인에게 전달되었습니다.")
          })
          .catch(() => {
            setLocationStatus("error")
            setLocationMessage("위치를 공유하지 못했습니다. 다시 시도해 주세요.")
            void markFinderScanLocationUnavailable(qrToken, scanToken).catch(() => undefined)
          })
      },
      (error) => {
        setLocationStatus(error.code === error.PERMISSION_DENIED ? "denied" : "error")
        setLocationMessage(
          error.code === error.PERMISSION_DENIED
            ? "위치 권한이 꺼져 있습니다. 메시지로도 알릴 수 있습니다."
            : "현재 위치를 확인하지 못했습니다. 다시 시도해 주세요.",
        )
        void markFinderScanLocationUnavailable(qrToken, scanToken).catch(() => undefined)
      },
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 30000 },
    )
  }, [qrToken, scanToken, locationStatus])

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
        description="물건의 QR 코드를 다시 스캔해 주세요."
      />
    )
  }

  if (isLoading || stickerStatusLoading) return <LoadingState />

  if (!item && !isError && stickerStatus === "delivered") {
    return (
      <ScanShell>
        <main className="mx-auto flex min-h-[calc(100svh-52px)] w-full max-w-md flex-col px-5 pb-8 pt-8">
          <div className="flex flex-1 flex-col justify-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EFF6FF] text-[#3182F6]">
              <Package className="h-7 w-7" />
            </div>
            <p className="mt-7 text-[12px] font-semibold tracking-[0.08em] text-[#8B95A1]">SAFETAG QR</p>
            <h1 className="mt-2 text-[24px] font-bold leading-[1.35] tracking-[-0.04em]">
              아직 물건에 연결되지 않은 QR입니다.
            </h1>
            <p className="mt-3 text-[15px] leading-6 text-[#6B7684]">
              QR을 물건에 등록하면 발견한 사람이 주인에게 연락할 수 있습니다.
            </p>
          </div>
          {user ? (
            <Link
              href={`/dashboard/register?qr=${encodeURIComponent(qrToken)}`}
              className="flex min-h-[56px] w-full items-center justify-center rounded-[14px] bg-[#3182F6] px-5 text-[15px] font-semibold text-white"
            >
              이 QR을 내 물건에 등록하기
            </Link>
          ) : (
            <Link
              href={`/login?redirect=${encodeURIComponent("/dashboard/register?qr=" + qrToken)}`}
              className="flex min-h-[56px] w-full items-center justify-center rounded-[14px] bg-[#3182F6] px-5 text-[15px] font-semibold text-white"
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
        title="물건 정보를 불러오지 못했습니다."
        description="네트워크를 확인한 뒤 다시 시도해 주세요."
        action={
          <Button
            type="button"
            onClick={() => void refetch()}
            className="h-[56px] w-full rounded-[14px] bg-[#3182F6] px-5 text-[15px] font-semibold text-white hover:bg-[#1B6FE5]"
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
  const CategoryIcon = getCategoryIcon(item.category)

  return (
    <ScanShell>
      <main className="mx-auto w-full max-w-md px-5 pb-[230px] pt-5">
        <section aria-label="분실물 정보">
          {isLost && (
            <div className="mb-3 inline-flex min-h-8 items-center gap-1.5 rounded-full bg-[#FFF0F1] px-3 text-[12px] font-semibold text-[#F04452]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#F04452]" />
              주인이 찾고 있는 물건입니다
            </div>
          )}

          {item.imageUrl ? (
            <div className="h-[220px] w-full overflow-hidden rounded-2xl bg-[#F2F4F6]">
              <img
                src={item.imageUrl}
                alt={item.name}
                className="h-full w-full object-contain"
                loading="eager"
                decoding="async"
              />
            </div>
          ) : (
            <div className="relative flex h-[220px] w-full items-center overflow-hidden rounded-2xl bg-[#F2F4F6] px-6">
              <div className="pointer-events-none absolute -right-8 -top-10 h-52 w-52 rounded-full border-[24px] border-white/60" />
              <div className="relative z-10 max-w-[72%]">
                <span className="text-[13px] font-semibold text-[#8B95A1]">
                  {categoryLabel(item.category)}
                </span>
                <h1 className="mt-2 break-words text-[26px] font-bold leading-[1.3] tracking-[-0.045em] text-[#191F28]">
                  {item.name}
                </h1>
                <p className="mt-2 text-[13px] font-medium text-[#8B95A1]">SafeTag 등록 물건</p>
              </div>
              <div className="absolute right-7 top-1/2 flex h-[104px] w-[104px] -translate-y-1/2 items-center justify-center rounded-[30px] bg-white/80 text-[#3182F6]">
                <CategoryIcon className="h-12 w-12 stroke-[1.5]" />
              </div>
            </div>
          )}

          <div className="mt-5">
            <div className="flex items-center gap-2">
              <span className="text-[13px] font-semibold text-[#8B95A1]">
                {categoryLabel(item.category)}
              </span>
              {statusInfo && !isLost && (
                <span className="text-[13px] font-medium text-[#8B95A1]">· {statusInfo.label}</span>
              )}
            </div>
            {item.imageUrl && (
              <h1 className="mt-1 break-words text-[26px] font-bold leading-[1.3] tracking-[-0.045em] text-[#191F28]">
                {item.name}
              </h1>
            )}
            {item.description && (
              <p className="mt-2 line-clamp-2 whitespace-pre-line text-[14px] leading-[1.55] text-[#6B7684]">
                {item.description}
              </p>
            )}
          </div>
        </section>

        <section className="mt-6 border-t border-[#F2F4F6] pt-4" aria-label="개인정보 보호 안내">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#3182F6]">
              <LockKeyhole className="h-[18px] w-[18px]" />
            </div>
            <div className="min-w-0">
              <p className="text-[14px] font-semibold leading-5 text-[#191F28]">
                연락처·전화번호는 서로 공개되지 않아요
              </p>
              <p className="mt-1 text-[12px] leading-5 text-[#8B95A1]">
                SafeTag 안에서 안전하게 연결됩니다.
              </p>
            </div>
          </div>
        </section>

        {sessionError && (
          <p className="mt-4 rounded-xl bg-[#FFF0F1] px-3 py-2.5 text-[13px] leading-5 text-[#D93645]" role="status">
            연결을 준비하지 못했습니다. 메시지 화면에서 다시 연결할 수 있습니다.
          </p>
        )}
      </main>

      <div
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[#F2F4F6] bg-white/95 px-5 pt-3 backdrop-blur-md"
        style={{ paddingBottom: "max(env(safe-area-inset-bottom), 12px)" }}
      >
        <div className="mx-auto w-full max-w-md">
          <Button
            type="button"
            onClick={() => navigate(`/scan/${qrToken}/contact`)}
            className="flex h-[56px] w-full items-center justify-center gap-2 rounded-[14px] bg-[#3182F6] px-5 text-[15px] font-bold text-white shadow-[0_2px_5px_rgba(49,130,246,0.18)] transition-colors hover:bg-[#1B6FE5] active:bg-[#155FC4]"
          >
            <MessageCircle className="h-[19px] w-[19px]" />
            주인에게 발견 알리고 메시지 보내기
          </Button>

          <LocationOnlyAction
            disabled={!scanToken}
            status={locationStatus}
            message={locationMessage || (sessionError ? "연결이 준비되면 위치를 공유할 수 있습니다." : "")}
            onShare={requestLocation}
          />
        </div>
      </div>
    </ScanShell>
  )
}
