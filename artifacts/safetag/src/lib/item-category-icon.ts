export type ItemCategoryIcon = "bag" | "electronics" | "wallet" | "keys" | "sports" | "other"

const CATEGORY_ICONS: Record<string, ItemCategoryIcon> = {
  bag: "bag",
  electronics: "electronics",
  wallet: "wallet",
  keys: "keys",
  bicycle: "sports",
  sports: "sports",
  other: "other",
}

export function getItemCategoryIcon(category: string | null | undefined): ItemCategoryIcon {
  if (!category) return "other"
  return CATEGORY_ICONS[category] ?? "other"
}
