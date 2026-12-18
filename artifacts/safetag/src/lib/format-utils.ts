export function formatRelativeTime(dateInput: string | number | Date | null | undefined): string {
  if (dateInput == null || dateInput === "") return "";
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(date.getTime())) return "";
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSec < 60) return "방금 전";
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}분 전`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}시간 전`;
  if (diffSec < 604800) return `${Math.floor(diffSec / 86400)}일 전`;
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}.${month}.${day}`;
}

/** Format a date consistently using the user's display locale. Invalid values return an empty string. */
export function formatDate(
  dateInput: string | number | Date | null | undefined,
  locale: string = "ko-KR",
): string {
  if (dateInput == null || dateInput === "") return "";
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(locale, { year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

/** Format a date and time consistently; use 24-hour time in both supported app locales. */
export function formatDateTime(
  dateInput: string | number | Date | null | undefined,
  locale: string = "ko-KR",
): string {
  if (dateInput == null || dateInput === "") return "";
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(locale, {
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).format(date);
}

/** Format a time without duplicating locale-specific formatting in page components. */
export function formatTime(
  dateInput: string | number | Date | null | undefined,
  locale: string = "ko-KR",
): string {
  if (dateInput == null || dateInput === "") return "";
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(date);
}

export function maskEmail(email: string): string {
  const value = email.trim();
  const at = value.lastIndexOf("@");
  if (at <= 0 || at === value.length - 1) return email;
  const local = value.slice(0, at);
  const domain = value.slice(at + 1);
  return local.length > 3
    ? `${local.slice(0, 3)}****@${domain}`
    : `${local.slice(0, 1)}***@${domain}`;
}

export async function compressImageFile(
  file: File,
  maxDim = 1200,
  quality = 0.82,
): Promise<File> {
  if (!file.type.startsWith("image/")) return file;
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("이미지 압축용 Canvas를 생성하지 못했습니다.");
    context.drawImage(bitmap, 0, 0, width, height);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((result) => result ? resolve(result) : reject(new Error("이미지 변환에 실패했습니다.")), "image/jpeg", quality);
    });
    const baseName = file.name.replace(/\.[^.]+$/, "") || "image";
    return new File([blob], `${baseName}.jpg`, { type: "image/jpeg", lastModified: Date.now() });
  } finally {
    bitmap.close();
  }
}
