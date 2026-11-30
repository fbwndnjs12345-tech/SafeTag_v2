import { supabase } from "@/lib/supabase"
import type { Message, MessageConversation, MessageSenderType } from "@/types"

export const MAX_MESSAGE_LENGTH = 1000
const FINDER_CONVERSATION_STORAGE_PREFIX = "safetag:finder-conversation:"

interface MessageRow {
  id: string
  sender_type: MessageSenderType
  message: string
  created_at: string
  read_at?: string | null
}

interface ConversationRow {
  conversation_id: string
  item_id: string
  item_name: string
  latest_message: string
  latest_sender_type: MessageSenderType
  latest_message_at: string
  unread_count: number
}

function rowToMessage(row: MessageRow): Message {
  return {
    id: row.id,
    senderType: row.sender_type,
    message: row.message,
    createdAt: row.created_at,
    readAt: row.read_at ?? null,
  }
}

function validateMessage(message: string): string {
  const trimmed = message.trim()
  if (!trimmed) throw new Error("메시지를 입력해주세요.")
  if (trimmed.length > MAX_MESSAGE_LENGTH) {
    throw new Error(`메시지는 ${MAX_MESSAGE_LENGTH}자 이내로 입력해주세요.`)
  }
  return trimmed
}

function publicRpcError(): Error {
  return new Error("메시지를 불러오지 못했습니다. 잠시 후 다시 시도해주세요.")
}

function isUuid(value: string | null | undefined): value is string {
  return !!value && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)
}

function finderConversationStorageKey(qrToken: string) {
  return `${FINDER_CONVERSATION_STORAGE_PREFIX}${qrToken}`
}

export function getStoredFinderConversationToken(qrToken: string): string | null {
  try {
    const token = window.localStorage.getItem(finderConversationStorageKey(qrToken))
    if (isUuid(token)) return token
    if (token) window.localStorage.removeItem(finderConversationStorageKey(qrToken))
  } catch {
    // The in-memory token returned by the start RPC still keeps the current
    // page usable when browser storage is unavailable.
  }
  return null
}

export function storeFinderConversationToken(qrToken: string, token: string) {
  try {
    window.localStorage.setItem(finderConversationStorageKey(qrToken), token)
  } catch {
    // Normal browsers use localStorage; storage failures should not crash the
    // contact page or reveal any database details.
  }
}

export interface FinderScanLocation {
  latitude: number | null
  longitude: number | null
  accuracy: number | null
}

export async function startFinderConversation(
  qrToken: string,
  location: FinderScanLocation = { latitude: null, longitude: null, accuracy: null },
): Promise<string> {
  if (!isUuid(qrToken)) throw new Error("유효하지 않은 QR 코드입니다.")

  const { data, error } = await supabase.rpc("start_finder_conversation", {
    p_qr_token: qrToken,
    p_latitude: location.latitude,
    p_longitude: location.longitude,
    p_accuracy: location.accuracy,
  })

  if (error) throw new Error("대화를 시작하지 못했습니다. QR 코드를 다시 확인해주세요.")
  const token = (data as Array<{ conversation_token: string }> | null)?.[0]?.conversation_token
  if (!isUuid(token)) throw new Error("대화를 시작하지 못했습니다. QR 코드를 다시 확인해주세요.")
  return token
}

export async function updateFinderScanLocation(
  qrToken: string,
  conversationToken: string,
  location: { latitude: number; longitude: number; accuracy: number | null },
): Promise<void> {
  if (!isUuid(qrToken) || !isUuid(conversationToken)) throw new Error("유효하지 않은 스캔 정보입니다.")

  const { error } = await supabase.rpc("update_finder_scan_location", {
    p_qr_token: qrToken,
    p_conversation_token: conversationToken,
    p_latitude: location.latitude,
    p_longitude: location.longitude,
    p_accuracy: location.accuracy,
  })

  if (error) throw new Error("스캔 위치를 저장하지 못했습니다.")
}

export async function markFinderScanLocationUnavailable(qrToken: string, conversationToken: string): Promise<void> {
  if (!isUuid(qrToken) || !isUuid(conversationToken)) return
  await supabase.rpc("mark_finder_scan_location_unavailable", {
    p_qr_token: qrToken,
    p_conversation_token: conversationToken,
  })
}

export async function fetchPublicMessagesByConversation(
  qrToken: string,
  conversationToken: string,
): Promise<Message[]> {
  if (!isUuid(qrToken) || !isUuid(conversationToken)) throw publicRpcError()

  const { data, error } = await supabase.rpc("get_public_messages_by_conversation", {
    p_qr_token: qrToken,
    p_conversation_token: conversationToken,
  })

  if (error) throw publicRpcError()
  return ((data ?? []) as MessageRow[]).map(rowToMessage)
}

export async function sendFinderMessage(
  qrToken: string,
  conversationToken: string,
  message: string,
): Promise<Message> {
  const trimmed = validateMessage(message)
  const { data, error } = await supabase.rpc("send_finder_message", {
    p_qr_token: qrToken,
    p_conversation_token: conversationToken,
    p_message: trimmed,
  })

  if (error) { const detail = [error.message, error.details, error.hint].filter(Boolean).join(" "); if (detail.includes("CONVERSATION_BLOCKED")) throw new Error("CONVERSATION_BLOCKED: 소유자에 의해 대화가 종료되었습니다."); throw new Error("메시지를 보내지 못했습니다. 잠시 후 다시 시도해주세요.") }
  const row = (data as MessageRow[] | null)?.[0]
  if (!row) throw publicRpcError()
  return rowToMessage(row)
}

export async function fetchOwnerMessageConversations(): Promise<MessageConversation[]> {
  const { data, error } = await supabase.rpc("get_owner_message_conversations")
  if (error) throw new Error("메시지 목록을 불러오지 못했습니다. 잠시 후 다시 시도해주세요.")

  return ((data ?? []) as ConversationRow[]).map((row) => ({
    conversationId: row.conversation_id,
    itemId: row.item_id,
    itemName: row.item_name,
    latestMessage: row.latest_message,
    latestSenderType: row.latest_sender_type,
    latestMessageAt: row.latest_message_at,
    unreadCount: Number(row.unread_count ?? 0),
  }))
}

export async function fetchOwnerMessages(conversationId: string): Promise<Message[]> {
  if (!isUuid(conversationId)) throw new Error("대화를 불러오지 못했습니다. 잠시 후 다시 시도해주세요.")
  const { data, error } = await supabase.rpc("get_owner_messages", {
    p_conversation_id: conversationId,
  })

  if (error) throw new Error("대화 내용을 불러오지 못했습니다. 잠시 후 다시 시도해주세요.")
  return ((data ?? []) as MessageRow[]).map(rowToMessage)
}

export async function markOwnerMessageRead(messageId: string): Promise<boolean> {
  if (!isUuid(messageId)) return false
  const { data, error } = await supabase.rpc("mark_owner_message_read", { p_message_id: messageId })
  if (error) throw new Error("메시지 읽음 상태를 저장하지 못했습니다.")
  return Boolean(data)
}

export async function markOwnerConversationRead(conversationId: string): Promise<number> {
  if (!isUuid(conversationId)) return 0
  const { data, error } = await supabase.rpc("mark_owner_conversation_read", { p_conversation_id: conversationId })
  if (error) throw new Error("메시지 읽음 상태를 저장하지 못했습니다.")
  return Number(data ?? 0)
}

export async function markAllOwnerMessagesRead(): Promise<number> {
  const { data, error } = await supabase.rpc("mark_all_owner_messages_read")
  if (error) throw new Error("메시지 읽음 상태를 저장하지 못했습니다.")
  return Number(data ?? 0)
}

export async function sendOwnerMessage(conversationId: string, message: string): Promise<Message> {
  const trimmed = validateMessage(message)
  const { data, error } = await supabase.rpc("send_owner_message", {
    p_conversation_id: conversationId,
    p_message: trimmed,
  })

  if (error) throw new Error("메시지를 보내지 못했습니다. 잠시 후 다시 시도해주세요.")
  const row = (data as MessageRow[] | null)?.[0]
  if (!row) throw new Error("메시지를 보내지 못했습니다. 잠시 후 다시 시도해주세요.")
  return rowToMessage(row)
}
