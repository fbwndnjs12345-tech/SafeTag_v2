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
  sm: "h-8 w-8",
  md: "h-28 w-28",
  lg: "h-40 w-40",
}

const sceneStyle = (delay: string): React.CSSProperties & { "--safetag-delay": string } => ({
  animationDelay: delay,
  "--safetag-delay": delay,
})

export function SafeTagLoadingAnimation({
  size = "md",
  variant = "inline",
  label = "SafeTag를 준비하는 중",
  className,
  ...props
}: SafeTagLoadingAnimationProps) {
  const wrapperClasses = {
    inline: "inline-flex",
    page: "flex min-h-[220px] w-full items-center justify-center",
    overlay: "flex min-h-screen w-full items-center justify-center bg-background/95 backdrop-blur-[2px]",
  }[variant]

  return (
    <div
      role="status"
      aria-label={label}
      className={cn(wrapperClasses, "text-primary", className)}
      {...props}
    >
      <div className={cn("relative shrink-0", sizeClasses[size])}>
        <svg
          viewBox="0 0 160 160"
          className="h-full w-full overflow-visible"
          fill="none"
          aria-hidden="true"
        >
          <g className="safetag-scene safetag-scene-1" style={sceneStyle("0ms")}>
            <rect x="40" y="48" width="62" height="54" rx="12" stroke="currentColor" strokeWidth="4" />
            <path d="M51 48v-8h40v8" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
            <path d="M50 76h42" stroke="currentColor" strokeWidth="3" strokeLinecap="round" opacity=".22" />
            <path d="M55 86h18" stroke="currentColor" strokeWidth="3" strokeLinecap="round" opacity=".22" />
            <rect x="91" y="65" width="30" height="30" rx="5" fill="hsl(var(--background))" stroke="currentColor" strokeWidth="3" />
            <path d="M97 71h6v6h-6zM109 71h6v6h-6zM97 83h6v6h-6zM109 83h6v6h-6z" fill="currentColor" />
            <path d="M99 103l5 5 10-11" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
          </g>

          <g className="safetag-scene safetag-scene-2" style={sceneStyle("900ms")}>
            <path d="M48 51h57v53H48z" stroke="currentColor" strokeWidth="4" rx="10" />
            <path d="M58 51v-7h37v7" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
            <rect x="82" y="67" width="38" height="38" rx="7" fill="hsl(var(--background))" stroke="currentColor" strokeWidth="3" />
            <path d="M89 74h7v7h-7zM106 74h7v7h-7zM89 91h7v7h-7zM106 91h7v7h-7z" fill="currentColor" />
            <path d="M99 59v-10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeDasharray="3 5" opacity=".55" />
          </g>

          <g className="safetag-scene safetag-scene-3" style={sceneStyle("1800ms")}>
            <rect x="42" y="58" width="56" height="48" rx="11" stroke="currentColor" strokeWidth="4" opacity=".28" />
            <rect x="87" y="66" width="30" height="30" rx="5" fill="hsl(var(--background))" stroke="currentColor" strokeWidth="3" />
            <path d="M93 72h6v6h-6zM105 72h6v6h-6zM93 84h6v6h-6zM105 84h6v6h-6z" fill="currentColor" />
            <path d="M44 112c20 0 28-12 43-12 13 0 18 9 31 9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeDasharray="5 7" opacity=".7" />
            <path d="M111 104l8 5-8 5" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          </g>

          <g className="safetag-scene safetag-scene-4" style={sceneStyle("2700ms")}>
            <rect x="55" y="32" width="50" height="96" rx="12" stroke="currentColor" strokeWidth="4" />
            <path d="M73 41h14" stroke="currentColor" strokeWidth="3" strokeLinecap="round" opacity=".35" />
            <rect x="65" y="57" width="30" height="30" rx="5" fill="hsl(var(--background))" stroke="currentColor" strokeWidth="3" />
            <path d="M71 63h6v6h-6zM83 63h6v6h-6zM71 75h6v6h-6zM83 75h6v6h-6z" fill="currentColor" />
            <path d="M61 52h38" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeDasharray="8 6" className="safetag-scan-line" />
            <path d="M113 72c9 5 9 16 0 21" stroke="currentColor" strokeWidth="3" strokeLinecap="round" opacity=".65" />
            <path d="M119 66c14 8 14 26 0 34" stroke="currentColor" strokeWidth="3" strokeLinecap="round" opacity=".28" />
          </g>

          <g className="safetag-scene safetag-scene-5" style={sceneStyle("3600ms")}>
            <circle cx="80" cy="80" r="39" stroke="currentColor" strokeWidth="4" opacity=".14" />
            <circle cx="80" cy="80" r="29" stroke="currentColor" strokeWidth="4" opacity=".3" />
            <path d="M62 81l11 11 26-29" stroke="currentColor" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" className="safetag-check-line" />
            <path d="M48 119h64" stroke="currentColor" strokeWidth="3" strokeLinecap="round" opacity=".18" />
          </g>
        </svg>
      </div>
      <style>{`
        .safetag-scene {
          transform-origin: 80px 80px;
          opacity: 0;
          animation: safetagScene 5s ease-in-out infinite;
          animation-delay: var(--safetag-delay);
        }
        .safetag-scan-line {
          animation: safetagScan 1.25s ease-in-out infinite;
        }
        .safetag-check-line {
          stroke-dasharray: 52;
          stroke-dashoffset: 52;
          animation: safetagCheck 5s ease-in-out infinite;
        }
        @keyframes safetagScene {
          0%, 4% { opacity: 0; transform: translateY(4px) scale(.96); }
          8%, 22% { opacity: 1; transform: translateY(0) scale(1); }
          26%, 100% { opacity: 0; transform: translateY(-3px) scale(1.02); }
        }
        @keyframes safetagScan {
          0%, 100% { transform: translateY(-5px); opacity: .35; }
          50% { transform: translateY(17px); opacity: 1; }
        }
        @keyframes safetagCheck {
          0%, 62% { stroke-dashoffset: 52; opacity: .2; }
          70%, 88% { stroke-dashoffset: 0; opacity: 1; }
          100% { stroke-dashoffset: 0; opacity: .25; }
        }
        @media (prefers-reduced-motion: reduce) {
          .safetag-scene { animation: none; opacity: 1; transform: none; }
          .safetag-scene:not(.safetag-scene-5) { display: none; }
          .safetag-check-line { animation: none; stroke-dashoffset: 0; }
          .safetag-scan-line { animation: none; }
        }
      `}</style>
    </div>
  )
}
