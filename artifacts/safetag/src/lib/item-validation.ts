export type ItemNameIssue = "too-short" | "digits-symbols-only" | null

export function getItemNameIssue(value: string): ItemNameIssue {
  const name = value.trim()
  if (name.length < 2) return "too-short"
  if (/^[\p{N}\p{P}\p{S}\s]+$/u.test(name)) return "digits-symbols-only"
  return null
}

export function getItemQuotaLabel(itemCount: number, itemLimit: number): string {
  return itemLimit <= 20 ? `무료 ${itemCount}/${itemLimit}` : `${itemCount}개 등록됨`
}
