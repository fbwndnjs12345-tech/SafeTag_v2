import { cn } from "@/lib/utils"

interface SafeTagLogoProps {
  className?: string
  imageClassName?: string
}

export function SafeTagLogo({ className, imageClassName }: SafeTagLogoProps) {
  return (
    <img
      src="/safetag-logo.png"
      alt="SafeTag"
      className={cn("block object-contain", className, imageClassName)}
    />
  )
}
