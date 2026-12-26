import { useEffect, useRef, useState, type CSSProperties } from "react"
import { useLocation } from "wouter"
import { ArrowLeft, Briefcase, Smartphone, Wallet, Key, Trophy, Tag } from "lucide-react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { ITEM_CATEGORIES, ACCEPTED_IMAGE_TYPES, type ItemCategory, type ItemStatus } from "@/constants"
import { validateImageFile } from "@/lib/image"
import { useItem, useUpdateItem, useDeleteItem } from "@/hooks/use-items"
import { getItemNameIssue } from "@/lib/item-validation"

const schema = z.object({
  name: z.string().trim().min(1, "물건 이름을 입력해주세요.").max(50, "최대 50자 이내로 입력해주세요.").refine(value => getItemNameIssue(value) !== "too-short", "물건 이름은 두 글자 이상 입력해주세요."),
  brand: z.string().max(50, "최대 50자 이내로 입력해주세요.").optional(),
  color: z.string().max(20, "최대 20자 이내로 입력해주세요.").optional(),
  description: z.string().max(300, "최대 300자 이내로 입력해주세요.").optional(),
  category: z.string().min(1, "카테고리를 선택해주세요."),
  status: z.enum(["active", "lost", "recovered"]),
})
type FormData = z.infer<typeof schema>
const C = { page: "#F2F4F6", white: "#FFFFFF", ink: "#191F28", blue: "#3182F6", muted: "#6B7684", subtle: "#8B95A1", line: "#E5E8EB", red: "#F04438", green: "#00B06B" }
const input: CSSProperties = { height: 48, border: 0, outline: "none", borderRadius: 14, backgroundColor: C.page, padding: "0 16px", fontSize: 15, color: C.ink, boxSizing: "border-box", fontFamily: "inherit" }
const card: CSSProperties = { backgroundColor: C.white, borderRadius: 22, padding: 20, boxSizing: "border-box", boxShadow: "0 1px 3px rgba(0,0,0,.025)" }
const categories = [{ value: "bag", label: "가방" }, { value: "electronics", label: "전자기기" }, { value: "wallet", label: "지갑·카드" }, { value: "keys", label: "열쇠·차키" }, { value: "sports", label: "스포츠 용품" }, { value: "other", label: "기타" }]

const CategoryIcon = ({category}:{category:string}) => { const Icon = category === "electronics" ? Smartphone : category === "bag" ? Briefcase : category === "wallet" ? Wallet : category === "keys" ? Key : category === "sports" ? Trophy : Tag; return <Icon size={32} strokeWidth={1.7}/> };
const getQuickMemos = (category:string) => category === "electronics" ? ["잠금화면에 비상 연락처가 있어요","가까운 매장·안내데스크에 맡겨주세요","찾아주시면 꼭 사례하겠습니다"] : category === "wallet" || category === "bag" ? ["신분증·카드가 들어있어 꼭 찾아야 합니다","근처 지구대·파출소에 맡겨주시면 감사하겠습니다"] : ["습득 시 메시지 남겨주시면 즉시 달려가겠습니다","안전하게 보관해 주시면 사례하겠습니다"];
export default function EditItemPage({ itemId: itemIdProp }: { itemId?: string }) {
  const [, navigate] = useLocation()
  const itemId = itemIdProp ?? new URLSearchParams(window.location.search).get("edit") ?? undefined
  const { data: item, isLoading, isError } = useItem(itemId)
  const updateItem = useUpdateItem()
  const deleteItem = useDeleteItem()
  const [deleting, setDeleting] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const [photo, setPhoto] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [photoError, setPhotoError] = useState("")
  const [submitError, setSubmitError] = useState("")
  const { register, handleSubmit, reset, setValue, watch, formState: { errors, isDirty } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { name: "", brand: "", color: "", description: "", category: "other", status: "active" },
  })
  const category = watch("category")
  const itemNameIssue = getItemNameIssue(watch("name") ?? "")
  const status = watch("status")
  const hasUnsavedChanges = isDirty || photo !== null

  useEffect(() => {
    if (!hasUnsavedChanges) return
    const currentUrl = window.location.href
    const warnBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ""
    }
    const warnOnBrowserBack = (event: PopStateEvent) => {
      const targetUrl = new URL(window.location.href)
      event.stopImmediatePropagation()
      if (window.confirm("저장하지 않은 변경사항이 있습니다. 페이지를 나가시겠습니까?")) {
        window.removeEventListener("popstate", warnOnBrowserBack, true)
        navigate(targetUrl.pathname + targetUrl.search + targetUrl.hash)
      } else {
        window.history.pushState(event.state, "", currentUrl)
      }
    }
    window.addEventListener("beforeunload", warnBeforeUnload)
    window.addEventListener("popstate", warnOnBrowserBack, true)
    return () => {
      window.removeEventListener("beforeunload", warnBeforeUnload)
      window.removeEventListener("popstate", warnOnBrowserBack, true)
    }
  }, [hasUnsavedChanges, navigate])

  const handleBack = () => {
    if (hasUnsavedChanges && !window.confirm("저장하지 않은 변경사항이 있습니다. 페이지를 나가시겠습니까?")) return
    navigate("/items")
  }

  useEffect(() => {
    if (!item) return
    const itemCategory = item.category as string
    const normalizedCategory = ITEM_CATEGORIES.find((entry) => entry.value === itemCategory)?.value
      ?? ITEM_CATEGORIES.find((entry) => entry.label === itemCategory)?.value ?? "other"
    reset({ name: item.name, brand: item.brand ?? "", color: item.color ?? "", description: item.description ?? "", category: normalizedCategory, status: item.status })
    setPreview(item.imageUrl ?? null)
    setPhoto(null)
  }, [item, reset])

  const choosePhoto = (file?: File) => {
    if (!file) return
    const error = validateImageFile(file)
    if (error) { setPhotoError(error); return }
    setPhotoError("")
    setPhoto(file)
    const reader = new FileReader()
    reader.onloadend = () => setPreview(reader.result as string)
    reader.readAsDataURL(file)
  }

  const submit = async (data: FormData) => {
    if (!item) return
    setSubmitError("")
    try {
      await updateItem.mutateAsync({ id: item.id, name: data.name.trim(), brand: data.brand, color: data.color, description: data.description, category: data.category as ItemCategory, status: data.status as ItemStatus, photo })
      navigate("/items")
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : "변경사항을 저장하지 못했습니다.")
    }
  }

  if (!itemId || isError || (!isLoading && !item)) return <main style={{ minHeight: "100dvh", padding: 24, backgroundColor: C.page, color: C.ink }}>물건 정보를 불러오지 못했습니다.</main>
  if (isLoading || !item) return <main style={{ minHeight: "100dvh", padding: 24, backgroundColor: C.page, color: C.muted }}>물건 정보를 불러오는 중...</main>

  return (
    <div style={{ minHeight: "100dvh", backgroundColor: C.page, color: C.ink, fontFamily: "Pretendard Variable, Pretendard, Inter, sans-serif", WebkitFontSmoothing: "antialiased", paddingBottom: "110px", boxSizing: "border-box" }}>
      <header style={{ height: 56, padding: "0 20px", display: "flex", flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: C.page, boxSizing: "border-box" }}>
        <button type="button" onClick={handleBack} aria-label="뒤로가기" style={{ width: 36, height: 36, border: 0, borderRadius: 12, backgroundColor: C.white, color: C.ink, display: "flex", alignItems: "center", justifyContent: "center" }}><ArrowLeft size={19}/></button>
        <h1 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>소지품 수정</h1>
      </header>
      <form onSubmit={handleSubmit(submit)} style={{ maxWidth: 480, width: "inherit", margin: "0 auto", padding: "12px 20px 28px", boxSizing: "border-box" }}>
        <section style={{ ...card, padding: 24, textAlign: "center" }}>
          <input ref={fileInput} type="file" accept={ACCEPTED_IMAGE_TYPES.join(",")} onChange={(event) => choosePhoto(event.target.files?.[0])} style={{ display: "none" }}/>
          <button type="button" onClick={() => fileInput.current?.click()} aria-label="사진 변경" style={{ width: 100, height: 100, border: 0, borderRadius: 24, padding: 0, overflow: "hidden", backgroundColor: C.page, color: C.muted, display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
            {preview ? <img src={preview} alt="물건 사진" style={{ width: "inherit", height: "inherit", objectFit: "cover" }} loading="lazy" onError={(event) => { event.currentTarget.style.visibility = "hidden"; }}/> : <CategoryIcon category={category}/>}
          </button>
          <div><button type="button" onClick={() => fileInput.current?.click()} style={{ marginTop: 12, border: 0, borderRadius: 10, backgroundColor: C.page, color: C.ink, padding: "8px 14px", fontSize: 13, fontWeight: 600 }}>사진 변경</button></div>
          {photoError && <p role="alert" style={{ margin: "8px 0 0", color: C.red, fontSize: 12 }}>{photoError}</p>}
        </section>
        <section style={{ ...card, marginTop: 12 }}>
          <h2 style={{ margin: "0 0 17px", fontSize: 15, fontWeight: 800 }}>기본 정보</h2>
          <label htmlFor="edit-name" style={{ display: "block", fontSize: 13, fontWeight: 700, marginBottom: 8 }}>물건 이름 *</label>
          <input id="edit-name" className="w-full" maxLength={50} placeholder="예: 에어팟 프로, 검정 백팩" {...register("name")} style={input}/>
          {errors.name && <p style={{ color: C.red, fontSize: 12, margin: "6px 0 0" }}>{errors.name.message}</p>}
          {!errors.name && itemNameIssue === "digits-symbols-only" && <p role="status" style={{ color: C.muted, fontSize: 12, margin: "6px 0 0" }}>물건의 특징을 알아볼 수 있도록 이름에 글자를 포함해 주세요.</p>}
          <div style={{ marginTop: 18 }}>
            <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 9 }}>카테고리 <span style={{ color: C.red }}>*</span></div>
            <div role="group" aria-label="카테고리 선택" style={{ display: "flex", flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
              {categories.map((entry) => { const active = category === entry.value; return <button key={entry.value} type="button" aria-pressed={active} onClick={() => setValue("category", entry.value, { shouldDirty: true, shouldValidate: true })} style={{ height: 36, padding: "0 12px", borderRadius: 9999, border: "1px solid " + (active ? C.ink : C.line), backgroundColor: active ? C.ink : C.white, color: active ? C.white : C.muted, fontSize: 12.5, fontWeight: active ? 700 : 600 }}>{entry.label}</button> })}
            </div>
          </div>
          <div style={{ marginTop: 16 }}><label htmlFor="edit-brand" style={{ display: "block", fontSize: 13, fontWeight: 700, marginBottom: 8 }}>브랜드</label><input id="edit-brand" className="w-full" maxLength={50} placeholder="예: Apple, Samsung" {...register("brand")} style={input}/></div>
          <div style={{ marginTop: 16 }}><label htmlFor="edit-color" style={{ display: "block", fontSize: 13, fontWeight: 700, marginBottom: 8 }}>색상</label><input id="edit-color" className="w-full" maxLength={20} placeholder="예: 검정, 실버" {...register("color")} style={input}/></div>
          <div style={{ marginTop: 18 }}><label htmlFor="edit-description" style={{ display: "block", fontSize: 13, fontWeight: 700, marginBottom: 8 }}>반환 메모</label><textarea id="edit-description" className="w-full" rows={3} maxLength={300} placeholder="습득자에게 보여줄 안내를 적어주세요." {...register("description")} style={{ ...input, height: "auto", minHeight: 88, padding: "13px 16px", resize: "none", lineHeight: 1.55 }}/></div><div style={{display:"flex",gap:7,overflowX:"auto",paddingBottom:3,marginTop:9}}>{getQuickMemos(category).map(memo=><button key={memo} type="button" onClick={()=>setValue("description",memo,{shouldDirty:true,shouldValidate:true})} style={{flexShrink:0,border:"1px solid #DCEBFF",background:"#F4F8FF",color:C.blue,borderRadius:10,padding:"7px 9px",fontSize:11.5,fontWeight:600,textAlign:"left"}}>{memo}</button>)}</div>
        </section>
        {submitError && <p role="alert" style={{ color: C.red, fontSize: 12, margin: "12px 2px" }}>{submitError}</p>}
      </form>
      <div style={{ position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 60, padding: "12px 20px calc(16px + env(safe-area-inset-bottom))", backgroundColor: C.white, borderTop: "1px solid " + C.line, boxSizing: "border-box" }}>
        <button type="button" disabled={updateItem.isPending || deleting} onClick={handleSubmit(submit)} className="w-full" style={{ maxWidth: 440, height: 54, margin: "0 auto", display: "flex", alignItems: "center", justifyContent: "center", border: 0, borderRadius: 16, backgroundColor: C.blue, color: C.white, fontSize: 16, fontWeight: 700, opacity: updateItem.isPending ? .65 : 1 }}>{updateItem.isPending ? "저장 중..." : "변경사항 저장하기"}</button>
        <div style={{marginTop:12,paddingTop:12,borderTop:"1px solid "+C.line}}><button type="button" disabled={deleteItem.isPending || deleting} onClick={async () => { if (!item || !window.confirm("정말 삭제할까요? 연결된 QR 스티커도 즉시 무효화됩니다.")) return; setDeleting(true); try { await deleteItem.mutateAsync(item.id); navigate("/items"); } catch { /* mutation hook reports the deletion error */ } finally { setDeleting(false); } }} className="w-full" style={{ display: "block", minHeight:44, margin:"0 auto", border:"1px solid #F5C2C0", borderRadius:12, background:"#FFF3F2", color:C.red, fontSize:13, fontWeight:700, cursor:deleting?"wait":"pointer" }}>{deleting ? "삭제 중..." : "소지품 삭제하기"}</button></div>
      </div>
    </div>
  )
}
