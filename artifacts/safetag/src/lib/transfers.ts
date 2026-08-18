import { supabase } from "@/lib/supabase"

export type TransferStatus = "pending" | "accepted" | "rejected" | "cancelled"

export interface ItemTransferRequest {
  id: string
  itemId: string
  itemName: string
  fromUserId: string
  fromName: string
  fromEmail: string
  toUserId: string
  toName: string
  toEmail: string
  status: TransferStatus
  createdAt: string
  respondedAt: string | null
}

interface TransferRow {
  id: string
  item_id: string
  item_name: string
  from_user_id: string
  from_name: string | null
  from_email: string
  to_user_id: string
  to_name: string | null
  to_email: string
  status: TransferStatus
  created_at: string
  responded_at: string | null
}

function toTransfer(row: TransferRow): ItemTransferRequest {
  return {
    id: row.id,
    itemId: row.item_id,
    itemName: row.item_name,
    fromUserId: row.from_user_id,
    fromName: row.from_name ?? row.from_email,
    fromEmail: row.from_email,
    toUserId: row.to_user_id,
    toName: row.to_name ?? row.to_email,
    toEmail: row.to_email,
    status: row.status,
    createdAt: row.created_at,
    respondedAt: row.responded_at,
  }
}

const TRANSFER_SELECT = `id,item_id,item_name,from_user_id,from_name,from_email,to_user_id,to_name,to_email,status,created_at,responded_at`

export async function fetchMyItemTransfers(): Promise<ItemTransferRequest[]> {
  const { data, error } = await supabase.rpc("get_my_item_transfer_requests")
  if (error) throw new Error("물품 양도 요청을 불러오지 못했습니다.")
  return ((data ?? []) as TransferRow[]).map(toTransfer)
}

export async function requestItemTransfer(itemId: string, recipientEmail: string): Promise<void> {
  const email = recipientEmail.trim().toLowerCase()
  if (!email) throw new Error("양도받을 사용자의 이메일을 입력해주세요.")
  const { error } = await supabase.rpc("request_item_transfer", {
    p_item_id: itemId,
    p_recipient_email: email,
  })
  if (error) throw new Error(error.message)
}

export async function respondItemTransfer(requestId: string, accept: boolean): Promise<void> {
  const { error } = await supabase.rpc("respond_item_transfer", {
    p_request_id: requestId,
    p_accept: accept,
  })
  if (error) throw new Error(error.message)
}

export async function cancelItemTransfer(requestId: string): Promise<void> {
  const { error } = await supabase.rpc("cancel_item_transfer", { p_request_id: requestId })
  if (error) throw new Error(error.message)
}
