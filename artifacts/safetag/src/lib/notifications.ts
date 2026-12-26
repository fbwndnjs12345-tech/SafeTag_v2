import { supabase } from "@/lib/supabase"

const MESSAGE_NOTIFICATION_TITLE = "새 메시지가 도착했습니다"
const MESSAGE_NOTIFICATION_BODY = "새 메시지를 확인해보세요."

export interface Notification {
  id: string
  itemId: string | null
  conversationId: string | null
  type: string
  title: string
  body: string | null
  read: boolean
  createdAt: string
  actionUrl: string | null
}

interface NotificationRow {
  id: string
  item_id: string | null
  scan_id: string | null
  type: string
  title: string
  body: string | null
  read: boolean
  created_at: string
  action_url: string | null
}

function normalizeNotificationText(value: string): string {
  return value
    .replace(/\\+n|\/n/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

async function getCurrentUserId(): Promise<string | null> {
  // Read the cached session instead of making a network request for every
  // notification operation. RLS remains the authoritative access control.
  const { data, error } = await supabase.auth.getSession()
  if (error) throw new Error(error.message)
  return data.session?.user.id ?? null
}

export function getNotificationDisplayTitle(notification: Pick<Notification, "type" | "title">): string {
  if (notification.type === "message") return MESSAGE_NOTIFICATION_TITLE
  return normalizeNotificationText(notification.title)
}

export function getNotificationDisplayBody(notification: Pick<Notification, "type" | "body">): string | null {
  if (notification.type === "message") return MESSAGE_NOTIFICATION_BODY
  if (!notification.body) return null
  const normalized = normalizeNotificationText(notification.body)
  return normalized || null
}

export async function fetchNotifications(): Promise<Notification[]> {
  const userId = await getCurrentUserId()
  if (!userId) return []

  const { data, error } = await supabase
    .from("notifications")
    .select("id, item_id, scan_id, type, title, body, read, created_at, action_url")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })

  if (error) throw new Error(error.message)

  return ((data ?? []) as NotificationRow[]).map((row) => ({
    id: row.id,
    itemId: row.item_id,
    conversationId: row.scan_id,
    type: row.type,
    title: getNotificationDisplayTitle(row),
    body: getNotificationDisplayBody(row),
    read: row.read,
    createdAt: row.created_at,
    actionUrl: row.action_url ?? null,
  }))
}

export async function markNotificationAsRead(notificationId: string): Promise<void> {
  const userId = await getCurrentUserId()
  if (!userId) return

  const { error } = await supabase
    .from("notifications")
    .update({ read: true })
    .eq("id", notificationId)
    .eq("user_id", userId)

  if (error) throw new Error(error.message)
}

export async function markAllNotificationsAsRead(): Promise<void> {
  const userId = await getCurrentUserId()
  if (!userId) return

  const { error } = await supabase
    .from("notifications")
    .update({ read: true })
    .eq("user_id", userId)
    .eq("read", false)

  if (error) throw new Error(error.message)
}
