// Item categories
export const ITEM_CATEGORIES = [
  { value: "electronics", label: "전자기기" },
  { value: "bag", label: "가방" },
  { value: "clothing", label: "의류" },
  { value: "accessories", label: "액세서리" },
  { value: "keys", label: "열쇠" },
  { value: "wallet", label: "지갑" },
  { value: "bicycle", label: "자전거" },
  { value: "pet", label: "반려동물" },
  { value: "umbrella", label: "우산" },
  { value: "id_card", label: "학생증·신분증" },
  { value: "sports", label: "스포츠 용품" },
  { value: "other", label: "기타" },
] as const

export type ItemCategory = typeof ITEM_CATEGORIES[number]["value"]

// Item statuses
export const ITEM_STATUSES = {
  active: { label: "등록됨", color: "success" },
  lost: { label: "분실", color: "destructive" },
  recovered: { label: "찾음", color: "primary" },
} as const

export type ItemStatus = keyof typeof ITEM_STATUSES

// Navigation items
export const NAV_ITEMS = [
  { href: "/dashboard", label: "대시보드", icon: "LayoutDashboard" },
  { href: "/items", label: "내 물건", icon: "Package" },
  { href: "/register", label: "물건 등록", icon: "PlusCircle" },
  { href: "/settings", label: "설정", icon: "Settings" },
] as const

// App constants
export const APP_NAME = "SafeTag"
export const APP_DESCRIPTION = "QR 기반 분실물 연결 플랫폼"
export const APP_URL = import.meta.env.VITE_APP_URL || "http://localhost:3000"

// Base URL that QR codes encode. A finder scanning the code lands on
// `{QR_BASE_URL}/{qr_token}` (the public `/scan/:qrToken` page). Prefer an
// explicitly configured `VITE_APP_URL` (e.g. a fixed production domain);
// otherwise fall back to the origin the app is currently running on, so the
// QR always resolves correctly whether previewed, deployed, or redeployed
// under a different domain — never hardcode a specific host here.
const QR_ORIGIN = (import.meta.env.VITE_APP_URL || (typeof window !== "undefined" ? window.location.origin : "")).replace(/\/+$/, "")
export const QR_BASE_URL = `${QR_ORIGIN}/scan`

// Item photo upload limits
export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024 // 5MB
export const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"]
