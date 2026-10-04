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
 * SafeTag loading mark:
 * 1. The tag outline is drawn by a single "pen" stroke.
 * 2. The dark loop is drawn continuously from the tag hole around its curve.
 * 3. The completed shapes are filled with the real SafeTag brand colors.
 *
 * This is intentionally a vector drawing animation rather than a reveal/scan effect.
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
      <div className={cn("relative shrink-0", sizeClasses[size])}>
        <svg
          className="st-draw-logo"
          viewBox="0 0 1000 1000"
          aria-hidden="true"
          focusable="false"
        >
          <defs>
            <linearGradient id="st-tag-fill" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#1680ff" />
              <stop offset="100%" stopColor="#0757ef" />
            </linearGradient>
            <linearGradient id="st-loop-fill" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#081936" />
              <stop offset="100%" stopColor="#12254a" />
            </linearGradient>
          </defs>

          {/* Faint finished mark keeps the loader from feeling empty between loops. */}
          <g className="st-ghost">
            <path
              className="st-tag-fill"
              d="M286 633 C258 606 258 565 283 533 L486 272 C505 248 535 234 568 234 H680 C709 234 728 244 747 263 L823 339 C842 358 850 378 850 407 V557 C850 585 841 607 823 628 L534 916 C511 939 475 940 451 917 Z"
              fill="url(#st-tag-fill)"
              fillRule="evenodd"
            />
            <circle cx="568" cy="406" r="72" fill="#fff" />
            <circle cx="568" cy="406" r="34" fill="#0d63f6" />
            <path
              className="st-loop-fill"
              d="M568 406 C534 369 521 327 532 286 C547 230 599 185 661 167 C726 148 799 165 846 212 C898 264 918 340 903 411 C890 472 850 519 796 548 C775 560 755 571 734 579"
              fill="none"
              stroke="url(#st-loop-fill)"
              strokeWidth="72"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>

          {/* The actual hand-drawn outlines. */}
          <path
            className="st-pen st-tag-pen"
            d="M286 633 C258 606 258 565 283 533 L486 272 C505 248 535 234 568 234 H680 C709 234 728 244 747 263 L823 339 C842 358 850 378 850 407 V557 C850 585 841 607 823 628 L534 916 C511 939 475 940 451 917 Z"
            pathLength="1"
          />
          <path
            className="st-pen st-hole-pen"
            d="M568 334 A72 72 0 1 1 568 478 A72 72 0 1 1 568 334"
            pathLength="1"
          />
          <path
            className="st-pen st-loop-pen"
            d="M568 406 C534 369 521 327 532 286 C547 230 599 185 661 167 C726 148 799 165 846 212 C898 264 918 340 903 411 C890 472 850 519 796 548 C775 560 755 571 734 579"
            pathLength="1"
          />

          {/* Color appears only after the pen finishes its stroke. */}
          <g className="st-color">
            <path
              d="M286 633 C258 606 258 565 283 533 L486 272 C505 248 535 234 568 234 H680 C709 234 728 244 747 263 L823 339 C842 358 850 378 850 407 V557 C850 585 841 607 823 628 L534 916 C511 939 475 940 451 917 Z"
              fill="url(#st-tag-fill)"
            />
            <circle cx="568" cy="406" r="72" fill="#fff" />
            <circle cx="568" cy="406" r="34" fill="#0d63f6" />
            <path
              d="M568 406 C534 369 521 327 532 286 C547 230 599 185 661 167 C726 148 799 165 846 212 C898 264 918 340 903 411 C890 472 850 519 796 548 C775 560 755 571 734 579"
              fill="none"
              stroke="url(#st-loop-fill)"
              strokeWidth="72"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        </svg>
      </div>

      <style>{`
        .st-draw-logo{
          width:100%;
          height:100%;
          overflow:visible;
        }
        .st-ghost{
          opacity:0;
          transform-origin:50% 50%;
          animation:stGhost 4.2s ease-in-out infinite;
        }
        .st-pen{
          fill:none;
          stroke-linecap:round;
          stroke-linejoin:round;
          stroke-width:8;
          stroke:#0b1b3a;
          stroke-dasharray:1;
          stroke-dashoffset:1;
          opacity:.96;
        }
        .st-tag-pen{
          animation:stTagPen 4.2s cubic-bezier(.42,0,.2,1) infinite;
        }
        .st-hole-pen{
          stroke:#0b1b3a;
          animation:stHolePen 4.2s cubic-bezier(.42,0,.2,1) infinite;
        }
        .st-loop-pen{
          stroke-width:9;
          animation:stLoopPen 4.2s cubic-bezier(.42,0,.2,1) infinite;
        }
        .st-color{
          opacity:0;
          transform-origin:50% 50%;
          animation:stColor 4.2s cubic-bezier(.22,1,.36,1) infinite;
        }
        @keyframes stTagPen{
          0%,8%{stroke-dashoffset:1;opacity:0}
          10%{opacity:.96}
          38%{stroke-dashoffset:0;opacity:.96}
          52%,100%{stroke-dashoffset:0;opacity:0}
        }
        @keyframes stHolePen{
          0%,34%{stroke-dashoffset:1;opacity:0}
          36%{opacity:.96}
          44%{stroke-dashoffset:0;opacity:.96}
          52%,100%{stroke-dashoffset:0;opacity:0}
        }
        @keyframes stLoopPen{
          0%,42%{stroke-dashoffset:1;opacity:0}
          44%{opacity:.96}
          68%{stroke-dashoffset:0;opacity:.96}
          75%,100%{stroke-dashoffset:0;opacity:0}
        }
        @keyframes stColor{
          0%,65%{opacity:0;transform:scale(.985)}
          71%{opacity:1;transform:scale(1.008)}
          78%,100%{opacity:1;transform:scale(1)}
        }
        @keyframes stGhost{
          0%,74%{opacity:0;transform:scale(.985)}
          82%{opacity:.05;transform:scale(1)}
          96%{opacity:.05}
          100%{opacity:0}
        }
        @media (prefers-reduced-motion:reduce){
          .st-ghost,.st-pen,.st-color{animation:none}
          .st-ghost{opacity:0}
          .st-pen{stroke-dashoffset:0;opacity:0}
          .st-color{opacity:1;transform:none}
        }
      `}</style>
    </div>
  )
}
