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
  md: "h-24 w-24",
  lg: "h-32 w-32",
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
    page: "flex min-h-[160px] w-full items-center justify-center",
    overlay: "flex min-h-screen w-full items-center justify-center bg-background/95",
  }[variant]

  return (
    <div
      role="status"
      aria-label={label}
      className={cn(wrapperClasses, "text-primary", className)}
      {...props}
    >
      <div className={cn("relative shrink-0", sizeClasses[size])}>
        <svg viewBox="0 0 100 100" className="h-full w-full" fill="none" aria-hidden="true">
          <g className="st-mark">
            <rect
              x="23"
              y="23"
              width="54"
              height="54"
              rx="16"
              fill="hsl(var(--background))"
              stroke="currentColor"
              strokeWidth="2.2"
            />
            <g className="st-qr">
              <rect x="32" y="32" width="13" height="13" rx="2.5" fill="currentColor" />
              <rect x="55" y="32" width="13" height="13" rx="2.5" fill="currentColor" />
              <rect x="32" y="55" width="13" height="13" rx="2.5" fill="currentColor" />
              <path d="M51 55h7v7h-7zM62 55h6v4h-6zM51 65h4v3h-4zM58 64h10v4H58z" fill="currentColor" />
              <path d="M36 36h5v5h-5zM59 36h5v5h-5zM36 59h5v5h-5z" fill="hsl(var(--background))" />
            </g>
            <path className="st-beam" d="M28 50h44" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </g>

          <circle className="st-ring ring-a" cx="50" cy="50" r="31" stroke="currentColor" strokeWidth="1.2" opacity=".1" />
          <circle className="st-ring ring-b" cx="50" cy="50" r="36" stroke="currentColor" strokeWidth="1" strokeDasharray="2 7" opacity=".12" />

          <g className="st-wordmark">
            <text x="50" y="90" textAnchor="middle" className="st-text">SafeTag</text>
          </g>
        </svg>
      </div>

      <style>{`
        .st-mark{transform-origin:50px 50px;animation:stMark 2.6s cubic-bezier(.2,.8,.2,1) infinite}
        .st-qr{animation:stQr 2.6s ease-in-out infinite}
        .st-beam{animation:stBeam 2.6s ease-in-out infinite}
        .st-ring{transform-origin:50px 50px}
        .ring-a{animation:stRingA 2.6s ease-out infinite}
        .ring-b{animation:stRingB 2.6s linear infinite}
        .st-wordmark{animation:stWord 2.6s ease-in-out infinite}
        .st-text{font:600 7px system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;letter-spacing:-.35px;fill:currentColor}
        @keyframes stMark{
          0%,10%{transform:scale(.94);opacity:.35}
          24%,68%{transform:scale(1);opacity:1}
          82%,100%{transform:scale(.98);opacity:.8}
        }
        @keyframes stQr{
          0%,22%{opacity:.45}
          38%,68%{opacity:1}
          76%,100%{opacity:.72}
        }
        @keyframes stBeam{
          0%,24%{transform:translateY(-17px);opacity:0}
          36%{transform:translateY(-7px);opacity:.15}
          50%{transform:translateY(0);opacity:.95}
          64%{transform:translateY(7px);opacity:.15}
          74%,100%{transform:translateY(17px);opacity:0}
        }
        @keyframes stRingA{
          0%,46%{transform:scale(.75);opacity:0}
          58%{transform:scale(1.04);opacity:.16}
          72%,100%{transform:scale(1.15);opacity:0}
        }
        @keyframes stRingB{
          from{transform:rotate(0deg)}
          to{transform:rotate(360deg)}
        }
        @keyframes stWord{
          0%,22%{opacity:0;transform:translateY(2px)}
          38%,72%{opacity:.72;transform:translateY(0)}
          84%,100%{opacity:.35}
        }
        @media (prefers-reduced-motion:reduce){
          .st-mark,.st-qr,.st-beam,.st-ring,.st-wordmark{animation:none}
          .st-mark,.st-wordmark{opacity:1}
        }
      `}</style>
    </div>
  )
}
