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
 * Premium hand-drawn loader.
 *
 * The canonical SafeTag PNG is always the final source of truth. The animation
 * builds an organic pencil under-sketch first, then paints that exact artwork
 * in with short, pressure-like brush strokes. It deliberately avoids circular
 * reveals, scan-lines, clockwise sweeps, and random disconnected scribbles.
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

    const start = () => {
      const sizePx = canvas.clientWidth || 112
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const work = Math.max(240, Math.min(420, Math.round(sizePx * 3)))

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
          const a = pixels[i + 3]
          const r = pixels[i]
          const g = pixels[i + 1]
          const b = pixels[i + 2]
          solid[y * work + x] =
            a > 20 && !(r > 247 && g > 247 && b > 247) ? 1 : 0
        }
      }

      let seed = 24191
      const random = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0
        return seed / 4294967296
      }

      const isSolid = (x: number, y: number) =>
        x >= 1 &&
        y >= 1 &&
        x < work - 1 &&
        y < work - 1 &&
        solid[y * work + x] === 1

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

      // Build intentional contour fragments. Each fragment follows nearby
      // edge pixels, so the hand appears to discover the actual logo shape
      // instead of throwing unrelated lines onto the screen.
      const contourFragments: Array<Array<[number, number]>> = []
      const edgeUsed = new Uint8Array(edge.length)
      const nearestEdge = (x: number, y: number, radius: number) => {
        let best = -1
        let bestD = radius * radius + 1
        for (let i = 0; i < edge.length; i += 3) {
          if (edgeUsed[i]) continue
          const dx = edge[i][0] - x
          const dy = edge[i][1] - y
          const d = dx * dx + dy * dy
          if (d < bestD) {
            best = i
            bestD = d
          }
        }
        return best
      }

      for (let s = 0; s < 18; s += 1) {
        const startIndex = nearestEdge(
          Math.floor(random() * work),
          Math.floor(random() * work),
          work * 0.45
        )
        if (startIndex < 0) continue

        const fragment: Array<[number, number]> = []
        let current = startIndex
        let lastX = edge[current][0]
        let lastY = edge[current][1]

        for (let k = 0; k < 28; k += 1) {
          if (current < 0 || edgeUsed[current]) break
          const [x, y] = edge[current]
          edgeUsed[current] = 1
          fragment.push([x, y])

          const nx = x + (x - lastX) * 0.8
          const ny = y + (y - lastY) * 0.8
          let best = -1
          let bestScore = Infinity

          for (let j = 0; j < edge.length; j += 3) {
            if (edgeUsed[j]) continue
            const dx = edge[j][0] - nx
            const dy = edge[j][1] - ny
            const distance = dx * dx + dy * dy
            if (distance < bestScore && distance < 34 * 34) {
              best = j
              bestScore = distance
            }
          }

          lastX = x
          lastY = y
          current = best
        }

        if (fragment.length > 3) contourFragments.push(fragment)
      }

      // Paint strokes are coherent short paths generated inside the real
      // silhouette. They overlap like a marker/brush rather than appearing
      // as isolated random scratches.
      type Stroke = { points: Array<[number, number]>; width: number }
      const paintStrokes: Stroke[] = []

      for (let s = 0; s < 34; s += 1) {
        let x = 0
        let y = 0
        let found = false

        for (let attempt = 0; attempt < 80; attempt += 1) {
          const tx = Math.floor(work * (0.12 + random() * 0.76))
          const ty = Math.floor(work * (0.12 + random() * 0.76))
          if (isSolid(tx, ty)) {
            x = tx
            y = ty
            found = true
            break
          }
        }
        if (!found) continue

        const points: Array<[number, number]> = [[x, y]]
        let angle = random() * Math.PI * 2
        const steps = 16 + Math.floor(random() * 20)

        for (let p = 1; p < steps; p += 1) {
          angle += (random() - 0.5) * 0.5
          const nx = Math.round(x + Math.cos(angle) * (work * 0.018))
          const ny = Math.round(y + Math.sin(angle) * (work * 0.018))

          if (!isSolid(nx, ny)) {
            angle += Math.PI * (0.45 + random() * 0.25)
            continue
          }

          x = nx
          y = ny
          points.push([x, y])
        }

        if (points.length > 5) {
          paintStrokes.push({
            points,
            width: work * (0.028 + random() * 0.022),
          })
        }
      }

      // One reusable mask canvas: never allocate a new canvas per frame.
      const maskCanvas = document.createElement("canvas")
      maskCanvas.width = work
      maskCanvas.height = work
      const mask = maskCanvas.getContext("2d")
      if (!mask) return

      const drawPath = (
        target: CanvasRenderingContext2D,
        points: Array<[number, number]>,
        width: number,
        alpha = 1
      ) => {
        if (points.length < 2) return
        target.save()
        target.strokeStyle = "#fff"
        target.globalAlpha = alpha
        target.lineWidth = width
        target.lineCap = "round"
        target.lineJoin = "round"
        target.beginPath()
        target.moveTo(points[0][0], points[0][1])

        for (let i = 1; i < points.length - 1; i += 1) {
          const [x, y] = points[i]
          const [nx, ny] = points[i + 1]
          target.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2)
        }

        const last = points[points.length - 1]
        target.lineTo(last[0], last[1])
        target.stroke()
        target.restore()
      }

      const drawLogoWithMask = () => {
        ctx.save()
        ctx.globalCompositeOperation = "source-over"
        ctx.drawImage(image, 0, 0, work, work)
        ctx.globalCompositeOperation = "destination-in"
        ctx.drawImage(maskCanvas, 0, 0)
        ctx.restore()
      }

      const animationMs = 4300
      const began = performance.now()
      const minimumVisibleMs = 900

      const frame = (now: number) => {
        if (stopped) return

        const elapsed = Math.max(0, now - began)
        const cycleElapsed = elapsed % animationMs
        const t = cycleElapsed / animationMs

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
        ctx.clearRect(0, 0, sizePx, sizePx)
        ctx.save()
        ctx.scale(sizePx / work, sizePx / work)

        // 0.00–0.30: a light construction sketch, with deliberate pauses.
        if (t < 0.34) {
          const progress = Math.min(1, t / 0.30)
          const visible = Math.floor(contourFragments.length * progress)

          ctx.strokeStyle = "#14233f"
          ctx.lineWidth = Math.max(1.1, work / 185)
          ctx.lineCap = "round"
          ctx.lineJoin = "round"

          for (let i = 0; i < visible; i += 1) {
            const fragment = contourFragments[i]
            const local =
              i === visible - 1
                ? Math.min(
                    fragment.length,
                    Math.max(2, Math.floor(fragment.length * ((t * 11) % 1)))
                  )
                : fragment.length

            drawPath(ctx, fragment.slice(0, local), work / 190, 0.42)
            if (local > 6) {
              drawPath(
                ctx,
                fragment.slice(1, Math.max(2, local - 2)),
                work / 270,
                0.22
              )
            }
          }
        }

        // 0.26–0.86: the actual logo is painted in using connected strokes.
        if (t >= 0.26) {
          const paintProgress = Math.min(1, (t - 0.26) / 0.60)
          const active = Math.floor(paintStrokes.length * paintProgress)

          mask.clearRect(0, 0, work, work)

          for (let i = 0; i < active; i += 1) {
            const stroke = paintStrokes[i]
            const partial =
              i === active - 1
                ? Math.max(
                    2,
                    Math.floor(
                      stroke.points.length *
                        Math.min(1, ((t - 0.26) / 0.60) * 1.7 - i * 0.015)
                    )
                  )
                : stroke.points.length

            drawPath(
              mask,
              stroke.points.slice(0, partial),
              stroke.width,
              0.9
            )
          }

          // A second, finer pass makes the paint feel layered rather than
          // looking like a single thick reveal.
          const fineCount = Math.floor(active * 0.7)
          for (let i = 0; i < fineCount; i += 1) {
            const stroke = paintStrokes[i]
            drawPath(
              mask,
              stroke.points,
              Math.max(work / 115, stroke.width * 0.34),
              0.55
            )
          }

          drawLogoWithMask()

          // Keep the pencil construction subtly visible around the leading
          // edge until the paint catches up.
          if (paintProgress < 0.9) {
            ctx.globalAlpha = 0.22 * (1 - paintProgress)
            ctx.strokeStyle = "#14233f"
            ctx.lineWidth = Math.max(1, work / 210)
            for (let i = 0; i < Math.min(visibleSketchCount(t), contourFragments.length); i += 1) {
              drawPath(ctx, contourFragments[i], work / 210, 0.35)
            }
            ctx.globalAlpha = 1
          }
        }

        // 0.84–1.00: clean hand-off to the exact canonical PNG.
        if (t >= 0.84) {
          const settle = Math.min(1, (t - 0.84) / 0.14)
          ctx.globalAlpha = settle
          ctx.drawImage(image, 0, 0, work, work)
          ctx.globalAlpha = 1
        }

        ctx.restore()
        raf = requestAnimationFrame(frame)
      }

      const visibleSketchCount = (time: number) =>
        Math.floor(
          contourFragments.length * Math.min(1, Math.max(0, time / 0.30))
        )

      raf = requestAnimationFrame(frame)
    }

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      image.onload = () => {
        const sizePx = canvas.clientWidth || 112
        const dpr = Math.min(window.devicePixelRatio || 1, 2)
        canvas.width = Math.round(sizePx * dpr)
        canvas.height = Math.round(sizePx * dpr)
        const reduced = canvas.getContext("2d")
        reduced?.drawImage(image, 0, 0, sizePx, sizePx)
      }
    } else {
      image.onload = start
      image.onerror = () => {
        // If the canonical asset cannot load, show a readable fallback rather than a blank canvas.
        const sizePx = canvas.clientWidth || 112
        const dpr = Math.min(window.devicePixelRatio || 1, 2)
        canvas.width = Math.round(sizePx * dpr)
        canvas.height = Math.round(sizePx * dpr)
        const fallback = canvas.getContext("2d")
        if (fallback) {
          fallback.setTransform(dpr, 0, 0, dpr, 0, 0)
          fallback.clearRect(0, 0, sizePx, sizePx)
          fallback.fillStyle = "#0b5bd3"
          fallback.font = `800 ${Math.max(12, sizePx * 0.18)}px system-ui, sans-serif`
          fallback.textAlign = "center"
          fallback.textBaseline = "middle"
          fallback.fillText("SafeTag", sizePx / 2, sizePx / 2)
        }
      }
    }
    image.src = "/safetag-logo.png"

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
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className={cn("block shrink-0", sizeClasses[size])}
      />
    </div>
  )
}
