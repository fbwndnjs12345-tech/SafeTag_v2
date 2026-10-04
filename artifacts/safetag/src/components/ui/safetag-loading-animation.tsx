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
  md: "h-28 w-28",
  lg: "h-36 w-36",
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
    page: "flex min-h-[180px] w-full items-center justify-center",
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
          viewBox="0 0 120 120"
          className="h-full w-full overflow-visible"
          fill="none"
          aria-hidden="true"
        >
          <g className="st-qr">
            <rect
              x="24"
              y="24"
              width="72"
              height="72"
              rx="18"
              fill="hsl(var(--background))"
              stroke="currentColor"
              strokeWidth="2.5"
            />
            <rect x="34" y="34" width="18" height="18" rx="3" fill="currentColor" />
            <rect x="68" y="34" width="18" height="18" rx="3" fill="currentColor" />
            <rect x="34" y="68" width="18" height="18" rx="3" fill="currentColor" />
            <path
              d="M62 68h9v9h-9zM75 68h11v5H75zM62 81h5v5h-5zM72 80h14v6H72z"
              fill="currentColor"
            />
            <path
              d="M40 40h6v6h-6zM74 40h6v6h-6zM40 74h6v6h-6z"
              fill="hsl(var(--background))"
            />
          </g>

          <g className="st-scan">
            <path
              d="M30 60h60"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <path
              d="M30 60h60"
              stroke="currentColor"
              strokeWidth="7"
              strokeLinecap="round"
              opacity=".12"
            />
          </g>

          <g className="st-link">
            <path
              d="M60 96v12"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <circle cx="60" cy="109" r="3" fill="currentColor" />
          </g>

          <g className="st-check">
            <circle
              cx="91"
              cy="91"
              r="15"
              fill="hsl(var(--background))"
              stroke="currentColor"
              strokeWidth="2.5"
            />
            <path
              d="M84 91l5 5 9-10"
              stroke="currentColor"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        </svg>
      </div>

      <style>{`
        .st-qr{transform-origin:60px 60px;animation:stQr 2.8s cubic-bezier(.22,1,.36,1) infinite}
        .st-scan{transform-origin:60px 60px;animation:stScan 2.8s ease-in-out infinite}
        .st-link{transform-origin:60px 96px;animation:stLink 2.8s ease-in-out infinite}
        .st-check{transform-origin:91px 91px;animation:stCheck 2.8s cubic-bezier(.22,1,.36,1) infinite}
        @keyframes stQr{
          0%,12%{transform:scale(.92);opacity:.35}
          28%,72%{transform:scale(1);opacity:1}
          86%,100%{transform:scale(.97);opacity:.72}
        }
        @keyframes stScan{
          0%,28%{transform:translateY(-25px);opacity:0}
          38%{transform:translateY(-8px);opacity:.25}
          50%{transform:translateY(0);opacity:1}
          62%{transform:translateY(8px);opacity:.25}
          70%,100%{transform:translateY(25px);opacity:0}
        }
        @keyframes stLink{
          0%,52%{transform:scaleY(.2);opacity:0}
          65%{transform:scaleY(1);opacity:.65}
          76%,100%{transform:scaleY(1);opacity:.25}
        }
        @keyframes stCheck{
          0%,62%{transform:scale(.35);opacity:0}
          72%{transform:scale(1.12);opacity:1}
          82%,100%{transform:scale(1);opacity:1}
        }
        @media (prefers-reduced-motion:reduce){
          .st-qr,.st-scan,.st-link,.st-check{animation:none}
          .st-qr{opacity:1}
          .st-check{opacity:1}
        }
      `}</style>
    </div>
  )
}
