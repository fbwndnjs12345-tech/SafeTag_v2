import { useRef } from "react"
import { ACCEPTED_IMAGE_TYPES } from "@/constants"
import { ItemCategoryIcon } from "@/components/items/item-ui"

type ItemPhotoFieldProps = {
  preview: string | null
  category: string
  error?: string
  onFile: (file?: File) => void
  onRemove: () => void
}

export function ItemPhotoField({ preview, category, error, onFile, onRemove }: ItemPhotoFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const surface = "hsl(var(--muted))"
  const foreground = "hsl(var(--foreground))"
  const muted = "hsl(var(--muted-foreground))"
  const destructive = "hsl(var(--destructive))"

  const removePhoto = () => {
    onRemove()
    if (inputRef.current) inputRef.current.value = ""
  }

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED_IMAGE_TYPES.join(",")}
        onChange={event => onFile(event.target.files?.[0])}
        style={{ display: "none" }}
      />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        aria-label="물건 사진 선택"
        style={{ width: 96, height: 96, minWidth: 96, minHeight: 96, borderRadius: 20, backgroundColor: surface, border: "1px dashed hsl(var(--border))", padding: 0, overflow: "hidden", display: "inline-flex", alignItems: "center", justifyContent: "center", color: muted }}
      >
        {preview
          ? <img src={preview} alt="물건 사진 미리보기" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          : <ItemCategoryIcon category={category} className="h-8 w-8" />}
      </button>
      <div style={{ marginTop: 12, fontSize: 14, fontWeight: 650, color: foreground }}>
        물건 사진 추가 <span style={{ fontSize: 12, fontWeight: 500, color: muted }}>(선택)</span>
      </div>
      <p style={{ fontSize: 12, color: muted, margin: "5px 0 0" }}>PNG, JPG, WEBP · 최대 5MB</p>
      {preview && <button type="button" onClick={removePhoto} style={{ marginTop: 9, minHeight: 36, border: 0, background: "transparent", color: destructive, fontSize: 12, fontWeight: 650 }}>사진 삭제</button>}
      {error && <p role="alert" style={{ fontSize: 12, color: destructive, margin: "9px 0 0" }}>{error}</p>}
    </>
  )
}
