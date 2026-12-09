import { useRef, useState, type CSSProperties } from "react"
import { useTheme } from "next-themes"
import { useLocation } from "wouter"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { X } from "lucide-react"
import { validateImageFile } from "@/lib/image"
import { compressImageFile } from "@/lib/format-utils"
import { useCreateItem, useUpdateItem } from "@/hooks/use-items"
import { registerItemWithSticker } from "@/lib/stickers"
import { ItemPhotoField } from "@/components/items/item-photo-field"
import { ItemFormFields } from "@/components/items/item-form-fields"

const formSchema = z.object({
  name: z.string().trim().min(1, "물건 이름을 입력해주세요.").max(50, "최대 50자 이내로 입력해주세요."),
  description: z.string().trim().max(300, "최대 300자 이내로 입력해주세요.").optional(),
  brand: z.string().trim().max(50, "최대 50자 이내로 입력해주세요.").optional(),
  category: z.enum(["electronics", "bag", "clothing", "accessories", "keys", "wallet", "bicycle", "pet", "sports", "other"], { errorMap: () => ({ message: "카테고리를 선택해주세요." }) }),
  color: z.string().trim().max(20).optional(),
})
type FormData = z.infer<typeof formSchema>
const palette = { page:"hsl(var(--background))", white:"hsl(var(--card))", ink:"hsl(var(--foreground))", blue:"hsl(var(--primary))", muted:"hsl(var(--muted-foreground))", subtle:"hsl(var(--muted-foreground))", line:"hsl(var(--border))", red:"hsl(var(--destructive))" }
export default function RegisterPage() {
  const { resolvedTheme, theme } = useTheme()
  const isDark = (resolvedTheme ?? theme) === "dark"
  const [, navigate] = useLocation()
  const [photoFile,setPhotoFile] = useState<File|null>(null)
  const [photoPreview,setPhotoPreview] = useState<string|null>(null)
  const [photoError,setPhotoError] = useState<string|null>(null)
  const [progress,setProgress] = useState(0)
  const [stage,setStage] = useState<string|null>(null)
  const [submitError,setSubmitError] = useState<string|null>(null)
  const submitLockRef = useRef(false)
  const createItem = useCreateItem()
  const updateItem = useUpdateItem()
  const tagId = new URLSearchParams(window.location.search).get("tagId")
  const {handleSubmit,watch,setValue,formState:{errors}} = useForm<FormData>({
    resolver:zodResolver(formSchema),
    defaultValues:{name:"",description:"",brand:"",category:undefined,color:""},
  })
  const selectedCategory = watch("category")
  const itemName = watch("name") ?? ""
  const canSubmit = itemName.trim().length > 0 && !!selectedCategory
  const isSubmitting = createItem.isPending || updateItem.isPending || submitLockRef.current
  const handleClose = () => {
    const hasUnsavedInput = !!(itemName.trim() || watch("description")?.trim() || watch("brand")?.trim() || watch("color")?.trim() || photoFile)
    if (hasUnsavedInput && !window.confirm("작성 중인 내용이 있습니다. 등록을 취소하고 나가시겠습니까?")) return
    if (window.history.length > 1) window.history.back(); else navigate("/dashboard")
  }
  const applyPhoto = (file:File) => {
    const error = validateImageFile(file)
    if(error){setPhotoError(error);return}
    setPhotoError(null);setPhotoFile(file)
    const reader = new FileReader()
    reader.onloadend = () => setPhotoPreview(reader.result as string)
    reader.readAsDataURL(file)
  }
  const onSubmit = async (data:FormData) => {
    if (submitLockRef.current) return
    submitLockRef.current = true
    setSubmitError(null);setProgress(0);setStage(photoFile ? "compressing" : "saving")
    try {
      const optimizedPhoto = photoFile ? await compressImageFile(photoFile, 1200, 0.82) : null
      const onProgress = (nextStage: "compressing" | "uploading" | "saving", percent: number) => { setStage(nextStage); setProgress(percent) }
      const item = tagId
        ? await registerItemWithSticker({ qrToken: tagId, name: data.name.trim(), description: data.description, category: data.category, color: data.color })
        : await createItem.mutateAsync({ name: data.name.trim(), description: data.description, brand: data.brand, category: data.category, color: data.color, photo: optimizedPhoto, onProgress })
      const savedItem = tagId && (data.brand?.trim() || optimizedPhoto)
        ? await updateItem.mutateAsync({ id: item.id, name: item.name, description: item.description, category: item.category, brand: data.brand, color: data.color, status: item.status, photo: optimizedPhoto })
        : item
      navigate("/items?item=" + encodeURIComponent(savedItem.id) + "&view=qr")
    } catch(error) {
      setSubmitError(error instanceof Error ? error.message : "물건 등록에 실패했습니다. 잠시 후 다시 시도해주세요.")
    } finally {submitLockRef.current = false;setStage(null)}
  }
  const cardStyle:CSSProperties = {backgroundColor:isDark?"#1C1C22":palette.white,borderRadius:22,boxSizing:"border-box",boxShadow:"0 1px 3px rgba(0,0,0,.025)"}
  const inputStyle:CSSProperties = {width:"100%",height:48,border:0,outline:"none",borderRadius:14,backgroundColor:palette.page,padding:"0 16px",fontSize:16,color:palette.ink,boxSizing:"border-box",fontFamily:"inherit"}
  return <div style={{minHeight:"100dvh",backgroundColor:palette.page,color:palette.ink,fontFamily:"Pretendard Variable, Pretendard, Inter, sans-serif",WebkitFontSmoothing:"antialiased",paddingBottom:"calc(120px + env(safe-area-inset-bottom))",boxSizing:"border-box"}}>
    <header style={{position:"sticky",top:0,zIndex:30,minHeight:"64px",padding:"calc(12px + env(safe-area-inset-top)) 20px 10px",backgroundColor:isDark?"rgba(16, 16, 19, 0.92)":"rgba(242, 244, 246, 0.92)",backdropFilter:"blur(12px)",display:"flex",flexDirection:"row",alignItems:"center",justifyContent:"space-between",boxSizing:"border-box"}}><h1 style={{fontSize:"21px",fontWeight:800,color:isDark?"#F4F4F6":"#191F28",letterSpacing:"-0.02em",lineHeight:1.3,margin:0}}>{tagId ? "실물 SafeTag 연결" : "새 소지품 등록"}</h1><button type="button" aria-label="닫기" onClick={handleClose} style={{width:"36px",height:"36px",borderRadius:"9999px",backgroundColor:isDark?"#25252D":"#F2F4F6",color:isDark?"#F4F4F6":"#191F28",border:"none",display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer"}}><X size={18}/></button></header>
    <form onSubmit={handleSubmit(onSubmit)} style={{maxWidth:480,width:"100%",margin:"0 auto",padding:"12px 20px 96px",boxSizing:"border-box"}}>
      <section style={{...cardStyle,padding:24,textAlign:"center"}}>
        <ItemPhotoField
          preview={photoPreview}
          category={selectedCategory}
          isDark={isDark}
          error={photoError ?? undefined}
          onFile={file => { if (file) applyPhoto(file) }}
          onRemove={() => { setPhotoFile(null); setPhotoPreview(null) }}
        />
      </section>
      <section style={{...cardStyle,padding:20,marginTop:14}}>
        <ItemFormFields
          idPrefix="item"
          name={itemName}
          brand={watch("brand") ?? ""}
          color={watch("color") ?? ""}
          description={watch("description") ?? ""}
          category={selectedCategory ?? "other"}
          isDark={isDark}
          errors={{name:errors.name?.message,brand:errors.brand?.message,color:errors.color?.message,description:errors.description?.message,category:errors.category?.message}}
          onChange={(field,value)=>setValue(field,value,{shouldDirty:true,shouldValidate:true})}
          onCategoryChange={value=>setValue("category",value,{shouldValidate:true,shouldDirty:true})}
        />
      </section>
      {submitError && <div role="alert" style={{marginTop:14,padding:13,borderRadius:14,backgroundColor:"#FFF0F1",color:palette.red,fontSize:13,lineHeight:1.5}}>{submitError}</div>}
      {isSubmitting && <div style={{marginTop:14,padding:14,borderRadius:14,backgroundColor:isDark?"#1C1C22":palette.white}}><div style={{display:"flex",justifyContent:"space-between",fontSize:12,color:palette.muted,marginBottom:8}}><span>{stage==="compressing"?"사진 최적화 중...":stage==="uploading"?"사진 업로드 중...":"물건 정보 저장 중..."}</span><strong>{progress}%</strong></div><div style={{height:6,borderRadius:99,backgroundColor:isDark?"#353540":palette.page,overflow:"hidden"}}><div style={{width:progress+"%",height:"100%",backgroundColor:palette.blue,transition:"width .2s"}}/></div></div>}
      <div style={{fontSize:11.5,color:palette.subtle,lineHeight:1.6,margin:"14px 2px 0"}}>등록과 동시에 전용 QR 코드가 자동 발급됩니다. 스캔한 사람은 이 메모를 확인하고 소유자에게 연락할 수 있습니다.</div>
    </form>
    <div style={{position:"fixed",bottom:0,left:0,right:0,zIndex:40,backgroundColor:isDark?"#101013":"#FFFFFF",borderTop:isDark?"1px solid #26262E":"1px solid #F2F4F6",padding:"12px 20px calc(16px + env(safe-area-inset-bottom))"}}><div style={{maxWidth:"480px",margin:"0 auto"}}><button type="button" onClick={handleSubmit(onSubmit)} disabled={!canSubmit||isSubmitting} style={{width:"100%",height:52,border:0,borderRadius:14,backgroundColor:!canSubmit||isSubmitting?(isDark?"#2C2C35":"#D1D6DB"):"#3182F6",color:"#FFFFFF",fontSize:16,fontWeight:700,cursor:!canSubmit||isSubmitting?"not-allowed":"pointer"}}>{isSubmitting?"등록 중...":"등록하고 QR 코드 받기"}</button></div></div>
  </div>
}