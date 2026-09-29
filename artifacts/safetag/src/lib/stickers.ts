import { supabase } from "@/lib/supabase"
import type { Item } from "@/types"

export type QrStickerStatus = "available" | "reserved" | "delivered" | "registered" | "retired" | null

export async function fetchQrStickerStatus(qrToken: string): Promise<QrStickerStatus> {
  const { data, error } = await supabase.rpc("get_public_qr_sticker_status", { p_qr_token: qrToken })
  if (error) throw new Error(error.message)
  return (data ?? null) as QrStickerStatus
}

export interface RegisterItemWithStickerInput {
  qrToken: string
  name: string
  description?: string
  category: string
  color?: string
  imageUrl?: string | null
}

export async function registerItemWithSticker(input: RegisterItemWithStickerInput): Promise<Item> {
  const { data, error } = await supabase.rpc("register_item_with_sticker", {
    p_qr_token: input.qrToken,
    p_name: input.name,
    p_description: input.description ?? "",
    p_category: input.category,
    p_color: input.color ?? "",
    p_image_url: input.imageUrl ?? null,
  })
  if (error) {
    if (error.message.includes("QR_STICKER_NOT_FOUND")) throw new Error("유효한 SafeTag QR 스티커가 아닙니다.")
    if (error.message.includes("QR_STICKER_ALREADY_REGISTERED")) throw new Error("이미 다른 물건에 등록된 QR 스티커입니다.")
    if (error.message.includes("QR_STICKER_NOT_DELIVERED")) throw new Error("구매 후 배송 처리된 SafeTag QR 스티커만 등록할 수 있습니다.")
    if (error.message.includes("QR_STICKER_NOT_ASSIGNED_TO_USER")) throw new Error("이 SafeTag QR 스티커는 현재 계정에 배송된 스티커가 아닙니다.")
    if (error.message.includes("QR_STICKER_REQUIRED")) throw new Error("QR 스티커를 먼저 스캔해주세요.")
    if (error.message.startsWith("ITEM_LIMIT_REACHED:")) {
      const limit = error.message.split(":")[1] || "5"
      throw new Error(`물품 등록 한도에 도달했습니다. 현재 등록 가능한 물품은 최대 ${limit}개입니다.`)
    }
    throw new Error(error.message)
  }
  return data as Item
}
