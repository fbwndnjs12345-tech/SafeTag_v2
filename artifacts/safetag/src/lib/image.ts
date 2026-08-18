import imageCompression from "browser-image-compression"
import { ACCEPTED_IMAGE_TYPES, MAX_IMAGE_SIZE_BYTES } from "@/constants"

const ACCEPTED_IMAGE_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp"] as const

/** Human-readable validation error, or null if the file is acceptable. */
export function validateImageFile(file: File): string | null {
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
    return "지원하지 않는 이미지 형식입니다. JPG, PNG, WEBP 파일만 사용할 수 있습니다."
  }

  const fileName = file.name.toLowerCase()
  const hasAllowedExtension = ACCEPTED_IMAGE_EXTENSIONS.some((extension) => fileName.endsWith(extension))
  if (!hasAllowedExtension) {
    return "지원하지 않는 이미지 형식입니다. JPG, PNG, WEBP 파일만 사용할 수 있습니다."
  }

  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    return "프로필 사진은 5MB 이하의 JPG, PNG, WEBP 파일만 업로드할 수 있습니다."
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
