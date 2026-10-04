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
        <svg viewBox="0 0 240 160" className="h-full w-full overflow-visible" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="stCard" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="currentColor" stopOpacity=".16" />
              <stop offset="1" stopColor="currentColor" stopOpacity=".03" />
            </linearGradient>
          </defs>

          <g className="st-item">
            <rect x="12" y="45" width="82" height="64" rx="18" fill="url(#stCard)" stroke="currentColor" strokeWidth="2.5" />
            <path d="M27 65c12-8 24-8 36 0 12 8 18 8 24 0" stroke="currentColor" strokeWidth="3" strokeLinecap="round" opacity=".18" />
            <circle cx="74" cy="76" r="15" fill="hsl(var(--background))" stroke="currentColor" strokeWidth="2.5" />
            <path d="M67 76h14M74 69v14" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" opacity=".45" />
          </g>

          <g className="st-sticker">
            <rect x="43" y="61" width="31" height="31" rx="7" fill="hsl(var(--background))" stroke="currentColor" strokeWidth="2.5" />
            <path d="M49 67h8v8h-8zM61 67h8v8h-8zM49 79h8v8h-8z" fill="currentColor" />
            <path d="M61 79h4v4h-4zM67 79h2v8h-2zM61 85h4v2h-4z" fill="currentColor" />
          </g>

          <g className="st-phone">
            <rect x="141" y="25" width="58" height="110" rx="15" fill="hsl(var(--background))" stroke="currentColor" strokeWidth="2.8" />
            <rect x="150" y="47" width="40" height="48" rx="7" fill="currentColor" opacity=".045" stroke="currentColor" strokeWidth="1.5" />
            <path d="M155 52h11v11h-11zM174 52h11v11h-11zM155 71h11v11h-11z" fill="currentColor" opacity=".9" />
            <path d="M174 71h5v5h-5zM182 71h3v11h-3zM174 79h6v3h-6z" fill="currentColor" opacity=".9" />
            <circle cx="170" cy="113" r="3" fill="currentColor" opacity=".22" />
          </g>

          <path d="M94 77C112 57 128 57 143 75" className="st-signal" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="6 7" />
          <path d="M97 81C113 70 127 70 140 80" className="st-scan" stroke="currentColor" strokeWidth="3" strokeLinecap="round" opacity=".08" />
          
          <g className="st-notification">
            <rect x="157" y="13" width="67" height="28" rx="14" fill="hsl(var(--background))" stroke="currentColor" strokeWidth="2" />
            <circle cx="171" cy="27" r="5" fill="currentColor" opacity=".16" />
            <path d="M169 27l2 2 4-4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
            <text x="180" y="30" className="st-text">주인에게 알림</text>
          </g>

          <g className="st-found">
            <circle cx="28" cy="32" r="14" fill="hsl(var(--background))" stroke="currentColor" strokeWidth="2" />
            <path d="M22 32l4 4 8-9" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        </svg>
      </div>

      {variant !== "inline" && size !== "sm" && (
        <div className="pointer-events-none absolute bottom-0 left-1/2 w-max -translate-x-1/2 translate-y-7 text-center text-[10px] font-medium tracking-tight text-muted-foreground">
          물건에 SafeTag 부착 <span className="mx-1 text-primary/45">→</span> 발견자가 QR 스캔 <span className="mx-1 text-primary/45">→</span> 주인에게 알림
        </div>
      )}

      <style>{`
        .st-item{transform-origin:53px 77px;animation:stItem 4.6s cubic-bezier(.22,1,.36,1) infinite}
        .st-sticker{transform-origin:59px 76px;animation:stSticker 4.6s cubic-bezier(.22,1,.36,1) infinite}
        .st-phone{transform-origin:170px 80px;animation:stPhone 4.6s cubic-bezier(.22,1,.36,1) infinite}
        .st-signal{stroke-dashoffset:26;animation:stSignal 4.6s ease-in-out infinite}
        .st-scan{transform-origin:118px 76px;animation:stScan 4.6s ease-in-out infinite}
        .st-notification{transform-origin:190px 27px;animation:stNotification 4.6s cubic-bezier(.22,1,.36,1) infinite}
        .st-found{transform-origin:28px 32px;animation:stFound 4.6s cubic-bezier(.22,1,.36,1) infinite}
        .st-text{font:600 7px system-ui,sans-serif;fill:currentColor;letter-spacing:-.15px}
        @keyframes stItem{0%,8%{transform:translateY(8px) rotate(-2deg);opacity:.35}20%,62%{transform:translateY(0) rotate(0);opacity:1}78%,100%{transform:translateY(2px);opacity:.7}}
        @keyframes stSticker{0%,12%{transform:scale(.75) rotate(-8deg);opacity:0}25%,63%{transform:scale(1) rotate(0);opacity:1}78%,100%{transform:scale(.94);opacity:.55}}
        @keyframes stPhone{0%,22%{transform:translateX(15px);opacity:0}35%,67%{transform:translateX(0);opacity:1}82%,100%{transform:translateX(4px);opacity:.65}}
        @keyframes stSignal{0%,35%{stroke-dashoffset:26;opacity:0}48%{opacity:.9}63%,100%{stroke-dashoffset:0;opacity:.18}}
        @keyframes stScan{0%,39%{opacity:0;transform:scaleX(.25)}51%{opacity:1;transform:scaleX(1)}65%,100%{opacity:0;transform:scaleX(.25)}}
        @keyframes stNotification{0%,63%{transform:scale(.65) translateY(5px);opacity:0}72%{transform:scale(1.06);opacity:1}80%,100%{transform:scale(1);opacity:.92}}
        @keyframes stFound{0%,70%{transform:scale(.2);opacity:0}78%{transform:scale(1.12);opacity:1}88%,100%{transform:scale(1);opacity:1}}
        @media (prefers-reduced-motion:reduce){.st-item,.st-sticker,.st-phone,.st-signal,.st-scan,.st-notification,.st-found{animation:none}.st-notification,.st-found{opacity:1}}
      `}</style>
    </div>
  )
}
