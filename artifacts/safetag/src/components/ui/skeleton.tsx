import { cn } from "@/lib/utils"

/** Low-noise content placeholder. Keep the final layout's geometry to avoid layout shift. */
function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden="true"
      className={cn("st-skeleton rounded-lg bg-muted", className)}
      {...props}
    />
  )
}

export { Skeleton }
