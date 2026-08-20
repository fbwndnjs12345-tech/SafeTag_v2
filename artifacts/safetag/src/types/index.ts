import type { ItemCategory, ItemStatus } from "@/constants"

export type QrDesign = "basic" | "rounded" | "dots"

export interface Item {
  id: string
  name: string
  description: string
  category: ItemCategory
  brand?: string
  color?: string
  status: ItemStatus
  imageUrl?: string
  /** Secure random token encoded into this item's QR code. */
  qrToken: string
  /** Whether the QR code currently resolves to the item (can be deactivated). */
  qrActive: boolean
  /** QR visual design fixed when the item is created. */
  qrDesign: QrDesign
  createdAt: string
  updatedAt: string
  userId: string
}

export interface User {
  id: string
  name: string
  email: string
  avatarUrl?: string
  createdAt: string
}

export interface ActivityItem {
  id: string
  type: "scan" | "recovered" | "registered" | "lost"
  itemId: string
  itemName: string
  message: string
  createdAt: string
}

export interface DashboardStats {
  totalItems: number
  lostItems: number
  recoveredItems: number
  totalScans: number
}

/**
 * Safe subset of an item returned by the public QR scan lookup
 * (`get_public_item_by_qr_token`). Intentionally excludes owner_id, qr_token,
 * timestamps, and any other private/auth data — only what a finder is
 * allowed to see.
 */
export interface PublicItem {
  id: string
  name: string
  description: string
  category: ItemCategory
  status: ItemStatus
  imageUrl?: string
}

export type MessageSenderType = "finder" | "owner"

export interface Message {
  id: string
  senderType: MessageSenderType
  message: string
  createdAt: string
  readAt: string | null
}

export interface MessageConversation {
  conversationId: string
  itemId: string
  itemName: string
  latestMessage: string
  latestSenderType: MessageSenderType
  latestMessageAt: string
  unreadCount: number
}

export interface RegisterItemForm {
  name: string
  description?: string
  category: ItemCategory
  color?: string
  photo?: File
}
