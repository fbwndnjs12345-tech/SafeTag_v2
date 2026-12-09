import { useEffect, useRef, useState } from "react"
import { useLocation } from "wouter"
import { ArrowLeft, Camera, Loader2, QrCode, X } from "lucide-react"
import { fetchQrStickerStatus } from "@/lib/stickers"

type DetectorResult = { rawValue?: string }
function extractToken(raw: string): string {
  const value = raw.trim()
  if (!value) return ""
  try {
    const url = new URL(value)
    const scanMatch = url.pathname.match(/\/scan\/([^/]+)/)
    if (scanMatch?.[1]) return decodeURIComponent(scanMatch[1])
    return url.searchParams.get("qr") ?? url.searchParams.get("token") ?? value
  } catch {
    return value
  }
}

export default function ClaimQrPage() {
  const [, navigate] = useLocation()
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const scanningRef = useRef(false)
  const query = new URLSearchParams(window.location.search)
  const organizationMode = query.get("mode") === "organization"
  const organizationId = query.get("organizationId") || ""
  const [manualCode, setManualCode] = useState("")
  const [error, setError] = useState("")
  const [status, setStatus] = useState<"starting" | "ready" | "checking" | "unsupported">("starting")
  const [alreadyRegistered, setAlreadyRegistered] = useState(false)

  useEffect(() => {
    let active = true
    let frame = 0
    let detector: { detect: (source: HTMLVideoElement) => Promise<DetectorResult[]> } | null = null
    const start = async () => {
      try {
        const BarcodeDetectorCtor = (window as Window & { BarcodeDetector?: new (options?: { formats: string[] }) => { detect: (source: HTMLVideoElement) => Promise<DetectorResult[]> } }).BarcodeDetector
        if (!BarcodeDetectorCtor || !navigator.mediaDevices?.getUserMedia) {
          if (active) setStatus("unsupported")
          return
        }
        detector = new BarcodeDetectorCtor({ formats: ["qr_code"] })
        const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 1280 } } })
        if (!active) { stream.getTracks().forEach(track => track.stop()); return }
        streamRef.current = stream
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          await videoRef.current.play()
        }
        setStatus("ready")
        const scan = async () => {
          if (!active || scanningRef.current || !videoRef.current || !detector) return
          try {
            const results = await detector.detect(videoRef.current)
            const raw = results.find(result => result.rawValue)?.rawValue
            if (raw) {
              scanningRef.current = true
              await resolveCode(raw)
              return
            }
          } catch { /* camera frames can be temporarily unreadable */ }
          frame = window.requestAnimationFrame(scan)
        }
        frame = window.requestAnimationFrame(scan)
      } catch (cause) {
        if (active) {
          setStatus("unsupported")
          setError(cause instanceof Error && cause.name === "NotAllowedError" ? "카메라 권한을 허용해야 QR을 스캔할 수 있어요." : "카메라를 시작하지 못했습니다. QR 코드를 직접 입력해 주세요.")
        }
      }
    }
    void start()
    return () => {
      active = false
      window.cancelAnimationFrame(frame)
      streamRef.current?.getTracks().forEach(track => track.stop())
      streamRef.current = null
    }
  }, [])

  const resolveCode = async (raw: string) => {
    const token = extractToken(raw)
    if (!token) { setError("QR 코드에서 태그 정보를 읽지 못했습니다."); scanningRef.current = false; return }
    setStatus("checking")
    setError("")
    try {
      const stickerStatus = await fetchQrStickerStatus(token)
      if (stickerStatus === "registered") {
        setAlreadyRegistered(true)
        setStatus("ready")
        return
      }
      if (stickerStatus !== "delivered") {
        setError(stickerStatus === "retired" ? "사용이 종료된 SafeTag입니다." : "이 계정에 배송된 SafeTag가 아닙니다. 구매·배송 상태를 확인해 주세요.")
        setStatus("ready")
        scanningRef.current = false
        return
      }
      streamRef.current?.getTracks().forEach(track => track.stop())
      if (organizationMode) {
        if (!organizationId) throw new Error("워크스페이스 정보가 없습니다. 분실물 등록 화면에서 다시 시작해 주세요.")
        navigate("/organizations/" + encodeURIComponent(organizationId) + "/operations?qrStickerToken=" + encodeURIComponent(token))
        return
      }
      navigate("/register?mode=claim&tagId=" + encodeURIComponent(token))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "SafeTag 상태를 확인하지 못했습니다.")
      setStatus("ready")
      scanningRef.current = false
    }
  }

  return <main style={{ minHeight: "100dvh", background: "#101820", color: "#FFFFFF", display: "flex", flexDirection: "column", fontFamily: "Pretendard, -apple-system, BlinkMacSystemFont, sans-serif" }}>
    <header style={{ height: 60, display: "flex", alignItems: "center", gap: 12, padding: "0 20px" }}>
      <button type="button" onClick={() => navigate("/home")} aria-label="뒤로" style={{ border: 0, background: "transparent", color: "inherit", padding: 4 }}><ArrowLeft size={22}/></button>
      <strong style={{ fontSize: 17 }}>{organizationMode ? "워크스페이스 분실물 QR 연결" : "실물 SafeTag 등록"}</strong>
    </header>
    <section style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 20, gap: 18 }}>
      <div style={{ width: "min( min(100%, 320px), 72vw)", aspectRatio: "1", position: "relative", borderRadius: 24, overflow: "hidden", background: "#202B36" }}>
        <video ref={videoRef} muted playsInline aria-label="QR 코드 스캔 카메라" style={{ width: "100%", height: "100%", objectFit: "cover" }}/>
        {status !== "unsupported" && <div aria-hidden="true" style={{ position: "absolute", inset: 0, border: "3px solid #FFFFFF", borderRadius: 24, boxShadow: "inset 0 0 0 999px rgba(0,0,0,.16)", pointerEvents: "none" }}><span style={{ position: "absolute", inset: 22, border: "2px solid #3182F6", borderRadius: 18 }}/></div>}
        {status === "starting" && <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center" }}><Loader2 className="animate-spin" size={30}/></div>}
        {status === "unsupported" && <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", color: "#AAB6C2" }}><QrCode size={58}/></div>}
      </div>
      <div style={{ textAlign: "center" }}>
        <h1 style={{ margin: 0, fontSize: 19, fontWeight: 800 }}>QR 코드를 사각형 안에 맞춰주세요</h1>
        <p style={{ margin: "8px 0 0", color: "#B8C4D0", fontSize: 13, lineHeight: 1.6 }}>스티커 또는 키링의 SafeTag QR을 인식해 {organizationMode ? "워크스페이스 분실물 등록에 연결합니다." : "내 소지품에 연결합니다."}</p>
      </div>
      {status === "checking" && <p role="status" style={{ display: "flex", alignItems: "center", gap: 8, color: "#C8D9F5" }}><Loader2 className="animate-spin" size={17}/> SafeTag 확인 중</p>}
      {error && <p role="alert" style={{ width: "100%", maxWidth: 360, margin: 0, padding: 12, borderRadius: 12, background: "#3A2528", color: "#FFD7D9", fontSize: 13, lineHeight: 1.5 }}>{error}</p>}
      {alreadyRegistered && <div role="alertdialog" aria-modal="true" style={{ width: "100%", maxWidth: 360, padding: 18, borderRadius: 16, background: "#FFFFFF", color: "#191F28", boxSizing: "border-box" }}><h2 style={{ margin: 0, fontSize: 17 }}>이미 등록된 SafeTag입니다</h2><p style={{ margin: "8px 0 16px", color: "#6B7684", fontSize: 13, lineHeight: 1.5 }}>이미 다른 소지품에 연결된 태그입니다. 소유자에게 문의해 주세요.</p><button type="button" onClick={() => { setAlreadyRegistered(false); scanningRef.current = false }} style={{ width: "100%", height: 44, border: 0, borderRadius: 12, background: "#3182F6", color: "#FFFFFF", fontWeight: 700 }}>확인</button></div>}
      <form onSubmit={event => { event.preventDefault(); void resolveCode(manualCode) }} style={{ width: "100%", maxWidth: 360, display: "flex", gap: 8 }}>
        <input value={manualCode} onChange={event => setManualCode(event.target.value)} placeholder="QR 주소 또는 태그 코드 입력" aria-label="QR 주소 또는 태그 코드" style={{ flex: 1, minWidth: 0, height: 46, border: "1px solid #465361", borderRadius: 12, background: "#202B36", color: "#FFFFFF", padding: "0 12px", fontSize: 14 }}/>
        <button type="submit" disabled={!manualCode.trim() || status === "checking"} style={{ height: 46, padding: "0 16px", border: 0, borderRadius: 12, background: "#3182F6", color: "#FFFFFF", fontWeight: 700 }}>확인</button>
      </form>
      <p style={{ margin: 0, color: "#8F9EAC", fontSize: 11 }}>카메라가 작동하지 않으면 QR 주소를 직접 입력할 수 있어요.</p>
    </section>
  </main>
}
