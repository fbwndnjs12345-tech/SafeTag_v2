import { useEffect, useRef, useState } from "react"
import { useLocation } from "wouter"
import { ArrowLeft, Loader2, QrCode, Zap, ZapOff, ImagePlus } from "lucide-react"
import { resolvePhysicalQrCode } from "@/lib/stickers"
import jsQR from "jsqr"
import { validateImageFile } from "@/lib/image"

type DetectorResult = { rawValue?: string }
type BarcodeDetectorLike = { detect: (source: HTMLVideoElement | HTMLImageElement) => Promise<DetectorResult[]> }
type BarcodeDetectorConstructor = new (options?: { formats: string[] }) => BarcodeDetectorLike

function extractToken(raw: string): string {
  const value = raw.trim()
  if (!value) return ""
  if (/^ST-(?:KR-)?[A-Z0-9]{6,12}$/i.test(value)) return value.toUpperCase()
  try {
    const url = new URL(value)
    const nested = url.searchParams.get("redirect")
    if (nested) {
      try {
        const target = new URL(decodeURIComponent(nested), url.origin)
        const nestedCode = target.searchParams.get("tagId") ?? target.searchParams.get("qr_token") ?? target.searchParams.get("qr") ?? target.searchParams.get("token")
        if (nestedCode) return nestedCode
      } catch { /* continue with the outer URL */ }
    }
    const queryCode = url.searchParams.get("tagId") ?? url.searchParams.get("qr_token") ?? url.searchParams.get("qr") ?? url.searchParams.get("token")
    if (queryCode) return queryCode
    const parts = url.pathname.split("/").filter(Boolean)
    const scanIndex = parts.findIndex(part => part === "scan")
    if (scanIndex >= 0 && parts[scanIndex + 1]) return decodeURIComponent(parts[scanIndex + 1])
    const last = parts[parts.length - 1]
    return last && /^[0-9a-f-]{36}$/i.test(last) ? last : value
  } catch {
    return value.replace(/^.*\/(ST-[A-Z0-9]{6,12}|[0-9a-f-]{36})$/i, "$1")
  }
}

export default function ClaimQrPage() {
  const [, navigate] = useLocation()
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const scanningRef = useRef(false)
  const [manualCode, setManualCode] = useState(() => new URLSearchParams(window.location.search).get("code")?.trim() ?? "")
  const [error, setError] = useState("")
  const [status, setStatus] = useState<"starting" | "ready" | "checking" | "unsupported">("starting")
  const [alreadyRegistered, setAlreadyRegistered] = useState(false)
  const [flashOn, setFlashOn] = useState(false)
  const albumInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let active = true
    let frame = 0
    let detector: BarcodeDetectorLike | null = null
    let nativeMisses = 0
    const start = async () => {
      try {
        const BarcodeDetectorCtor = (window as Window & { BarcodeDetector?: BarcodeDetectorConstructor }).BarcodeDetector
        if (!navigator.mediaDevices?.getUserMedia) {
          if (active) {
            setStatus("unsupported")
            setError("이 브라우저에서는 카메라 접근을 사용할 수 없습니다. 앨범 이미지 또는 QR 코드 수동 입력을 이용해주세요.")
          }
          return
        }
        if (BarcodeDetectorCtor) {
          try { detector = new BarcodeDetectorCtor({ formats: ["qr_code"] }) }
          catch { detector = null }
        }
        const canvas = document.createElement("canvas")
        const context = canvas.getContext("2d", { willReadFrequently: true })
        let lastScanAt = 0
        const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 1280 } } })
        if (!active) { stream.getTracks().forEach(track => track.stop()); return }
        streamRef.current = stream
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          await videoRef.current.play()
        }
        setStatus("ready")
        const scan = async () => {
          if (!active || scanningRef.current || !videoRef.current) return
          if (Date.now() - lastScanAt >= 180 && videoRef.current.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
            lastScanAt = Date.now()
            try {
              let raw: string | undefined
              if (detector) {
                try {
                  const results = await detector.detect(videoRef.current)
                  raw = results.find(result => result.rawValue)?.rawValue
                  nativeMisses = raw ? 0 : nativeMisses + 1
                  if (nativeMisses >= 3) detector = null
                } catch {
                  // Some mobile browsers expose BarcodeDetector but fail at runtime.
                  // Disable it and decode the same frame with jsQR instead.
                  detector = null
                }
              }
              if (!raw && !detector && context) {
                canvas.width = videoRef.current.videoWidth
                canvas.height = videoRef.current.videoHeight
                context.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height)
                const frameData = context.getImageData(0, 0, canvas.width, canvas.height)
                raw = jsQR(frameData.data, frameData.width, frameData.height, { inversionAttempts: "attemptBoth" })?.data
              }
              if (raw) {
                scanningRef.current = true
                await resolveCode(raw)
                if (active) frame = window.requestAnimationFrame(scan)
                return
              }
            } catch { /* ignore unreadable camera frames */ }
          }
          frame = window.requestAnimationFrame(scan)
        }
        frame = window.requestAnimationFrame(scan)
      } catch (cause) {
        streamRef.current?.getTracks().forEach(track => track.stop())
        streamRef.current = null
        if (active) {
          setStatus("unsupported")
          setError(cause instanceof Error && cause.name === "NotAllowedError" ? "카메라 권한을 허용해야 QR을 스캔할 수 있어요." : "카메라를 시작하지 못했습니다. 아래 입력창에 전체 QR 주소 또는 ST- 시리얼을 직접 입력해 주세요.")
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
    const code = extractToken(raw)
    if (!code) { setError("QR 코드에서 태그 정보를 읽지 못했습니다."); scanningRef.current = false; return }
    setStatus("checking")
    setError("")
    setAlreadyRegistered(false)
    try {
      const sticker = await resolvePhysicalQrCode(code)
      if (!sticker) throw new Error("등록되지 않은 QR 코드입니다. 코드 또는 시리얼을 다시 확인해주세요.")
      if (sticker.status === "registered") {
        setAlreadyRegistered(true)
        setStatus("ready")
        scanningRef.current = false
        return
      }
      if (sticker.status === "retired") throw new Error("사용이 종료된 QR 태그입니다. 새 SafeTag를 사용해주세요.")
      if (!["available", "delivered"].includes(sticker.status)) throw new Error("현재 등록할 수 없는 QR 태그입니다. 구매·배송 상태를 확인해주세요.")
      streamRef.current?.getTracks().forEach(track => track.stop())
      navigate("/register?mode=claim&tagId=" + encodeURIComponent(sticker.qrToken))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "SafeTag 상태를 확인하지 못했습니다.")
      setStatus("ready")
      scanningRef.current = false
    }
  }

  const toggleFlash = async () => {
    const track = streamRef.current?.getVideoTracks()[0]
    if (!track) { setError("현재 카메라에서는 플래시를 사용할 수 없습니다."); return }
    try {
      await track.applyConstraints({ advanced: [{ torch: !flashOn } as unknown as MediaTrackConstraintSet] })
      setFlashOn(value => !value)
      setError("")
    } catch { setError("기기 또는 브라우저가 플래시를 지원하지 않습니다.") }
  }

  const readAlbumQr = async (file: File) => {
    const validationError = validateImageFile(file)
    if (validationError) { setError(validationError); return }
    let objectUrl = ""
    try {
      const image = new Image()
      objectUrl = URL.createObjectURL(file)
      image.src = objectUrl
      await image.decode()
      const BarcodeDetectorCtor = (window as Window & { BarcodeDetector?: BarcodeDetectorConstructor }).BarcodeDetector
      let result: string | undefined
      if (BarcodeDetectorCtor) {
        try {
          const detector = new BarcodeDetectorCtor({ formats: ["qr_code"] })
          result = (await detector.detect(image)).find(value => value.rawValue)?.rawValue
        } catch {
          // Continue with the standards-based pixel decoder below.
          result = undefined
        }
      }
      if (!result) {
        const canvas = document.createElement("canvas")
        const scale = Math.min(1, 2048 / Math.max(image.naturalWidth, image.naturalHeight))
        canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
        canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
        const context = canvas.getContext("2d", { willReadFrequently: true })
        if (!context) throw new Error("이미지 디코더를 초기화하지 못했습니다.")
        context.drawImage(image, 0, 0, canvas.width, canvas.height)
        const imageData = context.getImageData(0, 0, canvas.width, canvas.height)
        result = jsQR(imageData.data, imageData.width, imageData.height, { inversionAttempts: "attemptBoth" })?.data
      }
      if (!result) throw new Error("이미지에서 QR 코드를 찾지 못했습니다.")
      await resolveCode(result)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "이미지 QR을 읽지 못했습니다.")
    } finally {
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }

  return <main style={{ minHeight: "100dvh", background: "#101820", color: "#FFFFFF", display: "flex", flexDirection: "column", fontFamily: "Pretendard, -apple-system, BlinkMacSystemFont, sans-serif" }}>
    <header style={{ height: 60, display: "flex", alignItems: "center", gap: 12, padding: "0 20px" }}>
      <button type="button" onClick={() => navigate("/home")} aria-label="뒤로" style={{ border: 0, background: "transparent", color: "inherit", padding: 4 }}><ArrowLeft size={22}/></button>
      <strong style={{ fontSize: 17 }}>실물 SafeTag 등록</strong>
    </header>
    <section style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 20, gap: 18 }}>
      <div style={{ width: "min( min(100%, 320px), 72vw)", aspectRatio: "1", position: "relative", borderRadius: 24, overflow: "hidden", background: "#202B36" }}>
        <video ref={videoRef} muted playsInline aria-label="QR 코드 스캔 카메라" style={{ width: "100%", height: "100%", objectFit: "cover" }}/>
        {status !== "unsupported" && <div aria-hidden="true" style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,.22)", pointerEvents: "none" }}><span style={{ position: "absolute", inset: 24, borderRadius: 16, boxShadow: "0 0 0 999px rgba(0,0,0,.32)" }}/>{[[0,0],[1,0],[0,1],[1,1]].map(([x,y])=><span key={x+"-"+y} style={{position:"absolute",width:30,height:30,borderColor:"#FFFFFF",borderStyle:"solid",borderWidth: x===0?(y===0?"3px 0 0 3px":"0 0 3px 3px"):(y===0?"3px 3px 0 0":"0 3px 3px 0"),top:y===0?22:undefined,bottom:y===1?22:undefined,left:x===0?22:undefined,right:x===1?22:undefined,borderRadius:5}}/> )}</div>}
        {status === "starting" && <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center" }}><Loader2 className="animate-spin" size={30}/></div>}
        {status === "unsupported" && <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", color: "#AAB6C2" }}><QrCode size={58}/></div>}
      </div>
      {status === "unsupported" && <p role="status" style={{width:"100%",maxWidth:360,margin:0,padding:"12px 14px",borderRadius:12,background:"#253342",color:"#E6F0FA",fontSize:13,lineHeight:1.55}}>현재 브라우저에서 자동 QR 인식을 사용할 수 없습니다. QR에 인쇄된 ST- 시리얼 또는 전체 QR 주소를 아래 입력창에 직접 입력해 주세요.</p>}
      <div style={{ textAlign: "center" }}>
        <h1 style={{ margin: 0, fontSize: 19, fontWeight: 800 }}>QR 코드를 사각형 안에 맞춰주세요</h1>
        <p style={{ margin: "8px 0 0", color: "#B8C4D0", fontSize: 13, lineHeight: 1.6 }}>스티커 또는 키링에 부착된 SafeTag QR을 인식합니다.</p>
      </div>
      {status === "checking" && <p role="status" style={{ display: "flex", alignItems: "center", gap: 8, color: "#C8D9F5" }}><Loader2 className="animate-spin" size={17}/> SafeTag 확인 중</p>}
      {error && <p role="alert" style={{ width: "100%", maxWidth: 360, margin: 0, padding: 12, borderRadius: 12, background: "#3A2528", color: "#FFD7D9", fontSize: 13, lineHeight: 1.5 }}>{error}</p>}
      {alreadyRegistered && <div role="alertdialog" aria-modal="true" style={{ width: "100%", maxWidth: 360, padding: 18, borderRadius: 16, background: "#FFFFFF", color: "#191F28", boxSizing: "border-box" }}><h2 style={{ margin: 0, fontSize: 17 }}>이미 등록된 SafeTag입니다</h2><p style={{ margin: "8px 0 16px", color: "#6B7684", fontSize: 13, lineHeight: 1.5 }}>이미 다른 소지품에 연결된 태그입니다. 소유자에게 문의해 주세요.</p><button type="button" onClick={() => { setAlreadyRegistered(false); scanningRef.current = false }} style={{ width: "100%", height: 44, border: 0, borderRadius: 12, background: "#3182F6", color: "#FFFFFF", fontWeight: 700 }}>확인</button></div>}
      <div style={{display:"flex",gap:8,width:"100%",maxWidth:360}}><button type="button" onClick={()=>void toggleFlash()} style={{height:42,padding:"0 12px",border:"1px solid #465361",borderRadius:12,background:"#202B36",color:"#FFFFFF",display:"inline-flex",alignItems:"center",gap:6,fontSize:12}}>{flashOn?<ZapOff size={15}/>:<Zap size={15}/>}플래시 {flashOn?"끄기":"켜기"}</button><input ref={albumInputRef} type="file" accept="image/*" hidden onChange={event=>{const file=event.target.files?.[0];if(file)void readAlbumQr(file);event.currentTarget.value=""}}/><button type="button" onClick={()=>albumInputRef.current?.click()} style={{height:42,padding:"0 12px",border:"1px solid #465361",borderRadius:12,background:"#202B36",color:"#FFFFFF",display:"inline-flex",alignItems:"center",gap:6,fontSize:12}}><ImagePlus size={15}/>앨범에서 불러오기</button></div><form onSubmit={event => { event.preventDefault(); void resolveCode(manualCode) }} style={{ width: "100%", maxWidth: 360, display: "flex", gap: 8 }}>
        <input value={manualCode} onChange={event => setManualCode(event.target.value)} placeholder="전체 QR 주소, ST-시리얼 또는 QR 토큰 입력" aria-label="QR 주소 또는 태그 코드" style={{ flex: 1, minWidth: 0, height: 46, border: "1px solid #465361", borderRadius: 12, background: "#202B36", color: "#FFFFFF", padding: "0 12px", fontSize: 14 }}/>
        <button type="submit" disabled={!manualCode.trim() || status === "checking"} style={{ height: 46, padding: "0 16px", border: 0, borderRadius: 12, background: "#3182F6", color: "#FFFFFF", fontWeight: 700 }}>확인</button>
      </form>
      <p style={{ margin: 0, color: "#8F9EAC", fontSize: 11 }}>실물 QR은 무료 등록 한도와 별도로 등록할 수 있습니다.</p>
    </section>
  </main>
}
