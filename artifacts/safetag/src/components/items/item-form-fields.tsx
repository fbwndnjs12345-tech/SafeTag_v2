import type { CSSProperties } from "react"
import type { ItemCategory } from "@/constants"

type FieldName = "name" | "brand" | "color" | "description"
type ItemFormFieldsProps = {
  idPrefix: string
  name: string
  brand: string
  color: string
  description: string
  category?: ItemCategory
  isDark: boolean
  errors?: Partial<Record<FieldName | "category", string>>
  onChange: (field: FieldName, value: string) => void
  onCategoryChange: (value: ItemCategory) => void
}

const categories: Array<{ value: ItemCategory; label: string }> = [
  { value: "bag", label: "가방" },
  { value: "electronics", label: "전자기기" },
  { value: "wallet", label: "지갑·카드" },
  { value: "keys", label: "열쇠·차키" },
  { value: "sports", label: "스포츠 용품" },
  { value: "other", label: "기타" },
]
const quickMemos = (category: ItemCategory) =>
  category === "electronics"
    ? ["잠금화면에 비상 연락처가 있어요", "가까운 매장·안내데스크에 맡겨주세요", "찾아주시면 꼭 사례하겠습니다"]
    : category === "wallet" || category === "bag"
      ? ["신분증·카드가 들어있어 꼭 찾아야 합니다", "근처 지구대·파출소에 맡겨주시면 감사하겠습니다"]
      : ["습득 시 메시지 남겨주시면 즉시 달려가겠습니다", "안전하게 보관해 주시면 사례하겠습니다"]

export function ItemFormFields({ idPrefix, name, brand, color, description, category, isDark, errors = {}, onChange, onCategoryChange }: ItemFormFieldsProps) {
  const palette = {
    page: isDark ? "#25252D" : "#F2F4F6",
    surface: isDark ? "#1C1C22" : "#FFFFFF",
    ink: isDark ? "#F4F4F6" : "#191F28",
    muted: isDark ? "#A1A1AA" : "#6B7684",
    line: isDark ? "#454552" : "#E5E8EB",
    blue: isDark ? "#7AAEFF" : "#3182F6",
    red: "#F04452",
  }
  const inputStyle: CSSProperties = {
    width: "100%", minWidth: 0, minHeight: 48, border: "1px solid " + palette.line,
    outline: "none", borderRadius: 14, backgroundColor: palette.page,
    padding: "12px 16px", fontSize: 15, color: palette.ink, boxSizing: "border-box",
    fontFamily: "inherit",
  }
  const labelStyle: CSSProperties = { display: "block", fontSize: 13, fontWeight: 650, color: palette.ink, marginBottom: 8 }
  const errorText = (message?: string) => message ? <p role="alert" style={{ fontSize: 12, color: palette.red, margin: "6px 0 0" }}>{message}</p> : null
  return (
    <>
      <h2 style={{ fontSize: 16, fontWeight: 650, color: palette.ink, margin: "0 0 18px" }}>기본 정보</h2>
      <div>
        <label htmlFor={idPrefix + "-name"} style={labelStyle}>물건 이름 <span style={{ color: palette.red }}>*</span></label>
        <input id={idPrefix + "-name"} value={name} maxLength={50} placeholder="예: 에어팟 프로, 검정 백팩" aria-invalid={!!errors.name} onChange={event => onChange("name", event.target.value)} style={{ ...inputStyle, borderColor: errors.name ? palette.red : palette.line }} />
        {errorText(errors.name)}
      </div>
      <div style={{ marginTop: 20 }}>
        <div style={labelStyle}>카테고리 <span style={{ color: palette.red }}>*</span></div>
        <div role="group" aria-label="카테고리 선택" style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {categories.map(entry => {
            const active = category === entry.value
            return <button key={entry.value} type="button" aria-pressed={active} onClick={() => onCategoryChange(entry.value)} style={{ minHeight: 40, padding: "0 13px", borderRadius: 9999, border: "1px solid " + (active ? palette.blue : palette.line), backgroundColor: active ? (isDark ? "#19345B" : "#EAF2FF") : palette.surface, color: active ? palette.blue : palette.muted, fontSize: 13, fontWeight: active ? 700 : 600 }}>{entry.label}</button>
          })}
        </div>
        {errorText(errors.category)}
      </div>
      <div style={{ marginTop: 20 }}>
        <label htmlFor={idPrefix + "-brand"} style={labelStyle}>브랜드 <span style={{ color: palette.muted, fontSize: 11, fontWeight: 500 }}>(선택)</span></label>
        <input id={idPrefix + "-brand"} value={brand} maxLength={50} placeholder="예: Apple, Samsung" onChange={event => onChange("brand", event.target.value)} style={inputStyle} />
        {errorText(errors.brand)}
      </div>
      <div style={{ marginTop: 20 }}>
        <label htmlFor={idPrefix + "-color"} style={labelStyle}>색상 <span style={{ color: palette.muted, fontSize: 11, fontWeight: 500 }}>(선택)</span></label>
        <input id={idPrefix + "-color"} value={color} maxLength={20} placeholder="예: 검정, 실버" onChange={event => onChange("color", event.target.value)} style={inputStyle} />
        {errorText(errors.color)}
      </div>
      <div style={{ marginTop: 20 }}>
        <label htmlFor={idPrefix + "-description"} style={labelStyle}>습득자에게 보여줄 반환 메모 <span style={{ color: palette.muted, fontSize: 11, fontWeight: 500 }}>(선택)</span></label>
        <textarea id={idPrefix + "-description"} value={description} rows={3} maxLength={300} placeholder="물건의 특징이나 반환 방법을 적어주세요." onChange={event => onChange("description", event.target.value)} style={{ ...inputStyle, minHeight: 88, resize: "none", lineHeight: 1.55 }} />
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: 8, marginTop: 10 }}>
          {quickMemos(category ?? "other").map(memo => <button key={memo} type="button" onClick={() => onChange("description", memo)} style={{ minHeight: 44, border: "1px solid " + (isDark ? "#29466E" : "#DCEBFF"), backgroundColor: isDark ? "#17263A" : "#F4F8FF", color: palette.blue, borderRadius: 10, padding: "8px 10px", fontSize: 12, fontWeight: 600, textAlign: "left", lineHeight: 1.45 }}>{memo}</button>)}
        </div>
        {errorText(errors.description)}
        <p style={{ textAlign: "right", fontSize: 11, color: palette.muted, margin: "6px 0 0" }}>{description.length}/300</p>
      </div>
    </>
  )
}
