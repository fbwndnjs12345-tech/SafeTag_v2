export const CATEGORY_KO: Record<string, string> = new Proxy({ bag: "가방", electronics: "전자기기", wallet: "지갑·카드", keys: "열쇠·차키", sports: "스포츠 용품", umbrella: "우산", id_card: "학생증·신분증", pet: "반려용품", etc: "기타" }, { get: (target, key: string | symbol) => typeof key === "string" ? target[key as keyof typeof target] ?? key : Reflect.get(target, key) })
export const ITEM_STATUS_KO: Record<string, string> = { active: "등록됨", lost: "분실 중", inactive: "비활성" }
export const TICKET_STATUS_KO: Record<string, string> = { open: "답변 대기", closed: "답변 완료", pending: "답변 대기" }
export function formatAdminEmail(email: string, reveal: boolean): string {
  if (reveal) return email
  const at = email.indexOf("@")
  if (at < 0) return email
  return email.slice(0, Math.min(3, at)) + "****" + email.slice(at)
}
export function shortId(uuid: string | null | undefined): string {
  return uuid ? `${uuid.slice(0, 8)}...` : "—"
}
export function exportToCsv(filename: string, headers: string[], rows: Array<Array<string | number | null | undefined>>): void {
  const escape = (value: string | number | null | undefined) => {
    const text = String(value ?? "")
    return `"${text.replace(/"/g, '\"\"')}"`
  }
  const csv = "\uFEFF" + [headers, ...rows].map(row => row.map(escape).join(",")).join("\r\n")
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.download = filename.endsWith(".csv") ? filename : filename + ".csv"
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}
