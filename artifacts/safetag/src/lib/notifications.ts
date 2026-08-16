import { supabase } from "@/lib/supabase"

const MESSAGE_NOTIFICATION_TITLE = "새 메시지가 도착했습니다"
const MESSAGE_NOTIFICATION_BODY = "새 메시지를 확인해보세요."

export interface Notification {
  id: string
  itemId: string | null
  type: string
  title: string
  body: string | null
  read: boolean
  createdAt: string
}

interface NotificationRow {
  id: string
  item_id: string | null
  type: string
  title: string
  body: string | null
  read: boolean
  created_at: string
}

function normalizeNotificationText(value: string): string {
  return value
    .replace(/\\+n|\/n/g, " ")
    .replace(/\s+/g, " ")
    .trim()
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
  const { data, error } = await supabase
    .from("notifications")
    .select("id, item_id, type, title, body, read, created_at")
    .order("created_at", { ascending: false })

  if (error) throw new Error(error.message)

  return ((data ?? []) as NotificationRow[]).map((row) => ({
    id: row.id,
    itemId: row.item_id,
    type: row.type,
    title: getNotificationDisplayTitle(row),
    body: getNotificationDisplayBody(row),
    read: row.read,
    createdAt: row.created_at,
  }))
}

export async function markNotificationAsRead(notificationId: string): Promise<void> {
  const { error } = await supabase
    .from("notifications")
    .update({ read: true })
    .eq("id", notificationId)

  if (error) throw new Error(error.message)
}

export async function markAllNotificationsAsRead(): Promise<void> {
  const { error } = await supabase
    .from("notifications")
    .update({ read: true })
    .eq("read", false)

  if (error) throw new Error(error.message)
}
