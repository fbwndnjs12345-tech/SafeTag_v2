import imageCompression from "browser-image-compression"
import { ACCEPTED_IMAGE_TYPES, MAX_IMAGE_SIZE_BYTES } from "@/constants"

/** Human-readable validation error, or null if the file is acceptable. */
export function validateImageFile(file: File): string | null {
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
    return "JPG, PNG, WEBP 형식의 이미지만 업로드할 수 있습니다."
  }
  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    return "이미지 크기는 최대 5MB까지 업로드할 수 있습니다."
  }
  return null
}

/**
 * Compresses and downsizes an item photo before upload. Keeps the original
 * file if it's already small enough or compression doesn't help.
 */
export async function compressImage(file: File): Promise<File> {
  try {
    const compressed = await imageCompression(file, {
      maxSizeMB: 1,
      maxWidthOrHeight: 1600,
      useWebWorker: true,
      fileType: file.type,
    })
    // browser-image-compression can occasionally return a larger file for
    // already-small/optimized images — keep whichever is smaller.
    return compressed.size < file.size ? compressed : file
  } catch (error) {
    console.error("Image compression failed, uploading original file", error)
    return file
  }
}
