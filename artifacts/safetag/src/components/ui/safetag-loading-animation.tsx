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
 * SafeTag loading animation.
 *
 * IMPORTANT: the loader must never redraw a hand-made approximation of the
 * brand mark. The canonical SafeTag logo is /safetag-logo.png and is reused
 * directly here, so the silhouette can never drift from the logo used
 * throughout the product. The animation only reveals the real asset.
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
      <div className={cn("st-loading-mark relative shrink-0", sizeClasses[size])}>
        <div className="st-loading-logo-shell" aria-hidden="true">
          <img
            src="/safetag-logo.png"
            alt=""
            className="st-loading-logo"
            draggable={false}
          />
          <span className="st-loading-sheen" />
        </div>
      </div>

      <style>{`
        .st-loading-mark {
          display: grid;
          place-items: center;
        }

        .st-loading-logo-shell {
          position: relative;
          width: 100%;
          height: 100%;
          display: grid;
          place-items: center;
          overflow: hidden;
          border-radius: 22%;
          isolation: isolate;
        }

        /*
         * The PNG is the canonical brand asset. Do not replace this with an
         * independently drawn SVG path: doing so caused the loader mark to
         * differ from the actual SafeTag logo.
         */
        .st-loading-logo {
          display: block;
          width: 100%;
          height: 100%;
          object-fit: contain;
          user-select: none;
          -webkit-user-drag: none;
          opacity: 0;
          transform: scale(.94);
          clip-path: inset(100% 0 0 0 round 22%);
          animation: stLogoReveal 1.65s cubic-bezier(.22,1,.36,1) infinite;
          will-change: clip-path, opacity, transform;
        }

        /*
         * A narrow moving highlight gives the reveal a drawn/inked feeling,
         * while never changing the underlying logo geometry or colors.
         */
        .st-loading-sheen {
          position: absolute;
          z-index: 2;
          top: -12%;
          left: -18%;
          width: 12%;
          height: 124%;
          border-radius: 999px;
          background: linear-gradient(
            180deg,
            transparent 0%,
            rgba(255,255,255,.92) 45%,
            transparent 100%
          );
          filter: blur(1px);
          opacity: 0;
          transform: rotate(12deg) translateX(-850%);
          pointer-events: none;
          mix-blend-mode: screen;
          animation: stLogoSheen 1.65s cubic-bezier(.22,1,.36,1) infinite;
        }

        @keyframes stLogoReveal {
          0% {
            opacity: 0;
            transform: scale(.94);
            clip-path: inset(100% 0 0 0 round 22%);
          }
          12% {
            opacity: 1;
            transform: scale(.97);
          }
          72% {
            opacity: 1;
            transform: scale(1);
            clip-path: inset(0 0 0 0 round 22%);
          }
          88%, 100% {
            opacity: 1;
            transform: scale(1);
            clip-path: inset(0 0 0 0 round 22%);
          }
        }

        @keyframes stLogoSheen {
          0%, 14% {
            opacity: 0;
            transform: rotate(12deg) translateX(-850%);
          }
          20% {
            opacity: .85;
          }
          66% {
            opacity: .85;
            transform: rotate(12deg) translateX(850%);
          }
          72%, 100% {
            opacity: 0;
            transform: rotate(12deg) translateX(850%);
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .st-loading-logo {
            opacity: 1;
            transform: none;
            clip-path: inset(0 0 0 0 round 22%);
            animation: none;
          }

          .st-loading-sheen {
            display: none;
          }
        }
      `}</style>
    </div>
  )
}
