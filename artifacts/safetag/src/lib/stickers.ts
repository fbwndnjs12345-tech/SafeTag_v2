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

export interface ClaimPhysicalQrInput {
  code: string
  name: string
  description?: string
  category: string
  brand?: string
  color?: string
  imageUrl?: string | null
}

function normalizePhysicalQrCode(code: string): string {
  const trimmed = code.trim()
  return /^ST-/i.test(trimmed) ? trimmed.toUpperCase() : trimmed
}

export async function resolvePhysicalQrCode(code: string): Promise<{ qrToken: string; status: string; serialCode?: string } | null> {
  const { data, error } = await supabase.rpc("get_public_qr_sticker_by_code", { p_code: normalizePhysicalQrCode(code) })
  if (error) throw new Error("QR 태그 정보를 확인하지 못했습니다. 잠시 후 다시 시도해주세요.")
  if (!data) return null
  const row = data as { qr_token?: string; status?: string; serial_code?: string }
  if (!row.qr_token || !row.status) return null
  return { qrToken: row.qr_token, status: row.status, serialCode: row.serial_code }
}

export async function claimPhysicalQrSticker(input: ClaimPhysicalQrInput): Promise<Item> {
  const { data, error } = await supabase.rpc("claim_physical_qr_sticker", {
    p_code: normalizePhysicalQrCode(input.code),
    p_name: input.name.trim(),
    p_description: input.description ?? "",
    p_category: input.category,
    p_brand: input.brand ?? "",
    p_color: input.color ?? "",
    p_image_url: input.imageUrl ?? null,
  })
  if (error) {
    const message = error.message ?? ""
    if (message.includes("QR_STICKER_NOT_FOUND")) throw new Error("등록되지 않은 QR 코드입니다. 코드를 다시 확인해주세요.")
    if (message.includes("QR_STICKER_ALREADY_REGISTERED")) throw new Error("이미 다른 소지품에 연결된 QR 태그입니다.")
    if (message.includes("QR_STICKER_ASSIGNED_TO_OTHER_USER")) throw new Error("다른 계정에 배송된 QR 태그입니다. 구매 정보를 확인해주세요.")
    if (message.includes("QR_STICKER_RETIRED")) throw new Error("사용이 종료된 QR 태그입니다.")
    if (message.includes("QR_STICKER_NOT_PHYSICAL")) throw new Error("실물 SafeTag QR만 등록할 수 있습니다.")
    if (message.includes("ITEM_NAME_REQUIRED")) throw new Error("물건 이름을 입력해주세요.")
    if (message.includes("ITEM_IMAGE_NOT_OWNED") || message.includes("ITEM_IMAGE_URL_INVALID")) throw new Error("사진을 다시 선택해주세요.")
    if (message.includes("SERVICE_FEATURE_DISABLED")) throw new Error("현재 물품 등록 기능을 사용할 수 없습니다.")
    throw new Error("QR 태그 등록에 실패했습니다. 잠시 후 다시 시도해주세요.")
  }
  return data as Item
}
