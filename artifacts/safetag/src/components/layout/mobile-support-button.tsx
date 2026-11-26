import { Link, useLocation } from "wouter"
import { LifeBuoy } from "lucide-react"
import { cn } from "@/lib/utils"

export function MobileSupportButton() {
  const [location] = useLocation()
  if (location === "/dashboard" || location === "/support" || location.startsWith("/admin")) return null

  return (
    <Link
      href="/support"
      aria-label="고객센터"
      title="고객센터"
      className={cn(
        "fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-4 z-40",
        "lg:hidden flex h-12 w-12 items-center justify-center rounded-full",
        "border border-border/80 bg-card/95 text-foreground shadow-lg shadow-black/10 backdrop-blur-xl",
        "transition-transform duration-200 active:scale-95 hover:-translate-y-0.5 hover:bg-accent",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
      )}
    >
      <LifeBuoy className="h-5 w-5" />
      <span className="sr-only">고객센터</span>
    </Link>
  )
}
