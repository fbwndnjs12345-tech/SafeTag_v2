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
  md: "h-32 w-32",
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
        <div className="st-card">
          <div className="st-topline">
            <span className="st-brand-dot" />
            <span className="st-brand">SAFETAG</span>
          </div>

          <div className="st-content">
            <div className="st-qr" aria-hidden="true">
              <span className="st-corner tl" />
              <span className="st-corner tr" />
              <span className="st-corner bl" />
              <span className="st-data d1" />
              <span className="st-data d2" />
              <span className="st-data d3" />
              <span className="st-data d4" />
            </div>

            <div className="st-info">
              <span className="st-line one" />
              <span className="st-line two" />
              <span className="st-line three" />
            </div>
          </div>

          <div className="st-bottom">
            <span className="st-status-dot" />
            <span className="st-status-line" />
          </div>

          <div className="st-sweep" />
        </div>
      </div>

      <style>{`
        .st-card{
          position:relative;
          width:100%;
          height:100%;
          overflow:hidden;
          border:1px solid hsl(var(--border));
          border-radius:22px;
          background:hsl(var(--background));
          box-shadow:0 14px 40px -24px hsl(var(--foreground)/.28);
          animation:stCard 3.2s cubic-bezier(.22,1,.36,1) infinite;
        }
        .st-topline{
          display:flex;
          align-items:center;
          gap:6px;
          position:absolute;
          left:14%;
          top:14%;
          color:currentColor;
        }
        .st-brand-dot{
          width:6px;
          height:6px;
          border-radius:999px;
          background:currentColor;
          opacity:.9;
        }
        .st-brand{
          font:700 6px/1 system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;
          letter-spacing:.08em;
        }
        .st-content{
          position:absolute;
          left:14%;
          right:14%;
          top:31%;
          display:flex;
          align-items:center;
          gap:10%;
        }
        .st-qr{
          position:relative;
          flex:none;
          width:38%;
          aspect-ratio:1;
          border-radius:6px;
          background:currentColor;
          overflow:hidden;
          animation:stQr 3.2s ease-in-out infinite;
        }
        .st-corner,.st-data{
          position:absolute;
          display:block;
          background:hsl(var(--background));
        }
        .st-corner{width:26%;height:26%;border-radius:2px}
        .tl{left:10%;top:10%}.tr{right:10%;top:10%}.bl{left:10%;bottom:10%}
        .st-data{border-radius:1px}
        .d1{width:14%;height:14%;right:12%;bottom:12%}
        .d2{width:8%;height:20%;left:47%;bottom:10%}
        .d3{width:18%;height:8%;right:10%;top:48%}
        .d4{width:9%;height:9%;left:48%;top:11%}
        .st-info{flex:1;display:flex;flex-direction:column;gap:5px}
        .st-line{
          display:block;
          height:4px;
          border-radius:99px;
          background:currentColor;
          opacity:.12;
          transform-origin:left center;
        }
        .one{width:82%;animation:stLineOne 3.2s ease-in-out infinite}
        .two{width:61%;animation:stLineTwo 3.2s ease-in-out infinite}
        .three{width:42%;animation:stLineThree 3.2s ease-in-out infinite}
        .st-bottom{
          position:absolute;
          left:14%;
          right:14%;
          bottom:14%;
          display:flex;
          align-items:center;
          gap:5px;
        }
        .st-status-dot{width:5px;height:5px;border-radius:99px;background:currentColor;opacity:.7;animation:stDot 3.2s ease-in-out infinite}
        .st-status-line{width:28%;height:3px;border-radius:99px;background:currentColor;opacity:.1}
        .st-sweep{
          position:absolute;
          left:9%;
          right:9%;
          top:-30%;
          height:1px;
          background:currentColor;
          box-shadow:0 0 12px 2px hsl(var(--primary)/.22);
          opacity:0;
          animation:stSweep 3.2s ease-in-out infinite;
        }
        @keyframes stCard{
          0%,10%{transform:translateY(5px) scale(.97);opacity:.35}
          24%,72%{transform:translateY(0) scale(1);opacity:1}
          86%,100%{transform:translateY(-1px) scale(.985);opacity:.72}
        }
        @keyframes stQr{
          0%,24%{transform:scale(.88);opacity:.45}
          40%,70%{transform:scale(1);opacity:1}
          82%,100%{transform:scale(.96);opacity:.7}
        }
        @keyframes stLineOne{0%,28%{transform:scaleX(.35);opacity:.05}42%,72%{transform:scaleX(1);opacity:.12}84%,100%{opacity:.07}}
        @keyframes stLineTwo{0%,31%{transform:scaleX(.3);opacity:.05}46%,72%{transform:scaleX(1);opacity:.12}84%,100%{opacity:.07}}
        @keyframes stLineThree{0%,34%{transform:scaleX(.2);opacity:.04}50%,72%{transform:scaleX(1);opacity:.1}84%,100%{opacity:.06}}
        @keyframes stDot{0%,55%{transform:scale(.5);opacity:.25}68%,100%{transform:scale(1);opacity:.7}}
        @keyframes stSweep{0%,34%{top:-30%;opacity:0}43%{opacity:.25}58%{top:130%;opacity:0}100%{top:130%;opacity:0}}
        @media (prefers-reduced-motion:reduce){
          .st-card,.st-qr,.st-line,.st-status-dot,.st-sweep{animation:none}
          .st-card{opacity:1}
        }
      `}</style>
    </div>
  )
}
