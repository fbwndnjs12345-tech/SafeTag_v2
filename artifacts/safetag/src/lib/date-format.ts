const DATE_TIME_FORMATTER = new Intl.DateTimeFormat("ko-KR", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
})

const CHAT_TIME_FORMATTER = new Intl.DateTimeFormat("ko-KR", {
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
})

function toValidDate(value: string | number | Date): Date | null {
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

/** YYYY.MM.DD HH:mm */
export function formatDateTime(value: string | number | Date | null | undefined): string {
  if (value == null || value === "") return ""
  const date = toValidDate(value)
  if (!date) return ""
  const parts = DATE_TIME_FORMATTER.formatToParts(date)
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find(part => part.type === type)?.value ?? ""
  return `${get("year")}.${get("month")}.${get("day")} ${get("hour")}:${get("minute")}`
}

/** 오전/오후 H:mm */
export function formatChatTime(value: string | number | Date | null | undefined): string {
  if (value == null || value === "") return ""
  const date = toValidDate(value)
  return date ? CHAT_TIME_FORMATTER.format(date).replace(/\s+/g, " ") : ""
}

/** 날짜가 바뀌었을 때 채팅 날짜 구분선에 사용할 YYYY.MM.DD */
export function formatChatDateDivider(value: string | number | Date | null | undefined): string {
  if (value == null || value === "") return ""
  const date = toValidDate(value)
  if (!date) return ""
  const parts = DATE_TIME_FORMATTER.formatToParts(date)
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find(part => part.type === type)?.value ?? ""
  return `${get("year")}.${get("month")}.${get("day")}`
}

/** 같은 현지 날짜인지 비교 */
export function isSameLocalDate(
  left: string | number | Date,
  right: string | number | Date,
): boolean {
  const a = toValidDate(left)
  const b = toValidDate(right)
  return !!a && !!b
    && a.getFullYear() === b.getFullYear()
    && a.getMonth() === b.getMonth()
    && a.getDate() === b.getDate()
}
