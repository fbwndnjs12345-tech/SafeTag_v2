import { useState, type CSSProperties, type ReactNode } from "react"
import { ArrowLeft, Briefcase, KeyRound, Smartphone, Tag, Trophy, Wallet, X } from "lucide-react"
import { getItemCategoryIcon } from "@/lib/item-category-icon"
import { useLanguage } from "@/lib/language"

const icons = { bag: Briefcase, electronics: Smartphone, wallet: Wallet, keys: KeyRound, sports: Trophy, other: Tag }

export function ItemThumb({ imageUrl, category, size = 48, className }: { imageUrl?: string; category: string; size?: number; className?: string }) {
  const [failed, setFailed] = useState(false)
  const Icon = icons[getItemCategoryIcon(category)]
  return <span className={["inline-flex shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-muted text-muted-foreground", className].filter(Boolean).join(" ")} aria-hidden="true" style={{ width: size, height: size, aspectRatio: "1", boxSizing: "border-box" }}>
    {imageUrl && !failed ? <img src={imageUrl} alt="" loading="lazy" onError={() => setFailed(true)} className="block h-full w-full object-cover bg-background" /> : <span className="grid h-full w-full place-items-center bg-muted"><Icon size={size * 0.42} /></span>}
  </span>
}

export function TabHeader({ title, actions }: { title: string; actions?: ReactNode }) {
  return <header className="flex min-h-14 items-center justify-between gap-3"><h1 className="m-0 text-2xl font-bold leading-tight tracking-tight text-foreground">{title}</h1>{actions}</header>
}

export function DetailHeader({ title, onBack, actions }: { title: string; onBack: () => void; actions?: ReactNode }) {
  const { t } = useLanguage()
  return <header className="flex min-h-14 items-center gap-3"><button type="button" onClick={onBack} aria-label={t("뒤로 가기")} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border bg-background text-foreground"><ArrowLeft size={20} aria-hidden="true" /></button><h1 className="min-w-0 flex-1 truncate text-xl font-bold text-foreground">{title}</h1>{actions}</header>
}

export function SheetHeader({ title, description, leading, children }: { title: string; description?: string; leading?: ReactNode; children?: ReactNode }) {
  return <header className="flex items-center gap-3 py-2"><>{leading}</><div className="min-w-0 flex-1"><h2 className="m-0 truncate text-lg font-bold text-foreground">{title}</h2>{description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}</div>{children}</header>
}

export function EmptyState({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return <section role="status" className="p-8 text-center"><h2 className="text-base font-semibold text-foreground">{title}</h2>{description && <p className="mt-2 text-sm text-muted-foreground">{description}</p>}{action && <div className="mt-4">{action}</div>}</section>
}

export function ErrorState({ title, onRetry }: { title?: string; onRetry: () => void }) {
  const { t } = useLanguage()
  return <section role="alert" className="p-6 text-center"><p className="mb-3 text-sm text-foreground">{title ?? t("불러오지 못했어요")}</p><button type="button" onClick={onRetry} className="min-h-11 rounded-xl bg-primary px-4 font-semibold text-primary-foreground">{t("다시 시도")}</button></section>
}

export function Skeleton({ width, height = 16, style }: { width?: CSSProperties["width"]; height?: number; style?: CSSProperties }) {
  return <span aria-hidden="true" className="block animate-pulse rounded-lg bg-muted" style={{ ...(width !== undefined ? { width } : {}), height, ...style }} />
}
