import { BriefcaseBusiness, KeyRound, Smartphone, WalletCards, Dumbbell, Package, type LucideIcon } from "lucide-react"

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  bag: BriefcaseBusiness,
  electronics: Smartphone,
  wallet: WalletCards,
  keys: KeyRound,
  sports: Dumbbell,
  bicycle: Dumbbell,
  other: Package,
  clothing: Package,
  accessories: Package,
  pet: Package,
}

const CATEGORY_BACKGROUNDS: Record<string, string> = {
  bag: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
  electronics: "bg-sky-500/10 text-sky-700 dark:text-sky-300",
  wallet: "bg-violet-500/10 text-violet-700 dark:text-violet-300",
  keys: "bg-orange-500/10 text-orange-700 dark:text-orange-300",
  sports: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  bicycle: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  other: "bg-muted text-muted-foreground",
  clothing: "bg-muted text-muted-foreground",
  accessories: "bg-muted text-muted-foreground",
  pet: "bg-muted text-muted-foreground",
}

export function ItemCategoryIcon({ category, className = "h-6 w-6" }: { category: string; className?: string }) {
  const Icon = CATEGORY_ICONS[category] ?? Package
  return (
    <span className={`inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${CATEGORY_BACKGROUNDS[category] ?? "bg-muted text-muted-foreground"}`}>
      <Icon aria-hidden="true" className={className} strokeWidth={1.7} />
    </span>
  )
}

export function ItemStatusBadge({ status }: { status: string }) {
  const lost = status === "lost"
  return (
    <span className={lost
      ? "inline-flex min-h-6 items-center rounded-full bg-red-500/10 px-2.5 text-xs font-medium text-red-600 dark:text-red-400"
      : "inline-flex min-h-6 items-center rounded-full bg-emerald-500/10 px-2.5 text-xs font-medium text-emerald-600 dark:text-emerald-400"
    }>
      {lost ? "분실 중" : "보호 중"}
    </span>
  )
}
