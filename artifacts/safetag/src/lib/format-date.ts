const DAY_MS = 24 * 60 * 60 * 1000

function toValidDate(value: Date | string | number): Date | null {
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

export function formatRelative(
  value: Date | string | number,
  now: Date = new Date(),
  locale = "ko-KR",
): string {
  const date = toValidDate(value)
  if (!date) return "—"
  const delta = date.getTime() - now.getTime()
  const absolute = Math.abs(delta)
  if (absolute >= 7 * DAY_MS) {
    return new Intl.DateTimeFormat(locale, {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(date).replaceAll("/", ".").replaceAll("-", ".")
  }
  const suffix = locale.toLowerCase().startsWith("en")
  const amount = (n: number, unit: string, enUnit: string) =>
    suffix ? \`\${n} \${enUnit}\${n === 1 ? "" : "s"} \${delta < 0 ? "ago" : "from now"}\` : \`\${n}\${unit} \${delta < 0 ? "전" : "후"}\`
  if (absolute < 60_000) return suffix ? "just now" : "방금"
  if (absolute < 60 * 60_000) return amount(Math.floor(absolute / 60_000), "분", "minute")
  if (absolute < DAY_MS) return amount(Math.floor(absolute / 3_600_000), "시간", "hour")
  return amount(Math.floor(absolute / DAY_MS), "일", "day")
}

export function formatDateTime(
  value: Date | string | number,
  locale = "ko-KR",
): string {
  const date = toValidDate(value)
  if (!date) return "—"
  return new Intl.DateTimeFormat(locale, {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date)
}
