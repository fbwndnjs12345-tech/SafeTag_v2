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
  return ((data ?? []) as Array<{ item_id: string; user_id: string; created_at: string; users: { full_name: string | null; email: string } }>).map((row) => ({ itemId: row.item_id, userId: row.user_id, name: row.users.full_name ?? row.users.email, email: row.users.email, createdAt: row.created_at }))
}

export async function removeItemMember(itemId: string, memberId: string) {
  const { error } = await supabase.rpc("remove_item_member", { p_item_id: itemId, p_member_id: memberId })
  if (error) throw new Error(error.message)
}
