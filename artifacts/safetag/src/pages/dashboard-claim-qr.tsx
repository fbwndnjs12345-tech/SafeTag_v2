import { useEffect, useRef, useState } from "react"
import { useLocation } from "wouter"
import { ArrowLeft, Flashlight, ImagePlus, Loader2, QrCode } from "lucide-react"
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
  const albumInputRef = useRef<HTMLInputElement>(null)
  const [flashEnabled, setFlashEnabled] = useState(false)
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

  const toggleFlash = async () => {
    const track = streamRef.current?.getVideoTracks()[0]
    if (!track) { setError("현재 카메라에서는 플래시를 사용할 수 없습니다."); return }
    try {
      await track.applyConstraints({ advanced: [{ torch: !flashEnabled } as unknown as MediaTrackConstraintSet] })
      setFlashEnabled(value => !value)
      setError("")
    } catch {
      setError("이 기기 또는 브라우저에서는 플래시를 지원하지 않습니다.")
    }
  }

  const readAlbumQr = async (file?: File) => {
    if (!file) return
    const BarcodeDetectorCtor = (window as Window & { BarcodeDetector?: new (options?: { formats: string[] }) => { detect: (source: ImageBitmap) => Promise<DetectorResult[]> } }).BarcodeDetector
    if (!BarcodeDetectorCtor) {
      setError("이 브라우저는 앨범 QR 인식을 지원하지 않습니다. QR 주소를 직접 입력해 주세요.")
      return
    }
    try {
      const bitmap = await createImageBitmap(file)
      try {
        const detector = new BarcodeDetectorCtor({ formats: ["qr_code"] })
        const results = await detector.detect(bitmap)
        const raw = results.find(result => result.rawValue)?.rawValue
        if (!raw) { setError("선택한 사진에서 QR 코드를 찾지 못했습니다."); return }
        await resolveCode(raw)
      } finally {
        bitmap.close()
      }
    } catch {
      setError("사진을 읽지 못했습니다. 다른 이미지를 선택해 주세요.")
    }
  }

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
      navigate("/register?mode=claim&tagId=" + encodeURIComponent(token))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "SafeTag 상태를 확인하지 못했습니다.")
      setStatus("ready")
      scanningRef.current = false
    }
  }

  return <main style={{ minHeight: "100dvh", background: "#101820", color: "#FFFFFF", display: "flex", flexDirection: "column", fontFamily: "Pretendard, -apple-system, BlinkMacSystemFont, sans-serif" }}>
    <header style={{ height: 60, display: "flex", alignItems: "center", gap: 12, padding: "0 20px" }}>
      <button type="button" onClick={() => navigate("/home")} aria-label="뒤로" style={{ border: 0, background: "transparent", color: "inherit", padding: 4, width:44, height:44, minWidth:44, minHeight:44, display:"flex", alignItems:"center", justifyContent:"center" }}><ArrowLeft size={22}/></button>
      <strong style={{ fontSize: 17 }}>실물 SafeTag 등록</strong>
    </header>
    <section style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 20, gap: 18 }}>
      <div style={{ width: "min( min(100%, 320px), 72vw)", aspectRatio: "1", position: "relative", borderRadius: 24, overflow: "hidden", background: "#202B36" }}>
        <video ref={videoRef} muted playsInline aria-label="QR 코드 스캔 카메라" style={{ width: "100%", height: "100%", objectFit: "cover" }}/>
        {status !== "unsupported" && <div aria-hidden="true" style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
          {[0,1,2,3].map(index=><span key={index} style={{position:"absolute",width:34,height:34,borderColor:"#FFFFFF",borderStyle:"solid",borderWidth:index===0?"3px 0 0 3px":index===1?"3px 3px 0 0":index===2?"0 0 3px 3px":"0 3px 3px 0",top:index<2?18:undefined,bottom:index>=2?18:undefined,left:index%2===0?18:undefined,right:index%2===1?18:undefined}}/>)}
          <span style={{position:"absolute",left:34,right:34,top:"50%",height:2,background:"#60A5FA",boxShadow:"0 0 12px #3B82F6"}}/>
        </div>}
        {status === "starting" && <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center" }}><Loader2 className="animate-spin" size={30}/></div>}
        {status === "unsupported" && <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", color: "#AAB6C2" }}><QrCode size={58}/></div>}
      </div>
      <div style={{ textAlign: "center" }}>
        <h1 style={{ margin: 0, fontSize: 19, fontWeight: 800 }}>QR 코드를 사각형 안에 맞춰주세요</h1>
        <p style={{ margin: "8px 0 0", color: "#B8C4D0", fontSize: 13, lineHeight: 1.6 }}>스티커 또는 키링에 부착된 SafeTag QR을 인식합니다.</p>
      </div>
      {status === "checking" && <p role="status" style={{ display: "flex", alignItems: "center", gap: 8, color: "#C8D9F5" }}><Loader2 className="animate-spin" size={17}/> SafeTag 확인 중</p>}
      {error && <p role="alert" style={{ width: "100%", maxWidth: 360, margin: 0, padding: 12, borderRadius: 12, background: "#3A2528", color: "#FFD7D9", fontSize: 13, lineHeight: 1.5 }}>{error}</p>}
      {alreadyRegistered && <div role="alertdialog" aria-modal="true" style={{ width: "100%", maxWidth: 360, padding: 18, borderRadius: 16, background: "#FFFFFF", color: "#191F28", boxSizing: "border-box" }}><h2 style={{ margin: 0, fontSize: 17 }}>이미 등록된 SafeTag입니다</h2><p style={{ margin: "8px 0 16px", color: "#6B7684", fontSize: 13, lineHeight: 1.5 }}>이미 다른 소지품에 연결된 태그입니다. 소유자에게 문의해 주세요.</p><button type="button" onClick={() => { setAlreadyRegistered(false); scanningRef.current = false }} style={{ width: "100%", height: 44, border: 0, borderRadius: 12, background: "#3182F6", color: "#FFFFFF", fontWeight: 700 }}>확인</button></div>}
      <input ref={albumInputRef} type="file" accept="image/*" onChange={event => { void readAlbumQr(event.target.files?.[0]); event.currentTarget.value = "" }} style={{display:"none"}}/>
      <div style={{display:"flex",width:"100%",maxWidth:360,gap:8}}>
        <button type="button" onClick={()=>void toggleFlash()} style={{flex:1,minHeight:44,border:"1px solid #465361",borderRadius:12,background:flashEnabled?"#24456A":"#202B36",color:"#FFFFFF",display:"flex",alignItems:"center",justifyContent:"center",gap:7,fontSize:13,fontWeight:650}}><Flashlight size={17}/>{flashEnabled?"플래시 끄기":"플래시 켜기"}</button>
        <button type="button" onClick={()=>albumInputRef.current?.click()} style={{flex:1,minHeight:44,border:"1px solid #465361",borderRadius:12,background:"#202B36",color:"#FFFFFF",display:"flex",alignItems:"center",justifyContent:"center",gap:7,fontSize:13,fontWeight:650}}><ImagePlus size={17}/>앨범에서 QR 불러오기</button>
      </div>
      <form onSubmit={event => { event.preventDefault(); void resolveCode(manualCode) }} style={{ width: "100%", maxWidth: 360, display: "flex", gap: 8 }}>
        <input value={manualCode} onChange={event => setManualCode(event.target.value)} placeholder="QR 주소 또는 태그 코드 입력" aria-label="QR 주소 또는 태그 코드" style={{ flex: 1, minWidth: 0, height: 46, border: "1px solid #465361", borderRadius: 12, background: "#202B36", color: "#FFFFFF", padding: "0 12px", fontSize: 14 }}/>
        <button type="submit" disabled={!manualCode.trim() || status === "checking"} style={{ height: 46, padding: "0 16px", border: 0, borderRadius: 12, background: "#3182F6", color: "#FFFFFF", fontWeight: 700 }}>확인</button>
      </form>
      <p style={{ margin: 0, color: "#8F9EAC", fontSize: 11 }}>카메라가 작동하지 않으면 QR 주소를 직접 입력할 수 있어요.</p>
    </section>
  </main>
}
