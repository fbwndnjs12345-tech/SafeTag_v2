import { supabase } from "@/lib/supabase"

export type ShareStatus = "pending" | "accepted" | "rejected" | "cancelled"

export interface ItemShareRequest {
  id: string
  itemId: string
  itemName: string
  fromUserId: string
  fromName: string
  fromEmail: string
  toUserId: string
  toName: string
  toEmail: string
  status: ShareStatus
  createdAt: string
  respondedAt: string | null
}

export interface ItemMember {
  itemId: string
  userId: string
  name: string
  email: string
  createdAt: string
}

export interface SharedItem {
  id: string
  name: string
  description: string
  category: string
  brand?: string
  color?: string
  status: string
  imageUrl?: string
  qrToken: string
  qrActive: boolean
  qrDesign: "basic" | "rounded" | "dots"
  createdAt: string
  updatedAt: string
  userId: string
  ownerName: string
  ownerEmail: string
}

interface ShareRequestRow {
  id: string; item_id: string; item_name: string; from_user_id: string; from_name: string | null; from_email: string; to_user_id: string; to_name: string | null; to_email: string; status: ShareStatus; created_at: string; responded_at: string | null
}

function toRequest(row: ShareRequestRow): ItemShareRequest {
  return { id: row.id, itemId: row.item_id, itemName: row.item_name, fromUserId: row.from_user_id, fromName: row.from_name ?? row.from_email, fromEmail: row.from_email, toUserId: row.to_user_id, toName: row.to_name ?? row.to_email, toEmail: row.to_email, status: row.status, createdAt: row.created_at, respondedAt: row.responded_at }
}

export async function fetchMyItemShareRequests(): Promise<ItemShareRequest[]> {
  const { data, error } = await supabase.rpc("get_my_item_share_requests")
  if (error) throw new Error(error.message)
  return ((data ?? []) as ShareRequestRow[]).map(toRequest)
}

export async function requestItemShare(itemId: string, recipientEmail: string) {
  const { error } = await supabase.rpc("request_item_share", { p_item_id: itemId, p_recipient_email: recipientEmail.trim().toLowerCase() })
  if (error) throw new Error(error.message)
}

export async function respondItemShare(requestId: string, accept: boolean) {
  const { error } = await supabase.rpc("respond_item_share", { p_request_id: requestId, p_accept: accept })
  if (error) throw new Error(error.message)
}

export async function cancelItemShare(requestId: string) {
  const { error } = await supabase.rpc("cancel_item_share", { p_request_id: requestId })
  if (error) throw new Error(error.message)
}

export async function fetchItemMembers(itemId: string): Promise<ItemMember[]> {
  const { data, error } = await supabase.from("item_members").select("item_id,user_id,created_at,users!inner(full_name,email)").eq("item_id", itemId).order("created_at", { ascending: true })
  if (error) throw new Error(error.message)
  return ((data ?? []) as unknown as Array<{ item_id: string; user_id: string; created_at: string; users: { full_name: string | null; email: string } | { full_name: string | null; email: string }[] }>).map((row) => {
    const user = Array.isArray(row.users) ? row.users[0] : row.users
    const email = user?.email ?? ""
    return { itemId: row.item_id, userId: row.user_id, name: user?.full_name ?? email, email, createdAt: row.created_at }
  })
}

export async function fetchMySharedItems(): Promise<SharedItem[]> {
  const { data, error } = await supabase.rpc("get_my_shared_items")
  if (error) throw new Error(error.message)
  return ((data ?? []) as Array<{
    id: string; name: string; description: string | null; category: string | null; brand: string | null; color: string | null; status: string; image_url: string | null; qr_token: string; qr_active: boolean; qr_design: "basic" | "rounded" | "dots" | null; created_at: string; updated_at: string; user_id: string; owner_name: string | null; owner_email: string
  }>).map((row) => ({
    id: row.id,
    name: row.name,
    description: row.description ?? "",
    category: row.category ?? "other",
    brand: row.brand ?? undefined,
    color: row.color ?? undefined,
    status: row.status,
    imageUrl: row.image_url ?? undefined,
    qrToken: row.qr_token,
    qrActive: row.qr_active,
    qrDesign: row.qr_design ?? "basic",
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    userId: row.user_id,
    ownerName: row.owner_name ?? row.owner_email,
    ownerEmail: row.owner_email,
  }))
}

export async function removeItemMember(itemId: string, memberId: string) {
  const { error } = await supabase.rpc("remove_item_member", { p_item_id: itemId, p_member_id: memberId })
  if (error) throw new Error(error.message)
}
