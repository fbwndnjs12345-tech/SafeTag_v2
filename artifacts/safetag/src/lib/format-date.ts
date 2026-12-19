const DAY_MS = 24 * 60 * 60 * 1000

function toValidDate(value: Date | string | number): Date | null {
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

export function formatRelative(value: Date | string | number, now: Date = new Date(), locale = "ko-KR"): string {
  const date = toValidDate(value)
  if (!date) return "—"
  const delta = date.getTime() - now.getTime()
  const absolute = Math.abs(delta)
  if (absolute >= 7 * DAY_MS) {
    return new Intl.DateTimeFormat(locale, { year: "numeric", month: "2-digit", day: "2-digit" })
      .format(date).replaceAll("/", ".").replaceAll("-", ".")
  }
  if (absolute < 60_000) return locale.toLowerCase().startsWith("en") ? "just now" : "방금"
  const units = absolute < 60 * 60_000
    ? { amount: Math.floor(absolute / 60_000), ko: "분", en: "minute" }
    : absolute < DAY_MS
      ? { amount: Math.floor(absolute / 3_600_000), ko: "시간", en: "hour" }
      : { amount: Math.floor(absolute / DAY_MS), ko: "일", en: "day" }
  if (locale.toLowerCase().startsWith("en")) {
    return String(units.amount) + " " + units.en + (units.amount === 1 ? "" : "s") + (delta < 0 ? " ago" : " from now")
  }
  return String(units.amount) + units.ko + (delta < 0 ? " 전" : " 후")
}

export function formatDateTime(value: Date | string | number, locale = "ko-KR"): string {
  const date = toValidDate(value)
  if (!date) return "—"
  return new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit", hour12: true }).format(date)
}
