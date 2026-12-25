import { useState } from "react"
import { Briefcase, Smartphone, Wallet, Key, Trophy, Tag } from "lucide-react"
import type { CSSProperties, ReactNode } from "react"

function CategoryIcon({ category, size }: { category: string; size: number }) {
  const value = category.toLowerCase()
  const Icon = /electronics|phone|tablet/.test(value) ? Smartphone : /bag|backpack/.test(value) ? Briefcase : /wallet/.test(value) ? Wallet : /key/.test(value) ? Key : /sports|bicycle/.test(value) ? Trophy : Tag
  return <Icon size={size} aria-hidden="true" />
}

export function ItemThumb({ imageUrl, category, size = 48, className }: { imageUrl?: string; category: string; size?: number; className?: string }) {
  const [failed, setFailed] = useState(false)
  return <span className={className} aria-hidden="true" style={{ width: size, height: size, aspectRatio: "1", borderRadius: 12, background: "#FFFFFF", border: "1px solid #E5E7EB", display: "inline-flex", alignItems: "center", justifyContent: "center", overflow: "hidden", flexShrink: 0, color: "#667085", boxSizing: "border-box" }}>
    {imageUrl && !failed ? <img src={imageUrl} alt="" loading="lazy" onError={() => setFailed(true)} style={{ width: "inherit", height: "inherit", objectFit: "cover", background: "#FFFFFF", display: "block" }} /> : <span style={{ width: "inherit", height: "inherit", display: "grid", placeItems: "center", background: "#F2F4F7" }}><CategoryIcon category={category} size={size * .42} /></span>}
  </span>
}

export function TabHeader({ title, actions }: { title: string; actions?: ReactNode }) {
  return <header style={{ minHeight: 56, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}><h1 style={{ margin: 0, fontSize: 24, lineHeight: 1.25, fontWeight: 700 }}>{title}</h1>{actions}</header>
}

export function DetailHeader({ title, onBack, actions }: { title: string; onBack: () => void; actions?: ReactNode }) {
  return <header style={{ minHeight: 56, display: "flex", alignItems: "center", gap: 12 }}><button type="button" onClick={onBack} aria-label="뒤로 가기" style={{ width: 44, height: 44, flexShrink: 0, border: "1px solid #E5E7EB", borderRadius: 12, background: "#FFFFFF", color: "#191F28" }}>←</button><h1 style={{ flex: 1, minWidth: 0, margin: 0, fontSize: 20, fontWeight: 700 }}>{title}</h1>{actions}</header>
}

export function SheetHeader({ title, description, children }: { title: string; description?: string; children?: ReactNode }) {
  return <header style={{ display: "flex", alignItems: "center", gap: 12, paddingBlock: 8 }}><div style={{ flex: 1, minWidth: 0 }}><h2 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>{title}</h2>{description && <p style={{ margin: "4px 0 0", fontSize: 13, color: "#667085" }}>{description}</p>}</div>{children}</header>
}

export function EmptyState({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return <section role="status" style={{ padding: 32, textAlign: "center" }}><h2 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>{title}</h2>{description && <p style={{ margin: "8px 0 0", color: "#667085", fontSize: 13 }}>{description}</p>}{action && <div style={{ marginTop: 16 }}>{action}</div>}</section>
}

export function ErrorState({ title = "불러오지 못했어요", onRetry }: { title?: string; onRetry: () => void }) {
  return <section role="alert" style={{ padding: 24, textAlign: "center" }}><p style={{ margin: "0 0 12px", fontSize: 14 }}>{title}</p><button type="button" onClick={onRetry} style={{ minHeight: 44, paddingInline: 16, borderRadius: 12, border: 0, background: "#1769E8", color: "#FFFFFF", fontWeight: 700 }}>다시 시도</button></section>
}

export function Skeleton({ width, height = 16, style }: { width?: CSSProperties["width"]; height?: number; style?: CSSProperties }) {
  return <span aria-hidden="true" style={{ display: "block", ...(width !== undefined ? { width } : {}), height, borderRadius: 8, background: "#EAECF0", ...style }} />
}
