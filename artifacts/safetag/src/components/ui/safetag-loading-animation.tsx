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
 * Loading animation for SafeTag.
 *
 * The canonical logo image is used as the exact visual source and is revealed
 * through an SVG mask. The animation itself behaves like a hand drawing and
 * then filling the real mark with color; it never invents a second logo shape.
 */
export function SafeTagLoadingAnimation({
  size = "md",
  variant = "inline",
  label = "SafeTag를 준비하는 중",
  className,
  ...props
}: SafeTagLoadingAnimationProps) {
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
      <div className={cn("st-hand-draw relative shrink-0", sizeClasses[size])}>
        <svg
          className="st-draw-stage"
          viewBox="0 0 100 100"
          aria-hidden="true"
          focusable="false"
        >
          <defs>
            <mask id="st-logo-draw-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">
              <rect width="100" height="100" fill="black" />
              <path
                className="st-draw-stroke st-draw-outline"
                d="M18 63 C15 60 15 55 18 51 L38 25 C40 22 43 21 47 21 H59 C62 21 64 22 66 24 L75 33 C77 35 78 38 78 41 V56 C78 59 77 61 75 63 L46 92 C43 95 39 95 36 92 Z"
              />
              <circle
                className="st-draw-stroke st-draw-hole"
                cx="47"
                cy="38"
                r="7"
              />
              <path
                className="st-draw-stroke st-draw-loop"
                d="M47 38 C43 34 42 30 43 26 C45 20 50 16 56 14 C63 12 70 14 75 18 C81 23 83 30 81 37 C80 43 75 48 70 51 C68 52 66 54 64 56"
              />
            </mask>

            <clipPath id="st-logo-color-clip">
              <rect className="st-color-fill" x="0" y="0" width="100" height="100" />
            </clipPath>

            <linearGradient id="st-brand-blue" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#1680ff" />
              <stop offset="100%" stopColor="#0757ef" />
            </linearGradient>
            <linearGradient id="st-brand-dark" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#081936" />
              <stop offset="100%" stopColor="#12254a" />
            </linearGradient>
          </defs>

          {/* The pen follows the exact logo silhouette first. */}
          <g className="st-pen-layer">
            <path
              className="st-visible-pen st-outline-pen"
              d="M18 63 C15 60 15 55 18 51 L38 25 C40 22 43 21 47 21 H59 C62 21 64 22 66 24 L75 33 C77 35 78 38 78 41 V56 C78 59 77 61 75 63 L46 92 C43 95 39 95 36 92 Z"
            />
            <circle className="st-visible-pen st-hole-pen" cx="47" cy="38" r="7" />
            <path
              className="st-visible-pen st-loop-pen"
              d="M47 38 C43 34 42 30 43 26 C45 20 50 16 56 14 C63 12 70 14 75 18 C81 23 83 30 81 37 C80 43 75 48 70 51 C68 52 66 54 64 56"
            />
          </g>

          {/* The real logo is revealed through the hand-drawn mask. */}
          <g className="st-real-logo">
            <image
              href="/safetag-logo.png"
              x="4"
              y="4"
              width="92"
              height="92"
              preserveAspectRatio="xMidYMid meet"
              mask="url(#st-logo-draw-mask)"
            />
          </g>

          {/* A paint-like pass follows the same reveal direction. */}
          <path
            className="st-paint-stroke"
            d="M19 64 C25 58 29 52 34 46 C39 40 42 35 47 30 C52 25 57 21 63 20 C69 19 75 22 79 27"
          />
        </svg>
      </div>

      <style>{`
        .st-hand-draw {
          display: grid;
          place-items: center;
        }

        .st-draw-stage {
          width: 100%;
          height: 100%;
          overflow: visible;
        }

        .st-visible-pen {
          fill: none;
          stroke: #0b1b3a;
          stroke-width: 1.55;
          stroke-linecap: round;
          stroke-linejoin: round;
          stroke-dasharray: 1;
          stroke-dashoffset: 1;
          pathLength: 1;
        }

        .st-outline-pen {
          animation: stDrawOutline 3.9s cubic-bezier(.32,0,.18,1) infinite;
        }

        .st-hole-pen {
          animation: stDrawHole 3.9s cubic-bezier(.32,0,.18,1) infinite;
        }

        .st-loop-pen {
          stroke-width: 1.7;
          animation: stDrawLoop 3.9s cubic-bezier(.32,0,.18,1) infinite;
        }

        .st-draw-stroke {
          fill: white;
          stroke: white;
          stroke-width: 3;
          stroke-linecap: round;
          stroke-linejoin: round;
          pathLength: 1;
          stroke-dasharray: 1;
          stroke-dashoffset: 1;
        }

        .st-draw-outline {
          animation: stMaskOutline 3.9s cubic-bezier(.32,0,.18,1) infinite;
        }

        .st-draw-hole {
          animation: stMaskHole 3.9s cubic-bezier(.32,0,.18,1) infinite;
        }

        .st-draw-loop {
          animation: stMaskLoop 3.9s cubic-bezier(.32,0,.18,1) infinite;
        }

        .st-real-logo {
          opacity: 0;
          animation: stPaintLogo 3.9s cubic-bezier(.22,1,.36,1) infinite;
        }

        .st-paint-stroke {
          fill: none;
          stroke: rgba(255,255,255,.9);
          stroke-width: 2.4;
          stroke-linecap: round;
          stroke-dasharray: .08 .92;
          stroke-dashoffset: 1;
          pathLength: 1;
          opacity: 0;
          animation: stPaintStroke 3.9s ease-in-out infinite;
        }

        @keyframes stDrawOutline {
          0%, 5% { stroke-dashoffset: 1; opacity: 0; }
          8% { opacity: 1; }
          34% { stroke-dashoffset: 0; opacity: 1; }
          46%,100% { stroke-dashoffset: 0; opacity: 0; }
        }

        @keyframes stDrawHole {
          0%, 31% { stroke-dashoffset: 1; opacity: 0; }
          34% { opacity: 1; }
          42% { stroke-dashoffset: 0; opacity: 1; }
          49%,100% { stroke-dashoffset: 0; opacity: 0; }
        }

        @keyframes stDrawLoop {
          0%, 40% { stroke-dashoffset: 1; opacity: 0; }
          43% { opacity: 1; }
          62% { stroke-dashoffset: 0; opacity: 1; }
          70%,100% { stroke-dashoffset: 0; opacity: 0; }
        }

        @keyframes stMaskOutline {
          0%, 5% { stroke-dashoffset: 1; opacity: 0; }
          8% { opacity: 1; }
          34% { stroke-dashoffset: 0; opacity: 1; }
          46%,100% { stroke-dashoffset: 0; opacity: 0; }
        }

        @keyframes stMaskHole {
          0%, 31% { stroke-dashoffset: 1; opacity: 0; }
          34% { opacity: 1; }
          42% { stroke-dashoffset: 0; opacity: 1; }
          49%,100% { stroke-dashoffset: 0; opacity: 0; }
        }

        @keyframes stMaskLoop {
          0%, 40% { stroke-dashoffset: 1; opacity: 0; }
          43% { opacity: 1; }
          62% { stroke-dashoffset: 0; opacity: 1; }
          70%,100% { stroke-dashoffset: 0; opacity: 0; }
        }

        @keyframes stPaintLogo {
          0%, 59% {
            opacity: 0;
            transform: scale(.985);
          }
          64% {
            opacity: .12;
          }
          72% {
            opacity: .58;
            transform: scale(1.008);
          }
          82% {
            opacity: 1;
            transform: scale(1);
          }
          93%,100% {
            opacity: 1;
            transform: scale(1);
          }
        }

        @keyframes stPaintStroke {
          0%, 58% {
            opacity: 0;
            stroke-dashoffset: 1;
          }
          63% {
            opacity: .75;
          }
          78% {
            opacity: .55;
            stroke-dashoffset: 0;
          }
          84%,100% {
            opacity: 0;
            stroke-dashoffset: 0;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .st-visible-pen,
          .st-draw-stroke,
          .st-paint-stroke {
            animation: none;
          }

          .st-visible-pen {
            opacity: 0;
          }

          .st-draw-stroke {
            stroke-dashoffset: 0;
          }

          .st-real-logo {
            opacity: 1;
            animation: none;
          }

          .st-paint-stroke {
            opacity: 0;
          }
        }
      `}</style>
    </div>
  )
}
