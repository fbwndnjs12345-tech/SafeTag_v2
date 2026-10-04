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
 * Hand-drawn SafeTag loader.
 *
 * The animation never invents a replacement logo. It samples the actual
 * SafeTag asset and uses that real silhouette for both the sketch and paint.
 */
export function SafeTagLoadingAnimation({
  size = "md",
  variant = "inline",
  label = "SafeTag를 준비하는 중",
  className,
  ...props
}: SafeTagLoadingAnimationProps) {
  const canvasRef = React.useRef<HTMLCanvasElement>(null)

  React.useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return

    let raf = 0
    let stopped = false
    const image = new Image()
    image.src = "/safetag-logo.png"

    const start = () => {
      const sizePx = canvas.clientWidth || 112
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const work = Math.max(220, Math.min(360, Math.round(sizePx * 2.6)))
      canvas.width = Math.round(sizePx * dpr)
      canvas.height = Math.round(sizePx * dpr)

      const sourceCanvas = document.createElement("canvas")
      sourceCanvas.width = work
      sourceCanvas.height = work
      const source = sourceCanvas.getContext("2d", { willReadFrequently: true })
      if (!source) return

      source.drawImage(image, 0, 0, work, work)
      const pixels = source.getImageData(0, 0, work, work).data
      const solid = new Uint8Array(work * work)

      for (let y = 0; y < work; y += 1) {
        for (let x = 0; x < work; x += 1) {
          const i = (y * work + x) * 4
          const alpha = pixels[i + 3]
          const r = pixels[i]
          const g = pixels[i + 1]
          const b = pixels[i + 2]
          solid[y * work + x] =
            alpha > 20 && !(r > 247 && g > 247 && b > 247) ? 1 : 0
        }
      }

      // Collect the real logo edge. We intentionally do NOT sort this around
      // the centre: a hand drawing should have separate strokes and pauses.
      const edge: Array<[number, number]> = []
      for (let y = 1; y < work - 1; y += 1) {
        for (let x = 1; x < work - 1; x += 1) {
          const p = y * work + x
          if (
            solid[p] &&
            (!solid[p - 1] ||
              !solid[p + 1] ||
              !solid[p - work] ||
              !solid[p + work])
          ) {
            edge.push([x, y])
          }
        }
      }

      // Deterministic shuffle = loose pencil strokes, not a clockwise sweep.
      let seed = 9137
      const random = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0
        return seed / 4294967296
      }
      for (let i = edge.length - 1; i > 0; i -= 1) {
        const j = Math.floor(random() * (i + 1))
        ;[edge[i], edge[j]] = [edge[j], edge[i]]
      }

      const brushStrokes: Array<{ x: number; y: number; len: number; angle: number }> = []
      for (let i = 0; i < 90; i += 1) {
        let x = Math.floor(random() * work)
        let y = Math.floor(random() * work)
        let tries = 0
        while (!solid[y * work + x] && tries < 30) {
          x = Math.floor(random() * work)
          y = Math.floor(random() * work)
          tries += 1
        }
        if (solid[y * work + x]) {
          brushStrokes.push({
            x,
            y,
            len: work * (0.08 + random() * 0.18),
            angle: (random() - 0.5) * 0.9,
          })
        }
      }

      const loopMs = 4200
      const began = performance.now()

      const frame = (now: number) => {
        if (stopped) return
        const t = ((now - began) % loopMs) / loopMs

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
        ctx.clearRect(0, 0, sizePx, sizePx)

        ctx.save()
        ctx.scale(sizePx / work, sizePx / work)

        // 0–42%: individual pencil strokes. Each stroke appears separately,
        // with tiny imperfections, instead of one artificial circular reveal.
        if (t < 0.48) {
          const progress = Math.min(1, t / 0.42)
          const count = Math.floor(edge.length * progress)

          ctx.strokeStyle = "#0b1b3a"
          ctx.lineWidth = Math.max(1.3, work / 145)
          ctx.lineCap = "round"
          ctx.globalAlpha = 0.9

          for (let i = 0; i < count; i += 3) {
            const [x, y] = edge[i]
            const n = edge[Math.min(i + 3, edge.length - 1)]
            const jitter = ((i % 7) - 3) * 0.08
            ctx.beginPath()
            ctx.moveTo(x - jitter, y + jitter)
            ctx.quadraticCurveTo(
              (x + n[0]) / 2 + Math.sin(i) * 0.45,
              (y + n[1]) / 2 + Math.cos(i) * 0.45,
              n[0] + jitter,
              n[1] - jitter
            )
            ctx.stroke()
          }
        }

        // 38–86%: real logo paint appears through overlapping hand-sized
        // brush patches. No left-to-right scan and no clockwise sweep.
        if (t >= 0.38) {
          const paint = Math.min(1, Math.max(0, (t - 0.38) / 0.48))
          ctx.save()
          ctx.beginPath()

          const active = Math.floor(brushStrokes.length * paint)
          for (let i = 0; i < active; i += 1) {
            const s = brushStrokes[i]
            const x2 = s.x + Math.cos(s.angle) * s.len
            const y2 = s.y + Math.sin(s.angle) * s.len
            ctx.moveTo(s.x, s.y)
            ctx.lineTo(x2, y2)
            ctx.lineWidth = work * (0.035 + (i % 4) * 0.008)
            ctx.lineCap = "round"
          }
          ctx.strokeStyle = "#000"
          ctx.globalAlpha = 1
          ctx.globalCompositeOperation = "destination-in"
          ctx.stroke()
          ctx.restore()

          // Rebuild the actual logo underneath the organic brush mask.
          ctx.save()
          ctx.globalCompositeOperation = "source-over"
          const maskCanvas = document.createElement("canvas")
          maskCanvas.width = work
          maskCanvas.height = work
          const mask = maskCanvas.getContext("2d")
          if (mask) {
            mask.clearRect(0, 0, work, work)
            const active = Math.floor(brushStrokes.length * paint)
            mask.strokeStyle = "#fff"
            mask.lineCap = "round"
            for (let i = 0; i < active; i += 1) {
              const s = brushStrokes[i]
              mask.lineWidth = work * (0.055 + (i % 5) * 0.008)
              mask.beginPath()
              mask.moveTo(s.x, s.y)
              mask.lineTo(
                s.x + Math.cos(s.angle) * s.len,
                s.y + Math.sin(s.angle) * s.len
              )
              mask.stroke()
            }
            ctx.globalCompositeOperation = "destination-in"
            ctx.drawImage(maskCanvas, 0, 0)
            ctx.globalCompositeOperation = "source-over"
            ctx.drawImage(image, 0, 0, work, work)
          }
          ctx.restore()
        }

        // 80–100%: settle into the exact original logo.
        if (t >= 0.8) {
          const settle = Math.min(1, (t - 0.8) / 0.12)
          ctx.globalAlpha = settle
          ctx.drawImage(image, 0, 0, work, work)
          ctx.globalAlpha = 1
        }

        ctx.restore()
        raf = requestAnimationFrame(frame)
      }

      raf = requestAnimationFrame(frame)
    }

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      image.onload = () => {
        const sizePx = canvas.clientWidth || 112
        const dpr = Math.min(window.devicePixelRatio || 1, 2)
        canvas.width = Math.round(sizePx * dpr)
        canvas.height = Math.round(sizePx * dpr)
        const c = canvas.getContext("2d")
        c?.drawImage(image, 0, 0, sizePx, sizePx)
      }
    } else {
      image.onload = start
    }

    return () => {
      stopped = true
      cancelAnimationFrame(raf)
    }
  }, [])

  const wrapperClasses = {
    inline: "inline-flex",
    page: "flex min-h-[180px] w-full items-center justify-center",
    overlay: "flex min-h-screen w-full items-center justify-center bg-background/95",
  }[variant]

  return (
    <div
      role="status"
      aria-label={label}
      className={cn(wrapperClasses, className)}
      {...props}
    >
      <canvas ref={canvasRef} aria-hidden="true" className={cn("block shrink-0", sizeClasses[size])} />
    </div>
  )
}
