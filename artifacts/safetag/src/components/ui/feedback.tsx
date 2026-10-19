import * as React from "react"
import { cn } from "@/lib/utils"
import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react"
import { Skeleton } from "@/components/ui/skeleton"

interface EmptyStateProps extends React.HTMLAttributes<HTMLDivElement> {
  icon?: React.ReactNode
  title: string
  description?: string
  action?: React.ReactNode
}

export function EmptyState({ icon, title, description, action, className, ...props }: EmptyStateProps) {
  return (
    <div className={cn("flex flex-col items-center justify-center gap-4 py-16 px-6 text-center", className)} {...props}>
      {icon && <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-muted text-muted-foreground">{icon}</div>}
      <div className="space-y-1.5">
        <h3 className="text-lg font-semibold">{title}</h3>
        {description && <p className="text-sm text-muted-foreground max-w-sm mx-auto leading-relaxed">{description}</p>}
      </div>
      {action && <div className="mt-2">{action}</div>}
    </div>
  )
}

interface LoadingSpinnerProps extends React.HTMLAttributes<HTMLDivElement> {
  size?: "sm" | "md" | "lg"
}

export function LoadingSpinner({ size = "md", className, ...props }: LoadingSpinnerProps) {
  return (
    <div role="status" aria-label="불러오는 중" className={cn("flex w-full flex-col gap-3", size === "sm" ? "max-w-48" : size === "lg" ? "max-w-2xl" : "max-w-md", className)} {...props}>
      <Skeleton className={cn("h-4", size === "sm" ? "w-24" : "w-36")} />
      <Skeleton className={cn("h-3 w-full", size === "lg" ? "max-w-xl" : "max-w-xs")} />
      {size !== "sm" && <div className="grid grid-cols-2 gap-3 pt-2"><Skeleton className={cn("h-20 rounded-xl", size === "lg" && "h-28")} /><Skeleton className={cn("h-20 rounded-xl", size === "lg" && "h-28")} /></div>}
    </div>
  )
}

interface StatusAlertProps extends React.HTMLAttributes<HTMLDivElement> {
  variant: "success" | "error" | "warning" | "info"
  title?: string
}

const alertConfig = {
  success: { icon: CheckCircle2, classes: "bg-success/10 text-success border-success/20" },
  error: { icon: XCircle, classes: "bg-destructive/10 text-destructive border-destructive/20" },
  warning: { icon: AlertTriangle, classes: "bg-warning/10 text-warning border-warning/20" },
  info: { icon: Info, classes: "bg-primary/10 text-primary border-primary/20" },
}

export function StatusAlert({ variant, title, children, className, ...props }: StatusAlertProps) {
  const { icon: Icon, classes } = alertConfig[variant]
  return (
    <div className={cn("flex items-start gap-3 rounded-2xl border p-4 text-sm", classes, className)} {...props}>
      <Icon className="h-5 w-5 shrink-0 mt-0.5" />
      <div className="flex-1">
        {title && <p className="font-semibold mb-0.5">{title}</p>}
        <div className="opacity-90">{children}</div>
      </div>
    </div>
  )
}
