import { supabase } from "@/lib/supabase"
import { compressImage, validateImageFile } from "@/lib/image"
import type { Item, PublicItem, QrDesign } from "@/types"
import type { ItemCategory, ItemStatus } from "@/constants"

const ITEM_IMAGES_BUCKET = "item-images"

interface ItemRow {
  id: string
  user_id: string
  name: string
  description: string | null
  category: string | null
  brand: string | null
  color: string | null
  status: string
  image_url: string | null
  qr_token: string
  qr_active: boolean
  qr_design: QrDesign
  created_at: string
  updated_at: string
}

interface ScanRow { id: string; item_id: string; location: string | null; latitude: number | null; longitude: number | null; accuracy: number | null; note: string | null; created_at: string }
interface NotificationRow { id: string; item_id: string | null; type: string; title: string; body: string | null; read: boolean; created_at: string }
export interface ItemQuota { itemCount: number; itemLimit: number }

function rowToItem(row: ItemRow): Item {
  return { id: row.id, name: row.name, description: row.description ?? "", category: (row.category ?? "other") as ItemCategory, brand: row.brand ?? undefined, color: row.color ?? undefined, status: row.status as ItemStatus, imageUrl: row.image_url ?? undefined, qrToken: row.qr_token, qrActive: row.qr_active, qrDesign: row.qr_design, createdAt: row.created_at, updatedAt: row.updated_at, userId: row.user_id }
}

export async function fetchItems(): Promise<Item[]> {
  const { data: authData } = await supabase.auth.getUser()
  const currentAuthUserId = authData.user?.id ?? null
  if (!currentAuthUserId) return []
  const { data, error } = await supabase.from("items").select("*").eq("user_id", currentAuthUserId).order("created_at", { ascending: false })
  if (error) throw new Error(error.message)
  return (data as ItemRow[]).map(rowToItem)
}

export async function fetchItemQuota(): Promise<ItemQuota> {
  const { data, error } = await supabase.rpc("get_my_item_quota")
  if (error) throw new Error(error.message)
  const row = Array.isArray(data) ? data[0] : data
  if (!row) throw new Error("물품 등록 한도 정보를 불러오지 못했습니다.")
  return { itemCount: Number(row.item_count ?? 0), itemLimit: Number(row.item_limit ?? 5) }
}

export async function fetchItem(id: string): Promise<Item> {
  const { data, error } = await supabase.from("items").select("*").eq("id", id).single()
  if (error) throw new Error(error.message)
  return rowToItem(data as ItemRow)
}

export interface CreateItemInput { userId: string; name: string; description?: string; category: ItemCategory; color?: string; photo?: File | null; qrDesign: QrDesign; onProgress?: (stage: "compressing" | "uploading" | "saving", percent: number) => void }

export async function createItem(input: CreateItemInput): Promise<Item> {
  const { userId, name, description, category, color, photo, qrDesign, onProgress } = input
  let imageUrl: string | undefined
  if (photo) {
    const validationError = validateImageFile(photo)
    if (validationError) throw new Error(validationError)
    onProgress?.("compressing", 10)
    const optimized = await compressImage(photo)
    onProgress?.("uploading", 40)
    const ext = optimized.type === "image/png" ? "png" : optimized.type === "image/webp" ? "webp" : "jpg"
    const path = `${userId}/${crypto.randomUUID()}.${ext}`
    const { error: uploadError } = await supabase.storage.from(ITEM_IMAGES_BUCKET).upload(path, optimized, { contentType: optimized.type, upsert: false })
    if (uploadError) throw new Error(`이미지 업로드에 실패했습니다: ${uploadError.message}`)
    onProgress?.("uploading", 80)
    imageUrl = supabase.storage.from(ITEM_IMAGES_BUCKET).getPublicUrl(path).data.publicUrl
  }
  onProgress?.("saving", 90)
  const { data: userData, error: userError } = await supabase.auth.getUser()
  if (userError || !userData?.user) throw new Error(userError?.message ?? "로그인이 필요합니다.")
  const { error: profileError } = await supabase.rpc("ensure_current_user_profile")
  if (profileError) throw new Error(profileError.message)
  const { data, error } = await supabase.rpc("create_item_with_limit", { p_name: name, p_description: description || "", p_category: category, p_color: color || "", p_image_url: imageUrl ?? null, p_qr_design: qrDesign })
  if (error) {
    if (error.message.startsWith("ITEM_LIMIT_REACHED:")) {
      const limit = error.message.split(":")[1] || "5"
      throw new Error(`물품 등록 한도에 도달했습니다. 현재 등록 가능한 물품은 최대 ${limit}개입니다.`)
    }
    throw new Error(error.message)
  }
  onProgress?.("saving", 100)
  return rowToItem(data as ItemRow)
}

export interface UpdateItemInput { id: string; name: string; description?: string; category: ItemCategory; brand?: string; color?: string; status: ItemStatus; photo?: File | null }

export async function updateItem(input: UpdateItemInput): Promise<Item> {
  const { id, name, description, category, brand, color, status, photo } = input
  const { data: authData, error: authError } = await supabase.auth.getUser()
  if (authError || !authData.user) throw new Error(authError?.message ?? "로그인이 필요합니다.")
  let imageUrl: string | undefined
  if (photo) {
    const validationError = validateImageFile(photo)
    if (validationError) throw new Error(validationError)
    const optimized = await compressImage(photo)
    const ext = optimized.type === "image/png" ? "png" : optimized.type === "image/webp" ? "webp" : "jpg"
    const path = `${authData.user.id}/${crypto.randomUUID()}.${ext}`
    const { error: uploadError } = await supabase.storage.from(ITEM_IMAGES_BUCKET).upload(path, optimized, { contentType: optimized.type, upsert: false })
    if (uploadError) throw new Error(`이미지 업로드에 실패했습니다: ${uploadError.message}`)
    imageUrl = supabase.storage.from(ITEM_IMAGES_BUCKET).getPublicUrl(path).data.publicUrl
  }
  const payload: Record<string, unknown> = { name, description: description || null, category, brand: brand || null, color: color || null, status, updated_at: new Date().toISOString() }
  if (imageUrl) payload.image_url = imageUrl
  const { data, error } = await supabase.from("items").update(payload).eq("id", id).select("*").single()
  if (error) throw new Error(error.message)
  return rowToItem(data as ItemRow)
}

interface PublicItemRow { id: string; name: string; description: string | null; category: string | null; status: string; image_url: string | null }
function rowToPublicItem(row: PublicItemRow): PublicItem { return { id: row.id, name: row.name, description: row.description ?? "", category: (row.category ?? "other") as ItemCategory, status: row.status as ItemStatus, imageUrl: row.image_url ?? undefined } }
export async function fetchPublicItemByQrToken(qrToken: string): Promise<PublicItem | null> { const { data, error } = await supabase.rpc("get_public_item_by_qr_token", { p_qr_token: qrToken }); if (error) throw new Error(error.message); const row = (data as PublicItemRow[] | null)?.[0]; return row ? rowToPublicItem(row) : null }
export async function deleteItem(id: string): Promise<void> { const { error } = await supabase.from("items").delete().eq("id", id); if (error) throw new Error(error.message) }
export async function updateItemStatus(id: string, status: ItemStatus): Promise<Item> { const { data, error } = await supabase.from("items").update({ status, updated_at: new Date().toISOString() }).eq("id", id).select("*").single(); if (error) throw new Error(error.message); return rowToItem(data as ItemRow) }
export async function regenerateQrToken(id: string): Promise<Item> { const { data, error } = await supabase.from("items").update({ qr_token: crypto.randomUUID(), qr_active: true, updated_at: new Date().toISOString() }).eq("id", id).select("*").single(); if (error) throw new Error(error.message); return rowToItem(data as ItemRow) }
export async function setQrActive(id: string, active: boolean): Promise<Item> { const { data, error } = await supabase.from("items").update({ qr_active: active, updated_at: new Date().toISOString() }).eq("id", id).select("*").single(); if (error) throw new Error(error.message); return rowToItem(data as ItemRow) }

export interface DashboardActivityItem { id: string; type: "scan" | "notification"; itemId: string | null; itemName: string; message: string; createdAt: string; latitude: number | null; longitude: number | null; accuracy: number | null }
function scanRowToActivity(row: ScanRow, itemName: string): DashboardActivityItem { return { id: `scan:${row.id}`, type: "scan", itemId: row.item_id, itemName, message: row.note?.trim() || "QR 코드가 스캔되었습니다.", createdAt: row.created_at, latitude: row.latitude, longitude: row.longitude, accuracy: row.accuracy } }
function notificationRowToActivity(row: NotificationRow, itemName: string): DashboardActivityItem { const message = row.type === "message" ? "새 메시지가 도착했습니다" : row.body?.trim() || row.title; return { id: `notification:${row.id}`, type: "notification", itemId: row.item_id, itemName, message, createdAt: row.created_at, latitude: null, longitude: null, accuracy: null } }

export async function fetchDashboardActivity(limit?: number): Promise<DashboardActivityItem[]> {
  const { data: authData, error: authError } = await supabase.auth.getUser()
  if (authError) throw new Error(authError.message)
  const currentUserId = authData.user?.id
  if (!currentUserId) return []

  const { data: itemsData, error: itemsError } = await supabase
    .from("items")
    .select("id, name")
    .eq("user_id", currentUserId)

  if (itemsError) throw new Error(itemsError.message)

  const items = itemsData ?? []
  const itemIds = items.map((item) => item.id)
  const itemNameById = new Map(items.map((item) => [item.id, item.name] as const))

  let notificationsQuery = supabase
    .from("notifications")
    .select("id, item_id, type, title, body, read, created_at")
    .eq("user_id", currentUserId)
    .order("created_at", { ascending: false })

  if (limit !== undefined) notificationsQuery = notificationsQuery.limit(limit)

  const notificationsResult = await notificationsQuery
  if (notificationsResult.error) throw new Error(notificationsResult.error.message)

  let scans: ScanRow[] = []
  if (itemIds.length > 0) {
    let scansQuery = supabase
      .from("scans")
      .select("id, item_id, location, latitude, longitude, accuracy, note, created_at")
      .in("item_id", itemIds)
      .order("created_at", { ascending: false })

    if (limit !== undefined) scansQuery = scansQuery.limit(limit)
    const scansResult = await scansQuery
    if (scansResult.error) throw new Error(scansResult.error.message)
    scans = scansResult.data ?? []
  }

  const notifications = notificationsResult.data ?? []
  const activity = [
    ...scans.map((row) => scanRowToActivity(row, itemNameById.get(row.item_id) ?? "등록된 물건")),
    ...((notifications as NotificationRow[]).map((row) => notificationRowToActivity(row, row.item_id ? itemNameById.get(row.item_id) ?? "등록된 물건" : "알림"))),
  ]

  const sortedActivity = activity.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  return limit === undefined ? sortedActivity : sortedActivity.slice(0, limit)
}
