import { supabase } from "./supabase";
import type { OwnerConversation, OwnerItem, OwnerMessage, OwnerNotification } from "../types";

export async function fetchOwnerItems(): Promise<OwnerItem[]> {
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) throw new Error("로그인이 필요합니다.");
  const { data, error } = await supabase.from("items")
    .select("id,name,description,category,status,image_url,qr_active,created_at")
    .eq("user_id", user.id).order("created_at", { ascending: false });
  if (error) throw new Error("물건 목록을 불러오지 못했습니다.");
  return (data ?? []).map((row) => ({
    id: row.id, name: row.name, description: row.description ?? "",
    category: row.category ?? "기타", status: row.status,
    imageUrl: row.image_url, qrActive: Boolean(row.qr_active), createdAt: row.created_at
  }));
}

export async function fetchOwnerConversations(): Promise<OwnerConversation[]> {
  const { data, error } = await supabase.rpc("get_owner_message_conversations");
  if (error) throw new Error("메시지 목록을 불러오지 못했습니다.");
  return (data ?? []).map((row: any) => ({
    conversationId: row.conversation_id, itemId: row.item_id, itemName: row.item_name,
    latestMessage: row.latest_message, latestSenderType: row.latest_sender_type,
    latestMessageAt: row.latest_message_at, unreadCount: Number(row.unread_count ?? 0)
  }));
}

export async function fetchOwnerMessages(conversationId: string): Promise<OwnerMessage[]> {
  const { data, error } = await supabase.rpc("get_owner_messages", { p_conversation_id: conversationId });
  if (error) throw new Error("대화 내용을 불러오지 못했습니다.");
  return (data ?? []).map((row: any) => ({
    id: row.id, senderType: row.sender_type, message: row.message,
    createdAt: row.created_at, readAt: row.read_at ?? null
  }));
}

export async function sendOwnerMessage(conversationId: string, message: string): Promise<void> {
  const trimmed = message.trim();
  if (!trimmed || trimmed.length > 1000) throw new Error("메시지는 1~1,000자로 입력해주세요.");
  const { error } = await supabase.rpc("send_owner_message", {
    p_conversation_id: conversationId, p_message: trimmed
  });
  if (error) throw new Error("메시지를 보내지 못했습니다.");
}

export async function markConversationRead(conversationId: string): Promise<void> {
  const { error } = await supabase.rpc("mark_owner_conversation_read", { p_conversation_id: conversationId });
  if (error) throw new Error("읽음 상태를 저장하지 못했습니다.");
}

export async function fetchOwnerNotifications(): Promise<OwnerNotification[]> {
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) throw new Error("로그인이 필요합니다.");
  const { data, error } = await supabase.from("notifications")
    .select("id,item_id,type,title,body,read,created_at,action_url")
    .eq("user_id", user.id).order("created_at", { ascending: false }).limit(50);
  if (error) throw new Error("알림을 불러오지 못했습니다.");
  return (data ?? []) as OwnerNotification[];
}

export async function updateOwnerItemStatus(itemId: string, status: "active" | "lost" | "recovered"): Promise<void> {
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) throw new Error("로그인이 필요합니다.");
  const { error } = await supabase.from("items").update({ status, updated_at: new Date().toISOString() }).eq("id", itemId).eq("user_id", user.id);
  if (error) throw new Error("물건 상태를 변경하지 못했습니다.");
  const { data: updated } = await supabase.from("items").select("id").eq("id", itemId).eq("user_id", user.id).maybeSingle();
  if (!updated) throw new Error("수정할 물건을 찾을 수 없거나 권한이 없습니다.");
}
export async function updateOwnerQrState(itemId: string, active: boolean): Promise<void> {
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) throw new Error("로그인이 필요합니다.");
  const { error } = await supabase.from("items").update({ qr_active: active, updated_at: new Date().toISOString() }).eq("id", itemId).eq("user_id", user.id);
  if (error) throw new Error("QR 상태를 변경하지 못했습니다.");
  const { data: updated } = await supabase.from("items").select("id").eq("id", itemId).eq("user_id", user.id).maybeSingle();
  if (!updated) throw new Error("수정할 물건을 찾을 수 없거나 권한이 없습니다.");
}

export async function updateOwnerItemDetails(
  itemId: string,
  values: { name: string; category: string; description: string; photo?: { uri: string; mimeType?: string | null; fileSize?: number | null } | null }
): Promise<void> {
  const name = values.name.trim();
  const category = values.category.trim();
  const description = values.description.trim();
  if (!name || name.length > 80) throw new Error("물건 이름은 1~80자로 입력해주세요.");
  if (!category || category.length > 40) throw new Error("분류는 1~40자로 입력해주세요.");
  if (description.length > 500) throw new Error("설명은 500자 이하로 입력해주세요.");
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) throw new Error("로그인이 필요합니다.");
  const { data: current, error: currentError } = await supabase.from("items")
    .select("image_url").eq("id", itemId).eq("user_id", user.id).maybeSingle();
  if (currentError || !current) throw new Error("수정할 물건을 찾을 수 없거나 권한이 없습니다.");

  let uploadedPath: string | null = null;
  let imageUrl: string | null = null;
  if (values.photo) {
    const mimeType = values.photo.mimeType ?? "image/jpeg";
    if (!["image/jpeg", "image/png", "image/webp"].includes(mimeType)) throw new Error("JPG, PNG, WEBP 형식의 이미지만 등록할 수 있습니다.");
    if (values.photo.fileSize && values.photo.fileSize > 5 * 1024 * 1024) throw new Error("사진은 5MB 이하만 등록할 수 있습니다.");
    const response = await fetch(values.photo.uri);
    if (!response.ok) throw new Error("선택한 사진을 읽지 못했습니다.");
    const bytes = await response.arrayBuffer();
    if (bytes.byteLength === 0 || bytes.byteLength > 5 * 1024 * 1024) throw new Error("사진은 1 byte 이상 5MB 이하만 등록할 수 있습니다.");
    const extension = mimeType === "image/png" ? "png" : mimeType === "image/webp" ? "webp" : "jpg";
    uploadedPath = `${user.id}/${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${extension}`;
    const { error: uploadError } = await supabase.storage.from("item-images")
      .upload(uploadedPath, bytes, { contentType: mimeType, upsert: false });
    if (uploadError) throw new Error("사진 업로드에 실패했습니다. 저장소 권한과 네트워크를 확인해주세요.");
    imageUrl = supabase.storage.from("item-images").getPublicUrl(uploadedPath).data.publicUrl;
  }

  const payload: Record<string, unknown> = {
    name, category, description: description || null, updated_at: new Date().toISOString()
  };
  if (imageUrl) payload.image_url = imageUrl;
  const { data, error } = await supabase.from("items").update(payload)
    .eq("id", itemId).eq("user_id", user.id).select("id").maybeSingle();
  if (error || !data) {
    if (uploadedPath) await supabase.storage.from("item-images").remove([uploadedPath]);
    throw new Error("물건 정보를 저장하지 못했습니다. 권한과 네트워크를 확인해주세요.");
  }

  if (uploadedPath && current.image_url) {
    try {
      const url = new URL(current.image_url);
      const prefix = "/storage/v1/object/public/item-images/";
      if (url.pathname.startsWith(prefix)) {
        const oldPath = decodeURIComponent(url.pathname.slice(prefix.length));
        if (oldPath.startsWith(`${user.id}/`) && oldPath !== uploadedPath) {
          await supabase.storage.from("item-images").remove([oldPath]);
        }
      }
    } catch {
      // Keep legacy or externally hosted images untouched.
    }
  }
}

export async function markOwnerNotificationRead(notificationId: string): Promise<void> {
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) throw new Error("로그인이 필요합니다.");
  const { data, error } = await supabase.from("notifications").update({ read: true })
    .eq("id", notificationId).eq("user_id", user.id).select("id").maybeSingle();
  if (error) throw new Error("알림 읽음 상태를 저장하지 못했습니다.");
  if (!data) throw new Error("알림을 찾을 수 없거나 권한이 없습니다.");
}
export async function markAllOwnerNotificationsRead(): Promise<void> {
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) throw new Error("로그인이 필요합니다.");
  const { error } = await supabase.from("notifications").update({ read: true })
    .eq("user_id", user.id).eq("read", false);
  if (error) throw new Error("알림을 모두 읽음 처리하지 못했습니다.");
}
export async function deleteOwnerItem(itemId: string): Promise<void> {
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) throw new Error("로그인이 필요합니다.");
  const { data, error } = await supabase.from("items").delete()
    .eq("id", itemId).eq("user_id", user.id).select("id").maybeSingle();
  if (error) throw new Error("물건을 삭제하지 못했습니다.");
  if (!data) throw new Error("삭제할 물건을 찾을 수 없거나 권한이 없습니다.");
}

export async function updateOwnerItemPhoto(
  itemId: string,
  photo: { uri: string; mimeType?: string | null; fileSize?: number | null }
): Promise<string> {
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) throw new Error("로그인이 필요합니다.");
  const allowed = new Set(["image/jpeg", "image/png", "image/webp"]);
  const mimeType = photo.mimeType ?? "image/jpeg";
  if (!allowed.has(mimeType)) throw new Error("JPG, PNG, WEBP 형식의 이미지만 등록할 수 있습니다.");
  if (photo.fileSize && photo.fileSize > 5 * 1024 * 1024) throw new Error("사진은 5MB 이하만 등록할 수 있습니다.");
  const { data: current, error: currentError } = await supabase.from("items")
    .select("image_url").eq("id", itemId).eq("user_id", user.id).maybeSingle();
  if (currentError) throw new Error("물건 정보를 확인하지 못했습니다.");
  if (!current) throw new Error("수정할 물건을 찾을 수 없거나 권한이 없습니다.");
  const response = await fetch(photo.uri);
  if (!response.ok) throw new Error("선택한 사진을 읽지 못했습니다.");
  const bytes = await response.arrayBuffer();
  if (bytes.byteLength === 0 || bytes.byteLength > 5 * 1024 * 1024) throw new Error("사진은 1 byte 이상 5MB 이하만 등록할 수 있습니다.");
  const extension = mimeType === "image/png" ? "png" : mimeType === "image/webp" ? "webp" : "jpg";
  const path = `${user.id}/${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${extension}`;
  const { error: uploadError } = await supabase.storage.from("item-images")
    .upload(path, bytes, { contentType: mimeType, upsert: false });
  if (uploadError) throw new Error("사진 업로드에 실패했습니다. 저장소 권한과 네트워크를 확인해주세요.");
  const imageUrl = supabase.storage.from("item-images").getPublicUrl(path).data.publicUrl;
  const { data: updated, error: updateError } = await supabase.from("items")
    .update({ image_url: imageUrl, updated_at: new Date().toISOString() })
    .eq("id", itemId).eq("user_id", user.id).select("id").maybeSingle();
  if (updateError || !updated) {
    await supabase.storage.from("item-images").remove([path]);
    throw new Error("사진을 물건에 연결하지 못했습니다.");
  }
  const previousUrl = current.image_url;
  if (previousUrl) {
    try {
      const url = new URL(previousUrl);
      const prefix = "/storage/v1/object/public/item-images/";
      if (url.pathname.startsWith(prefix)) {
        const oldPath = decodeURIComponent(url.pathname.slice(prefix.length));
        if (oldPath.startsWith(`${user.id}/`) && oldPath !== path) {
          await supabase.storage.from("item-images").remove([oldPath]);
        }
      }
    } catch {
      // Ignore malformed or externally hosted legacy image URLs.
    }
  }
  return imageUrl;
}
