import * as React from "react"
import { cn } from "@/lib/utils"
import { LoaderCircle } from "lucide-react"

interface SpinnerProps extends React.HTMLAttributes<HTMLDivElement> {
  size?: "sm" | "md"
}

function Spinner({ className, size = "sm", ...props }: SpinnerProps) {
  return (
    <div role="status" aria-label="불러오는 중" className={cn("inline-flex shrink-0 items-center justify-center", className)} {...props}>
      <LoaderCircle className={cn("text-current motion-safe:animate-spin", size === "sm" ? "h-4 w-4" : "h-6 w-6")} aria-hidden="true" />
    </div>
  )
}

export { Spinner };
