import { useEffect, useRef, useState, type CSSProperties } from "react"
import { useTheme } from "next-themes"
import { useLocation } from "wouter"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { X, Briefcase, Smartphone, Wallet, Key, Trophy, Tag } from "lucide-react"
import { ACCEPTED_IMAGE_TYPES, type ItemCategory } from "@/constants"
import { validateImageFile } from "@/lib/image"
import { compressImageFile } from "@/lib/format-utils"
import { useCreateItem, useUpdateItem } from "@/hooks/use-items"
import { claimPhysicalQrSticker } from "@/lib/stickers"
import { fetchItemQuota, type ItemQuota } from "@/lib/items"
import { getItemNameIssue } from "@/lib/item-validation"

const formSchema = z.object({
  name: z.string().trim().min(1, "물건 이름을 입력해주세요.").refine(value => getItemNameIssue(value) !== "too-short", "물건 이름은 두 글자 이상 입력해주세요.").max(50, "최대 50자 이내로 입력해주세요."),
  description: z.string().trim().max(300, "최대 300자 이내로 입력해주세요.").optional(),
  brand: z.string().trim().max(50, "최대 50자 이내로 입력해주세요.").optional(),
  category: z.enum(["electronics", "bag", "clothing", "accessories", "keys", "wallet", "bicycle", "pet", "sports", "other"], { errorMap: () => ({ message: "카테고리를 선택해주세요." }) }),
  color: z.string().trim().max(20).optional(),
})
type FormData = z.infer<typeof formSchema>
const palette = { page:"#F2F4F6", white:"#FFFFFF", ink:"#191F28", blue:"#3182F6", muted:"#6B7684", subtle:"#6B7684", line:"#E5E8EB", red:"#F04452" }
const quickCategories: Array<{value:ItemCategory;label:string}> = [
  {value:"bag",label:"가방"},{value:"electronics",label:"전자기기"},{value:"wallet",label:"지갑·카드"},{value:"keys",label:"열쇠·차키"},{value:"sports",label:"스포츠 용품"},{value:"other",label:"기타"},
]
const getQuickMemos = (category?: ItemCategory) => category === "electronics" ? ["잠금화면에 비상 연락처가 있어요","가까운 매장·안내데스크에 맡겨주세요","찾아주시면 꼭 사례하겠습니다"] : category === "wallet" || category === "bag" ? ["신분증·카드가 들어있어 꼭 찾아야 합니다","근처 지구대·파출소에 맡겨주시면 감사하겠습니다"] : ["습득 시 메시지 남겨주시면 즉시 달려가겠습니다","안전하게 보관해 주시면 사례하겠습니다"]

const CategoryIcon = ({category}:{category?:ItemCategory}) => { const Icon = category === "electronics" ? Smartphone : category === "bag" ? Briefcase : category === "wallet" ? Wallet : category === "keys" ? Key : category === "sports" ? Trophy : Tag; return <Icon size={32} strokeWidth={1.7}/> };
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
  const registerParams = new URLSearchParams(window.location.search)
  const tagId = registerParams.get("tagId") ?? registerParams.get("qr") ?? registerParams.get("token")
  const [quota,setQuota] = useState<ItemQuota|null>(null)
  const [quotaLoading,setQuotaLoading] = useState(true)
  const [showQuotaDialog,setShowQuotaDialog] = useState(false)
  useEffect(() => { if (tagId) { setQuotaLoading(false); return } let active = true; fetchItemQuota().then(value => { if(active) setQuota(value) }).catch(error => { if(active) setSubmitError(error instanceof Error ? error.message : "무료 등록 한도를 확인하지 못했습니다.") }).finally(() => { if(active) setQuotaLoading(false) }); return () => { active = false } }, [tagId])
  const fileInputRef = useRef<HTMLInputElement>(null)
  const submitLockRef = useRef(false)
  const createItem = useCreateItem()
  const updateItem = useUpdateItem()
  const {register,handleSubmit,watch,setValue,formState:{errors}} = useForm<FormData>({
    resolver:zodResolver(formSchema),
    defaultValues:{name:"",description:"",brand:"",category:undefined,color:""},
  })
  const selectedCategory = watch("category")
  const itemName = watch("name") ?? ""
  const itemNameIssue = getItemNameIssue(itemName)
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
        ? await claimPhysicalQrSticker({ code: tagId, name: data.name.trim(), description: data.description, category: data.category, brand: data.brand, color: data.color })
        : await createItem.mutateAsync({ name: data.name.trim(), description: data.description, brand: data.brand, category: data.category, color: data.color, photo: optimizedPhoto, onProgress })
      const savedItem = tagId && (data.brand?.trim() || optimizedPhoto)
        ? await updateItem.mutateAsync({ id: item.id, name: item.name, description: item.description, category: item.category, brand: data.brand, color: data.color, status: item.status, photo: optimizedPhoto })
        : item
      navigate("/items?item=" + encodeURIComponent(savedItem.id) + "&view=qr")
      if (!tagId) void fetchItemQuota().then(setQuota).catch(() => undefined)
    } catch(error) {
      setSubmitError(error instanceof Error ? error.message : "물건 등록에 실패했습니다. 잠시 후 다시 시도해주세요.")
    } finally {submitLockRef.current = false;setStage(null)}
  }
  const cardStyle:CSSProperties = {backgroundColor:palette.white,borderRadius:22,boxSizing:"border-box",boxShadow:"0 1px 3px rgba(0,0,0,.025)"}
  const inputStyle:CSSProperties = {height:48,border:0,outline:"none",borderRadius:14,backgroundColor:palette.page,padding:"0 16px",fontSize:16,color:palette.ink,boxSizing:"border-box",fontFamily:"inherit"}
  return <div style={{minHeight:"100dvh",backgroundColor:palette.page,color:palette.ink,fontFamily:"Pretendard Variable, Pretendard, Inter, sans-serif",WebkitFontSmoothing:"antialiased",paddingBottom:"calc(120px + env(safe-area-inset-bottom))",boxSizing:"border-box"}}>
    <header style={{position:"sticky",top:0,zIndex:30,minHeight:"64px",padding:"calc(12px + env(safe-area-inset-top)) 20px 10px",backgroundColor:isDark?"rgba(16, 16, 19, 0.92)":"rgba(242, 244, 246, 0.92)",backdropFilter:"blur(12px)",display:"flex",flexDirection:"row",alignItems:"center",justifyContent:"space-between",boxSizing:"border-box"}}><h1 style={{fontSize:"21px",fontWeight:800,color:isDark?"#F4F4F6":"#191F28",letterSpacing:"-0.02em",lineHeight:1.3,margin:0}}>{tagId ? "실물 SafeTag 연결" : "새 소지품 등록"}</h1><button type="button" aria-label="닫기" onClick={handleClose} style={{width:"36px",height:"36px",borderRadius:"9999px",backgroundColor:isDark?"#25252D":"#F2F4F6",color:isDark?"#F4F4F6":"#191F28",border:"none",display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer"}}><X size={18}/></button></header>
    <form onSubmit={handleSubmit(onSubmit)} style={{maxWidth:480,width:"inherit",margin:"0 auto",padding:"12px 20px 96px",boxSizing:"border-box"}}>
      {tagId ? <div style={{ marginBottom: 12, padding: "11px 14px", borderRadius: 12, background: "#E8F8F0", color: "#087443", fontSize: 13, fontWeight: 750 }}>실물 SafeTag 연결 · 무료 등록 한도와 별도</div> : quota && <div style={{ marginBottom: 12, padding: "11px 14px", borderRadius: 12, background: quota.itemCount >= quota.itemLimit ? "#FFF0F0" : "#E8F3FF", color: quota.itemCount >= quota.itemLimit ? "#D92D20" : "#175CD3", fontSize: 13, fontWeight: 750 }}>무료 등록 {quota.itemCount}/{quota.itemLimit}개 사용 중</div>}
      <section style={{...cardStyle,padding:24,textAlign:"center"}}>
        <input ref={fileInputRef} type="file" accept={ACCEPTED_IMAGE_TYPES.join(",")} onChange={e=>{const file=e.target.files?.[0];if(file)applyPhoto(file)}} style={{display:"none",fontSize:16}}/>
        <button type="button" onClick={()=>fileInputRef.current?.click()} aria-label="물건 사진 선택" style={{width:96,height:96,borderRadius:24,backgroundColor:palette.page,border:"1px dashed #D5DAE0",padding:0,overflow:"hidden",display:"inline-flex",alignItems:"center",justifyContent:"center",position:"relative",color:palette.muted}}>
          {photoPreview ? <img src={photoPreview} alt="물건 사진 미리보기" style={{width:"inherit",height:"inherit",objectFit:"cover"}} loading="lazy" onError={(event) => { event.currentTarget.style.visibility = "hidden"; }}/> : <CategoryIcon category={selectedCategory}/>}
        </button>
        <div style={{marginTop:12,fontSize:14,fontWeight:700}}>물건 사진 추가 <span style={{fontSize:12,fontWeight:500,color:palette.subtle}}>(선택)</span></div>
        <p style={{fontSize:12,color:palette.subtle,margin:"5px 0 0"}}>PNG, JPG, WEBP · 최대 5MB</p>
        {photoPreview && <button type="button" onClick={()=>{setPhotoFile(null);setPhotoPreview(null);if(fileInputRef.current)fileInputRef.current.value=""}} style={{marginTop:10,border:0,background:"transparent",color:palette.red,fontSize:12,fontWeight:700}}>사진 삭제</button>}
        {photoError && <p role="alert" style={{fontSize:12,color:palette.red,margin:"10px 0 0"}}>{photoError}</p>}
      </section>
      <section style={{...cardStyle,padding:20,marginTop:14}}>
        <h2 style={{fontSize:15,fontWeight:800,color:isDark?"#F4F4F6":"#191F28",margin:"0 0 18px"}}>기본 정보</h2>
        <label htmlFor="item-name" style={{display:"block",fontSize:13,fontWeight:700,marginBottom:8}}>물건 이름 <span style={{color:palette.red}}>*</span></label>
        <input id="item-name" className="w-full" maxLength={50} placeholder="예: 에어팟 프로, 검정 백팩" {...register("name")} aria-invalid={!!errors.name} onFocus={e=>{e.currentTarget.style.border="1.5px solid #3182F6";e.currentTarget.style.backgroundColor=isDark?"#1C1C22":"#FFFFFF";e.currentTarget.scrollIntoView({block:"center",behavior:"smooth"})}} onBlur={e=>{e.currentTarget.style.border=errors.name?"1px solid "+palette.red:"none";e.currentTarget.style.backgroundColor=isDark?"#25252D":palette.page}} style={{...inputStyle,backgroundColor:isDark?"#25252D":palette.page,border:errors.name?"1px solid "+palette.red:"none"}}/>
        {errors.name && <p style={{fontSize:12,color:palette.red,margin:"6px 0 0"}}>{errors.name.message}</p>}
        {!errors.name && itemNameIssue === "digits-symbols-only" && <p role="status" style={{fontSize:12,color:palette.muted,margin:"6px 0 0"}}>물건의 특징을 알아볼 수 있도록 이름에 글자를 포함해 주세요.</p>}
        <div style={{marginTop:20}}>
          <div style={{fontSize:13,fontWeight:700,marginBottom:9}}>카테고리 <span style={{color:palette.red}}>*</span></div>
          <div role="group" aria-label="카테고리 선택" style={{display:"flex",flexDirection:"row",flexWrap:"wrap",gap:7}}>
            {quickCategories.map(cat=>{const active=selectedCategory===cat.value;return <button key={cat.value} type="button" aria-pressed={active} onClick={()=>setValue("category",cat.value,{shouldValidate:true,shouldDirty:true})} style={{height:36,padding:"0 12px",borderRadius:9999,border:"1px solid "+(active?palette.ink:palette.line),backgroundColor:active?palette.ink:palette.white,color:active?palette.white:palette.muted,fontSize:12.5,fontWeight:active?700:600}}>{cat.label}</button>})}
          </div>
          {errors.category && <p style={{fontSize:12,color:palette.red,margin:"7px 0 0"}}>{errors.category.message}</p>}
        </div>
        <div style={{marginTop:20}}>
          <label htmlFor="item-brand" style={{display:"block",fontSize:13,fontWeight:700,marginBottom:8}}>브랜드 <span style={{fontSize:11,fontWeight:500,color:palette.subtle}}>(선택)</span></label>
          <input id="item-brand" className="w-full" maxLength={50} placeholder="예: Apple, Samsung" {...register("brand")} onFocus={e=>{e.currentTarget.style.border="1.5px solid #3182F6";e.currentTarget.style.backgroundColor=isDark?"#1C1C22":"#FFFFFF";e.currentTarget.scrollIntoView({block:"center",behavior:"smooth"})}} onBlur={e=>{e.currentTarget.style.border="none";e.currentTarget.style.backgroundColor=isDark?"#25252D":palette.page}} style={{...inputStyle,backgroundColor:isDark?"#25252D":palette.page}}/>
        </div>
        <div style={{marginTop:20}}>
          <label htmlFor="item-color" style={{display:"block",fontSize:13,fontWeight:700,marginBottom:8}}>색상 <span style={{fontSize:11,fontWeight:500,color:palette.subtle}}>(선택)</span></label>
          <input id="item-color" className="w-full" maxLength={20} placeholder="예: 검정, 실버" {...register("color")} style={inputStyle}/>
        </div>
        <div style={{marginTop:20}}>
          <label htmlFor="item-description" style={{display:"block",fontSize:13,fontWeight:700,marginBottom:8}}>습득자에게 보여줄 반환 메모 <span style={{fontSize:11,fontWeight:500,color:palette.subtle}}>(선택)</span></label>
          <textarea id="item-description" className="w-full" rows={3} maxLength={300} placeholder="물건의 특징이나 반환 방법을 적어주세요." {...register("description")} onFocus={e=>{e.currentTarget.style.border="1.5px solid #3182F6";e.currentTarget.style.backgroundColor=isDark?"#1C1C22":"#FFFFFF";e.currentTarget.scrollIntoView({block:"center",behavior:"smooth"})}} onBlur={e=>{e.currentTarget.style.border="none";e.currentTarget.style.backgroundColor=isDark?"#25252D":palette.page}} style={{...inputStyle,backgroundColor:isDark?"#25252D":palette.page,height:"auto",minHeight:88,padding:"13px 16px",resize:"none",lineHeight:1.55}}/>
          <div style={{display:"flex",flexDirection:"row",flexWrap:"nowrap",gap:7,marginTop:9,overflowX:"auto",paddingBottom:3}}>
            {getQuickMemos(selectedCategory).map(memo=><button key={memo} type="button" onClick={()=>setValue("description",memo,{shouldDirty:true,shouldValidate:true})} style={{flexShrink:0,border:"1px solid #DCEBFF",backgroundColor:"#F4F8FF",color:palette.blue,borderRadius:10,padding:"7px 9px",fontSize:11.5,fontWeight:600,textAlign:"left"}}>{memo}</button>)}
          </div>
          {errors.description && <p style={{fontSize:12,color:palette.red,margin:"6px 0 0"}}>{errors.description.message}</p>}
        </div>
      </section>
      {submitError && <div role="alert" style={{marginTop:14,padding:13,borderRadius:14,backgroundColor:"#FFF0F1",color:palette.red,fontSize:13,lineHeight:1.5}}>{submitError}</div>}
      {isSubmitting && <div style={{marginTop:14,padding:14,borderRadius:14,backgroundColor:palette.white}}><div style={{display:"flex",justifyContent:"space-between",fontSize:12,color:palette.muted,marginBottom:8}}><span>{stage==="compressing"?"사진 최적화 중...":stage==="uploading"?"사진 업로드 중...":"물건 정보 저장 중..."}</span><strong>{progress}%</strong></div><div style={{height:6,borderRadius:99,backgroundColor:palette.page,overflow:"hidden"}}><div style={{width:progress+"%",height:"inherit",backgroundColor:palette.blue,transition:"width .2s"}}/></div></div>}
      <div style={{fontSize:11.5,color:palette.subtle,lineHeight:1.6,margin:"14px 2px 0"}}>등록과 동시에 전용 QR 코드가 자동 발급됩니다. 스캔한 사람은 이 메모를 확인하고 소유자에게 연락할 수 있습니다.</div>
    </form>
    {showQuotaDialog && <div role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)setShowQuotaDialog(false)}} style={{position:"fixed",inset:0,zIndex:100,background:"rgba(16,24,40,.48)",display:"flex",alignItems:"center",justifyContent:"center",padding:20}}>
      <section role="dialog" aria-modal="true" aria-labelledby="quota-title" className="w-full" style={{maxWidth:380,borderRadius:22,background:isDark?"#1C1C22":"#FFFFFF",color:isDark?"#F4F4F6":"#191F28",padding:22,boxSizing:"border-box"}}>
        <h2 id="quota-title" style={{margin:"0 0 10px",fontSize:18,fontWeight:800}}>무료 등록 한도에 도달했어요</h2>
        <p style={{margin:"0 0 18px",fontSize:13,lineHeight:1.6,color:isDark?"#B5B5BE":"#6B7684"}}>무료 직접 등록은 {quota?.itemLimit ?? 3}개까지 가능합니다. 실물 SafeTag QR을 구매하거나 이미 보유한 실물 QR을 스캔해 등록하면 추가 한도 없이 이용할 수 있습니다.</p>
        <div style={{display:"flex",gap:8}}>
          <button type="button" onClick={()=>{setShowQuotaDialog(false);navigate("/scan")}} style={{flex:1,height:44,border:0,borderRadius:11,background:"#3182F6",color:"#FFFFFF",fontWeight:700}}>실물 QR 스캔</button>
          <button type="button" onClick={()=>{setShowQuotaDialog(false);navigate("/qr-order")}} style={{flex:1,height:44,border:"1px solid #D0D5DD",borderRadius:11,background:"transparent",color:isDark?"#F4F4F6":"#344054",fontWeight:700}}>구매 안내</button>
        </div>
        <button type="button" onClick={()=>setShowQuotaDialog(false)} className="w-full" style={{marginTop:10,height:40,border:0,background:"transparent",color:"#8B95A1"}}>닫기</button>
      </section>
    </div>}
    <div style={{position:"fixed",bottom:0,left:0,right:0,zIndex:40,backgroundColor:isDark?"#101013":"#FFFFFF",borderTop:isDark?"1px solid #26262E":"1px solid #F2F4F6",padding:"12px 20px calc(16px + env(safe-area-inset-bottom))"}}><div style={{maxWidth:"480px",margin:"0 auto"}}><button type="button" onClick={() => { if (!tagId && quota && quota.itemCount >= quota.itemLimit) setShowQuotaDialog(true); else void handleSubmit(onSubmit)() }} disabled={!canSubmit||isSubmitting||(!tagId&&(quotaLoading||!quota))} className="w-full" style={{height:52,border:0,borderRadius:14,backgroundColor:!canSubmit||isSubmitting?(isDark?"#2C2C35":"#D1D6DB"):"#3182F6",color:"#FFFFFF",fontSize:16,fontWeight:700,cursor:!canSubmit||isSubmitting?"not-allowed":"pointer"}}>{isSubmitting?"등록 중...":!tagId&&quota&&quota.itemCount>=quota.itemLimit?"스티커로 확장":"등록하고 QR 코드 받기"}</button></div></div>
  </div>
}