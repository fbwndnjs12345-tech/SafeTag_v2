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
      <div className={cn("relative shrink-0", sizeClasses[size])}>
        <div className="st-logo-wrap" aria-hidden="true">
          <img src="/safetag-logo.png" alt="" className="st-logo st-logo-under" />
          <img src="/safetag-logo.png" alt="" className="st-logo st-logo-draw" />
          <img src="/safetag-logo.png" alt="" className="st-logo st-logo-fill" />
          <span className="st-draw-line" />
        </div>
      </div>

      <style>{`
        .st-logo-wrap{
          position:relative;
          width:100%;
          height:100%;
          display:grid;
          place-items:center;
          overflow:visible;
        }
        .st-logo{
          position:absolute;
          width:82%;
          height:82%;
          object-fit:contain;
        }
        .st-logo-under{
          opacity:.06;
          filter:grayscale(1);
        }
        .st-logo-draw{
          opacity:.7;
          filter:grayscale(1) contrast(1.5);
          clip-path:inset(100% 0 0 0);
          animation:stDraw 2.8s cubic-bezier(.65,0,.35,1) infinite;
        }
        .st-logo-fill{
          opacity:0;
          transform:scale(.96);
          animation:stFill 2.8s cubic-bezier(.22,1,.36,1) infinite;
        }
        .st-draw-line{
          position:absolute;
          left:9%;
          right:9%;
          height:2px;
          top:8%;
          border-radius:999px;
          background:currentColor;
          box-shadow:0 0 12px hsl(var(--primary)/.2);
          opacity:0;
          animation:stLine 2.8s cubic-bezier(.65,0,.35,1) infinite;
        }
        @keyframes stDraw{
          0%,8%{clip-path:inset(100% 0 0 0);opacity:.05}
          15%{opacity:.75}
          52%{clip-path:inset(0 0 0 0);opacity:.72}
          66%,100%{clip-path:inset(0 0 0 0);opacity:.08}
        }
        @keyframes stFill{
          0%,48%{opacity:0;transform:scale(.96)}
          61%{opacity:1;transform:scale(1.015)}
          70%,100%{opacity:1;transform:scale(1)}
        }
        @keyframes stLine{
          0%,8%{top:8%;opacity:0}
          14%{opacity:.35}
          52%{top:88%;opacity:.28}
          58%,100%{top:88%;opacity:0}
        }
        @media (prefers-reduced-motion:reduce){
          .st-logo-draw,.st-logo-fill,.st-draw-line{animation:none}
          .st-logo-draw{clip-path:none;opacity:.08}
          .st-logo-fill{opacity:1;transform:none}
          .st-draw-line{display:none}
        }
      `}</style>
    </div>
  )
}
