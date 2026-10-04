import * as React from "react"
import { cn } from "@/lib/utils"
import { SafeTagLoadingAnimation } from "@/components/ui/safetag-loading-animation"

interface SpinnerProps extends React.HTMLAttributes<HTMLDivElement> {
  size?: "sm" | "md"
}

function Spinner({ className, size = "sm", ...props }: SpinnerProps) {
  return (
    <SafeTagLoadingAnimation
      size={size === "sm" ? "sm" : "md"}
      variant="inline"
      className={cn("shrink-0", className)}
      {...props}
    />
  )
}

export { Spinner };
