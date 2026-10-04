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
          <g className="st-scene">
            <path d="M18 123h144" stroke="currentColor" strokeWidth="2" opacity=".08" strokeLinecap="round" />

            <g className="st-tag">
              <rect x="25" y="76" width="47" height="47" rx="11" fill="hsl(var(--background))" stroke="currentColor" strokeWidth="3" />
              <circle cx="65" cy="84" r="3" fill="hsl(var(--background))" stroke="currentColor" strokeWidth="2" />
              <rect x="34" y="85" width="29" height="29" rx="5" stroke="currentColor" strokeWidth="1.5" opacity=".16" />
              <path d="M37 88h8v8h-8zM52 88h8v8h-8zM37 103h8v8h-8z" fill="currentColor" />
              <path d="M52 103h4v4h-4zM58 103h2v8h-2zM51 109h4v2h-4z" fill="currentColor" />
              <text x="48.5" y="120" textAnchor="middle" className="st-label" fontSize="4.5">SAFETAG</text>
            </g>

            <g className="st-phone">
              <rect x="105" y="44" width="43" height="78" rx="10" fill="hsl(var(--background))" stroke="currentColor" strokeWidth="3" />
              <rect x="111" y="54" width="31" height="48" rx="5" fill="currentColor" opacity=".045" />
              <circle cx="126.5" cy="111" r="2" fill="currentColor" opacity=".5" />
              <rect x="114" y="63" width="25" height="25" rx="3" stroke="currentColor" strokeWidth="1.5" opacity=".18" />
              <path d="M117 66h7v7h-7zM129 66h7v7h-7zM117 78h7v7h-7z" fill="currentColor" />
              <path d="M129 78h3v3h-3zM134 78h2v7h-2zM129 83h4v2h-4z" fill="currentColor" />
            </g>

            <path d="M73 92C84 78 94 78 105 92" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="42" strokeDashoffset="42" className="st-connect" />
            <path d="M75 92h29" stroke="currentColor" strokeWidth="5" strokeLinecap="round" opacity=".06" className="st-beam" />

            <g className="st-check">
              <circle cx="148" cy="47" r="13" fill="hsl(var(--background))" stroke="currentColor" strokeWidth="3" />
              <path d="M142 47l4 4 8-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            </g>
          </g>
        </svg>
      </div>
      {variant !== "inline" && size !== "sm" && (
        <div className="pointer-events-none absolute bottom-0 left-1/2 w-max -translate-x-1/2 translate-y-7 text-center text-[10px] font-medium tracking-tight text-muted-foreground">
          분실물 발견 <span className="mx-1 text-primary/50">→</span> QR 스캔 <span className="mx-1 text-primary/50">→</span> 주인 연결
        </div>
      )}

      <style>{".st-scene{transform-origin:90px 90px;animation:stScene 4.8s cubic-bezier(.22,1,.36,1) infinite}\n.st-tag{transform-origin:48px 104px;animation:stTag 4.8s cubic-bezier(.22,1,.36,1) infinite}\n.st-phone{transform-origin:126px 88px;animation:stPhone 4.8s cubic-bezier(.22,1,.36,1) infinite}\n.st-beam{transform-origin:90px 90px;animation:stBeam 4.8s ease-in-out infinite}\n.st-connect{animation:stConnect 4.8s ease-in-out infinite}\n.st-check{transform-origin:126px 51px;animation:stCheck 4.8s cubic-bezier(.22,1,.36,1) infinite}\n.st-label{font:600 7px system-ui,sans-serif;letter-spacing:.4px;fill:currentColor}\n@keyframes stScene{0%,100%{opacity:.9}50%{opacity:1}}\n@keyframes stTag{0%,8%{transform:translateX(-10px) rotate(-5deg);opacity:.25}22%,62%{transform:translateX(0) rotate(0);opacity:1}76%,100%{transform:translateX(-2px) rotate(1deg);opacity:.7}}\n@keyframes stPhone{0%,22%{transform:translateX(14px) scale(.9);opacity:0}38%,68%{transform:translateX(0) scale(1);opacity:1}82%,100%{transform:translateX(5px) scale(.96);opacity:.55}}\n@keyframes stBeam{0%,28%{opacity:0;transform:scaleX(.2)}40%{opacity:.55;transform:scaleX(1)}55%{opacity:.95;transform:scaleX(1)}68%,100%{opacity:0;transform:scaleX(.2)}}\n@keyframes stConnect{0%,55%{stroke-dashoffset:42;opacity:0}65%{opacity:.8}78%,100%{stroke-dashoffset:0;opacity:.15}}\n@keyframes stCheck{0%,64%{transform:scale(.2);opacity:0}73%{transform:scale(1.12);opacity:1}82%,100%{transform:scale(1);opacity:1}}\n@media (prefers-reduced-motion:reduce){.st-scene,.st-tag,.st-phone,.st-beam,.st-connect,.st-check{animation:none}.st-check{opacity:1}}"}}</style>
    </div>
  )
}
