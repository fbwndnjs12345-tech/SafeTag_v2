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
  sm: "h-9 w-9",
  md: "h-32 w-32",
  lg: "h-44 w-44",
}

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
    <div role="status" aria-label={label} className={cn(wrapperClasses, "text-primary", className)} {...props}>
      <div className={cn("relative shrink-0", sizeClasses[size])}>
        <svg viewBox="0 0 180 180" className="h-full w-full overflow-visible" fill="none" aria-hidden="true">
          <circle cx="90" cy="90" r="68" stroke="currentColor" strokeWidth="2" opacity=".07" className="st-orbit" />
          <circle cx="90" cy="90" r="55" stroke="currentColor" strokeWidth="1.5" strokeDasharray="2 8" opacity=".12" className="st-orbit-reverse" />

          <g className="st-tag">
            <rect x="50" y="50" width="80" height="80" rx="20" fill="hsl(var(--background))" stroke="currentColor" strokeWidth="3.5" />
            <rect x="63" y="63" width="54" height="54" rx="10" stroke="currentColor" strokeWidth="2" opacity=".13" />
            <g className="st-qr">
              <path d="M68 68h15v15H68zM97 68h15v15H97zM68 97h15v15H68z" fill="currentColor" />
              <path d="M99 98h5v5h-5zM107 98h5v5h-5zM98 107h6v5h-6zM108 107h4v5h-4z" fill="currentColor" />
            </g>
          </g>

          <g className="st-frame">
            <path d="M43 69V55a12 12 0 0 1 12-12h14M137 69V55a12 12 0 0 0-12-12h-14M43 111v14a12 12 0 0 0 12 12h14M137 111v14a12 12 0 0 1-12 12h-14" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" opacity=".72" />
          </g>

          <path d="M58 90h64" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" opacity=".15" className="st-scan-base" />
          <path d="M61 90h58" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="st-scan-line" />

          <circle cx="90" cy="90" r="43" stroke="currentColor" strokeWidth="3" strokeDasharray="9 72" strokeLinecap="round" className="st-pulse" />

          <g className="st-success">
            <circle cx="125" cy="125" r="16" fill="hsl(var(--background))" stroke="currentColor" strokeWidth="3" />
            <path d="M118 125l5 5 10-11" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        </svg>
      </div>

      <style>{`
        .st-tag { transform-origin:90px 90px; animation:stTag 3.6s cubic-bezier(.22,1,.36,1) infinite; }
        .st-qr { transform-origin:90px 90px; animation:stQr 3.6s ease-in-out infinite; }
        .st-frame { transform-origin:90px 90px; animation:stFrame 3.6s ease-in-out infinite; }
        .st-scan-line { animation:stScan 1.7s ease-in-out infinite; }
        .st-pulse { transform-origin:90px 90px; animation:stPulse 3.6s ease-out infinite; }
        .st-success { transform-origin:125px 125px; animation:stSuccess 3.6s cubic-bezier(.22,1,.36,1) infinite; }
        .st-orbit { transform-origin:90px 90px; animation:stOrbit 9s linear infinite; }
        .st-orbit-reverse { transform-origin:90px 90px; animation:stOrbitReverse 12s linear infinite; }

        @keyframes stTag {
          0%,8% { transform:scale(.88); opacity:.55; }
          20%,70% { transform:scale(1); opacity:1; }
          84%,100% { transform:scale(.95); opacity:.72; }
        }
        @keyframes stQr {
          0%,16% { transform:scale(.7) rotate(-8deg); opacity:.25; }
          30%,72% { transform:scale(1) rotate(0); opacity:1; }
          86%,100% { transform:scale(.92); opacity:.45; }
        }
        @keyframes stFrame {
          0%,18% { transform:scale(.8); opacity:0; }
          34%,62% { transform:scale(1); opacity:1; }
          78%,100% { transform:scale(1.12); opacity:0; }
        }
        @keyframes stScan {
          0%,18% { transform:translateY(-27px); opacity:0; }
          30% { opacity:.25; }
          50% { transform:translateY(27px); opacity:1; }
          70%,100% { transform:translateY(-27px); opacity:0; }
        }
        @keyframes stPulse {
          0%,34% { transform:scale(.72); opacity:0; }
          48% { transform:scale(.92); opacity:.42; }
          66%,100% { transform:scale(1.28); opacity:0; }
        }
        @keyframes stSuccess {
          0%,62% { transform:scale(.15); opacity:0; }
          70% { transform:scale(1.15); opacity:1; }
          78%,88% { transform:scale(1); opacity:1; }
          100% { transform:scale(.94); opacity:.55; }
        }
        @keyframes stOrbit { to { transform:rotate(360deg); } }
        @keyframes stOrbitReverse { to { transform:rotate(-360deg); } }

        @media (prefers-reduced-motion:reduce) {
          .st-tag,.st-qr,.st-frame,.st-scan-line,.st-pulse,.st-orbit,.st-orbit-reverse { animation:none; }
          .st-success { animation:none; opacity:1; }
        }
      `}</style>
    </div>
  )
}
