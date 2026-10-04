import * as React from "react"
import { cn } from "@/lib/utils"

type SafeTagLoadingSize = "sm" | "md" | "lg"
type SafeTagLoadingVariant = "inline" | "page" | "overlay"

interface SafeTagLoadingAnimationProps extends React.HTMLAttributes<HTMLDivElement> {
  size?: SafeTagLoadingSize
  variant?: SafeTagLoadingVariant
  label?: string
}

const sizeClasses: Record<SafeTagLoadingSize, string> = {
  sm: "h-10 w-10",
  md: "h-28 w-28",
  lg: "h-40 w-40",
}

/**
 * SafeTag loader
 *
 * Uses the real SafeTag logo image as the only source of geometry.
 * The canvas first draws the logo's real outer edges with a small brush,
 * then fills the exact logo with several organic paint passes.
 */
export function SafeTagLoadingAnimation({
  size = "md",
  variant = "inline",
  label = "SafeTag를 준비하는 중",
  className,
  ...props
}: SafeTagLoadingAnimationProps) {
  const canvasRef = React.useRef<HTMLCanvasElement>(null)
  const wrapperClasses = {
    inline: "inline-flex",
    page: "flex min-h-[180px] w-full items-center justify-center",
    overlay: "flex min-h-screen w-full items-center justify-center bg-background/95",
  }[variant]

  React.useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext("2d", { alpha: true })
    if (!ctx) return

    let raf = 0
    let cancelled = false
    const image = new Image()
    image.src = "/safetag-logo.png"

    const draw = () => {
      if (cancelled) return

      const cssSize = canvas.clientWidth || 112
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const resolution = Math.round(cssSize * dpr)
      canvas.width = resolution
      canvas.height = resolution
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, cssSize, cssSize)

      const work = Math.max(180, Math.min(320, Math.round(cssSize * 2.2)))
      const offscreen = document.createElement("canvas")
      offscreen.width = work
      offscreen.height = work
      const source = offscreen.getContext("2d", { willReadFrequently: true })
      if (!source) return

      source.clearRect(0, 0, work, work)
      source.drawImage(image, 0, 0, work, work)

      const pixels = source.getImageData(0, 0, work, work)
      const data = pixels.data
      const foreground = new Uint8Array(work * work)

      for (let y = 0; y < work; y += 1) {
        for (let x = 0; x < work; x += 1) {
          const i = (y * work + x) * 4
          const a = data[i + 3]
          const r = data[i]
          const g = data[i + 1]
          const b = data[i + 2]
          // Works for both transparent and white-backed versions of the asset.
          foreground[y * work + x] =
            a > 18 && !(r > 246 && g > 246 && b > 246) ? 1 : 0
        }
      }

      const edge: Array<[number, number]> = []
      for (let y = 1; y < work - 1; y += 1) {
        for (let x = 1; x < work - 1; x += 1) {
          const p = y * work + x
          if (!foreground[p]) continue
          if (
            !foreground[p - 1] ||
            !foreground[p + 1] ||
            !foreground[p - work] ||
            !foreground[p + work]
          ) {
            edge.push([x, y])
          }
        }
      }

      // A stable angular order gives the brush a natural "around the mark" motion
      // without inventing a second logo shape.
      const cx = work / 2
      const cy = work / 2
      edge.sort((a, b) => Math.atan2(a[1] - cy, a[0] - cx) - Math.atan2(b[1] - cy, b[0] - cx))

      const started = performance.now()
      const duration = 3000

      const frame = (now: number) => {
        if (cancelled) return
        const t = ((now - started) % 3900) / 3900
        ctx.clearRect(0, 0, cssSize, cssSize)

        const scale = cssSize / work
        ctx.save()
        ctx.scale(scale, scale)

        // 0–48%: literally draw the real logo's edge with a pen/brush.
        const drawProgress = Math.min(1, Math.max(0, t / 0.48))
        const edgeCount = Math.floor(edge.length * drawProgress)
        ctx.lineWidth = Math.max(1.25, work / 125)
        ctx.lineCap = "round"
        ctx.lineJoin = "round"
        ctx.strokeStyle = "#0b1b3a"
        ctx.beginPath()

        for (let i = 0; i < edgeCount; i += 1) {
          const [x, y] = edge[i]
          ctx.moveTo(x - 0.55, y)
          ctx.lineTo(x + 0.55, y)
        }
        ctx.stroke()

        // 48–82%: paint the exact source image in overlapping brush passes.
        if (t >= 0.44) {
          const paintProgress = Math.min(1, Math.max(0, (t - 0.44) / 0.38))
          ctx.save()
          ctx.globalAlpha = 1
          ctx.beginPath()
          const strokeCount = 14
          for (let i = 0; i < strokeCount; i += 1) {
            const y = (i / (strokeCount - 1)) * work
            const reveal = Math.min(
              work,
              Math.max(0, paintProgress * (work + 34) - i * 4)
            )
            ctx.rect(0, y - work / 18, reveal, work / 9)
          }
          ctx.clip()
          ctx.drawImage(image, 0, 0, work, work)
          ctx.restore()
        }

        // Small wet-brush highlight: subtle, not a scan line.
        if (t >= 0.48 && t <= 0.84) {
          const p = (t - 0.48) / 0.36
          const y = p * work
          ctx.strokeStyle = "rgba(255,255,255,.55)"
          ctx.lineWidth = Math.max(2, work / 36)
          ctx.beginPath()
          ctx.moveTo(10, y)
          ctx.quadraticCurveTo(work * 0.45, y - work * 0.035, work - 10, y + work * 0.015)
          ctx.stroke()
        }

        ctx.restore()
        raf = requestAnimationFrame(frame)
      }

      raf = requestAnimationFrame(frame)
    }

    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    image.onload = () => {
      if (prefersReduced) {
        const cssSize = canvas.clientWidth || 112
        const dpr = Math.min(window.devicePixelRatio || 1, 2)
        canvas.width = Math.round(cssSize * dpr)
        canvas.height = Math.round(cssSize * dpr)
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
        ctx.drawImage(image, 0, 0, cssSize, cssSize)
        return
      }
      draw()
    }

    return () => {
      cancelled = true
      cancelAnimationFrame(raf)
    }
  }, [])

  return (
    <div
      role="status"
      aria-label={label}
      className={cn(wrapperClasses, className)}
      {...props}
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className={cn("block shrink-0", sizeClasses[size])}
      />
    </div>
  )
}
