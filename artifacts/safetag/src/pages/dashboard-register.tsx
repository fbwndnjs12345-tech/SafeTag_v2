import { useRef, useState, type CSSProperties } from "react"
import { Link, useLocation } from "wouter"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { ArrowLeft, Camera, CheckCircle2, QrCode, X } from "lucide-react"
import { ITEM_CATEGORIES, ACCEPTED_IMAGE_TYPES, type ItemCategory } from "@/constants"
import { validateImageFile } from "@/lib/image"
import { useCreateItem, useQrStickerStatus } from "@/hooks/use-items"

const formSchema = z.object({
  name: z.string().min(1, "물건 이름을 입력해주세요.").max(50, "최대 50자 이내로 입력해주세요."),
  description: z.string().max(300, "최대 300자 이내로 입력해주세요.").optional(),
  category: z.string().min(1, "카테고리를 선택해주세요."),
  color: z.string().max(20).optional(),
})
type FormData = z.infer<typeof formSchema>
const palette = { page:"#F2F4F6", white:"#FFFFFF", ink:"#191F28", blue:"#3182F6", muted:"#6B7684", subtle:"#8B95A1", line:"#E5E8EB", red:"#F04452" }
const quickCategories: Array<{value:ItemCategory;label:string}> = [
  {value:"bag",label:"가방"},{value:"electronics",label:"전자기기"},{value:"wallet",label:"지갑·카드"},{value:"keys",label:"열쇠·차키"},{value:"other",label:"우산·기타"},
]
const quickMemos = ["습득 시 연락 부탁드립니다. 사례하겠습니다.","안전하게 보관해 주시면 감사하겠습니다."]

export default function RegisterPage() {
  const [, navigate] = useLocation()
  const [photoFile,setPhotoFile] = useState<File|null>(null)
  const [photoPreview,setPhotoPreview] = useState<string|null>(null)
  const [photoError,setPhotoError] = useState<string|null>(null)
  const [createdItemId,setCreatedItemId] = useState<string|null>(null)
  const [createdItemName,setCreatedItemName] = useState("")
  const [progress,setProgress] = useState(0)
  const [stage,setStage] = useState<string|null>(null)
  const [submitError,setSubmitError] = useState<string|null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [qrToken] = useState(() => new URLSearchParams(window.location.search).get("qr")?.trim() ?? "")
  const createItem = useCreateItem()
  const hasValidQrToken = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(qrToken)
  const {data:stickerStatus,isLoading:stickerStatusLoading} = useQrStickerStatus(hasValidQrToken ? qrToken : undefined)
  const {register,handleSubmit,watch,setValue,formState:{errors}} = useForm<FormData>({
    resolver:zodResolver(formSchema),
    defaultValues:{name:"",description:"",category:"",color:""},
  })
  const selectedCategory = watch("category")
  const isSubmitting = createItem.isPending
  const canRegister = stickerStatus === "delivered"
  const categoryName = (value:string) => ITEM_CATEGORIES.find(item=>item.value===value)?.label ?? value
  const applyPhoto = (file:File) => {
    const error = validateImageFile(file)
    if(error){setPhotoError(error);return}
    setPhotoError(null);setPhotoFile(file)
    const reader = new FileReader()
    reader.onloadend = () => setPhotoPreview(reader.result as string)
    reader.readAsDataURL(file)
  }
  const onSubmit = async (data:FormData) => {
    setSubmitError(null);setProgress(0);setStage(photoFile ? "compressing" : "saving")
    try {
      const item = await createItem.mutateAsync({
        name:data.name.trim(),description:data.description,category:data.category as ItemCategory,color:data.color,
        qrToken,photo:photoFile,
        onProgress:(nextStage,percent)=>{setStage(nextStage);setProgress(percent)},
      })
      setCreatedItemId(item.id);setCreatedItemName(item.name)
    } catch(error) {
      setSubmitError(error instanceof Error ? error.message : "물건 등록에 실패했습니다. 잠시 후 다시 시도해주세요.")
    } finally {setStage(null)}
  }
  const cardStyle:CSSProperties = {backgroundColor:palette.white,borderRadius:22,boxSizing:"border-box",boxShadow:"0 1px 3px rgba(0,0,0,.025)"}
  const inputStyle:CSSProperties = {width:"100%",height:48,border:0,outline:"none",borderRadius:14,backgroundColor:palette.page,padding:"0 16px",fontSize:15,color:palette.ink,boxSizing:"border-box",fontFamily:"inherit"}
  if(!hasValidQrToken || (!stickerStatusLoading && !canRegister && !createdItemId)) return <main style={{minHeight:"100dvh",backgroundColor:palette.page,padding:"24px 20px",boxSizing:"border-box",fontFamily:"Pretendard Variable, Pretendard, sans-serif",color:palette.ink}}><div style={{...cardStyle,maxWidth:440,margin:"80px auto 0",padding:28,textAlign:"center"}}><span style={{width:64,height:64,borderRadius:20,backgroundColor:"#E8F3FF",color:palette.blue,display:"inline-flex",alignItems:"center",justifyContent:"center"}}><QrCode size={30}/></span><h1 style={{fontSize:20,fontWeight:800,margin:"18px 0 8px"}}>SafeTag QR 스티커가 필요합니다</h1><p style={{fontSize:14,lineHeight:1.65,color:palette.muted,margin:"0 0 20px"}}>구매 후 배송 처리된 실물 QR 스티커만 물건에 연결할 수 있습니다.</p><Link href="/dashboard/items" style={{display:"inline-flex",alignItems:"center",justifyContent:"center",height:46,padding:"0 18px",borderRadius:14,backgroundColor:palette.ink,color:palette.white,textDecoration:"none",fontSize:14,fontWeight:700}}>내 소지품으로 돌아가기</Link></div></main>
  if(createdItemId) return <main style={{minHeight:"100dvh",backgroundColor:palette.page,padding:"24px 20px",boxSizing:"border-box",fontFamily:"Pretendard Variable, Pretendard, sans-serif",color:palette.ink}}><div style={{...cardStyle,maxWidth:440,margin:"64px auto 0",padding:28,textAlign:"center"}}><span style={{width:68,height:68,borderRadius:22,backgroundColor:"#E8F8F0",color:"#00B06B",display:"inline-flex",alignItems:"center",justifyContent:"center"}}><CheckCircle2 size={34}/></span><h1 style={{fontSize:22,fontWeight:800,margin:"18px 0 8px"}}>등록 완료!</h1><p style={{fontSize:14,lineHeight:1.7,color:palette.muted,margin:"0 0 22px"}}><strong style={{color:palette.ink}}>{createdItemName}</strong>이 등록되었습니다. 구매한 QR 스티커가 물건에 연결되었습니다.</p><Link href={"/dashboard/items?item="+encodeURIComponent(createdItemId)+"&view=qr"} style={{height:50,borderRadius:15,backgroundColor:palette.blue,color:palette.white,textDecoration:"none",display:"flex",alignItems:"center",justifyContent:"center",fontWeight:700,fontSize:15}}>QR 코드 확인</Link><button type="button" onClick={()=>navigate("/dashboard/items")} style={{width:"100%",height:48,marginTop:9,border:0,background:"transparent",color:palette.muted,fontSize:14,fontWeight:600}}>내 소지품으로</button></div></main>
  return <div style={{minHeight:"100dvh",backgroundColor:palette.page,color:palette.ink,fontFamily:"Pretendard Variable, Pretendard, Inter, sans-serif",WebkitFontSmoothing:"antialiased",paddingBottom:"calc(100px + env(safe-area-inset-bottom))",boxSizing:"border-box"}}>
    <header style={{position:"sticky",top:0,zIndex:20,height:56,backgroundColor:palette.page,display:"flex",alignItems:"center",gap:12,padding:"0 20px",boxSizing:"border-box"}}><button type="button" aria-label="뒤로가기" onClick={()=>navigate("/dashboard/items")} style={{width:36,height:36,border:0,borderRadius:12,backgroundColor:palette.white,color:palette.ink,display:"flex",alignItems:"center",justifyContent:"center"}}><ArrowLeft size={19}/></button><h1 style={{fontSize:18,fontWeight:800,margin:0}}>새 소지품 등록</h1></header>
    <form onSubmit={handleSubmit(onSubmit)} style={{maxWidth:480,width:"100%",margin:"0 auto",padding:"12px 20px 24px",boxSizing:"border-box"}}>
      <section style={{...cardStyle,padding:24,textAlign:"center"}}>
        <input ref={fileInputRef} type="file" accept={ACCEPTED_IMAGE_TYPES.join(",")} onChange={e=>{const file=e.target.files?.[0];if(file)applyPhoto(file)}} style={{display:"none"}}/>
        <button type="button" onClick={()=>fileInputRef.current?.click()} aria-label="물건 사진 선택" style={{width:96,height:96,borderRadius:24,backgroundColor:palette.page,border:"1px dashed #D5DAE0",padding:0,overflow:"hidden",display:"inline-flex",alignItems:"center",justifyContent:"center",position:"relative",color:palette.muted}}>
          {photoPreview ? <img src={photoPreview} alt="물건 사진 미리보기" style={{width:"100%",height:"100%",objectFit:"cover"}}/> : <Camera size={30} strokeWidth={1.7}/>}
        </button>
        <div style={{marginTop:12,fontSize:14,fontWeight:700}}>물건 사진 추가 <span style={{fontSize:12,fontWeight:500,color:palette.subtle}}>(선택)</span></div>
        <p style={{fontSize:12,color:palette.subtle,margin:"5px 0 0"}}>PNG, JPG, WEBP · 최대 5MB</p>
        {photoPreview && <button type="button" onClick={()=>{setPhotoFile(null);setPhotoPreview(null);if(fileInputRef.current)fileInputRef.current.value=""}} style={{marginTop:10,border:0,background:"transparent",color:palette.red,fontSize:12,fontWeight:700}}>사진 삭제</button>}
        {photoError && <p role="alert" style={{fontSize:12,color:palette.red,margin:"10px 0 0"}}>{photoError}</p>}
      </section>
      <section style={{...cardStyle,padding:20,marginTop:14}}>
        <h2 style={{fontSize:15,fontWeight:800,margin:"0 0 18px"}}>기본 정보</h2>
        <label htmlFor="item-name" style={{display:"block",fontSize:13,fontWeight:700,marginBottom:8}}>물건 이름 <span style={{color:palette.red}}>*</span></label>
        <input id="item-name" maxLength={50} placeholder="예: 에어팟 프로, 검정 백팩" {...register("name")} aria-invalid={!!errors.name} style={{...inputStyle,border:errors.name?"1px solid "+palette.red:0}}/>
        {errors.name && <p style={{fontSize:12,color:palette.red,margin:"6px 0 0"}}>{errors.name.message}</p>}
        <div style={{marginTop:20}}>
          <div style={{fontSize:13,fontWeight:700,marginBottom:9}}>카테고리 <span style={{color:palette.red}}>*</span></div>
          <div role="group" aria-label="카테고리 선택" style={{display:"flex",flexDirection:"row",flexWrap:"wrap",gap:7}}>
            {quickCategories.map(cat=>{const active=selectedCategory===cat.value;return <button key={cat.value} type="button" aria-pressed={active} onClick={()=>setValue("category",cat.value,{shouldValidate:true,shouldDirty:true})} style={{height:36,padding:"0 12px",borderRadius:9999,border:"1px solid "+(active?palette.ink:palette.line),backgroundColor:active?palette.ink:palette.white,color:active?palette.white:palette.muted,fontSize:12.5,fontWeight:active?700:600}}>{cat.label}</button>})}
          </div>
          {errors.category && <p style={{fontSize:12,color:palette.red,margin:"7px 0 0"}}>{errors.category.message}</p>}
        </div>
        <div style={{marginTop:20}}>
          <label htmlFor="item-color" style={{display:"block",fontSize:13,fontWeight:700,marginBottom:8}}>색상 <span style={{fontSize:11,fontWeight:500,color:palette.subtle}}>(선택)</span></label>
          <input id="item-color" maxLength={20} placeholder="예: 검정, 실버" {...register("color")} style={inputStyle}/>
        </div>
        <div style={{marginTop:20}}>
          <label htmlFor="item-description" style={{display:"block",fontSize:13,fontWeight:700,marginBottom:8}}>습득자에게 보여줄 반환 메모 <span style={{fontSize:11,fontWeight:500,color:palette.subtle}}>(선택)</span></label>
          <textarea id="item-description" rows={3} maxLength={300} placeholder="물건의 특징이나 반환 방법을 적어주세요." {...register("description")} style={{...inputStyle,height:"auto",minHeight:88,padding:"13px 16px",resize:"vertical",lineHeight:1.55}}/>
          <div style={{display:"flex",flexDirection:"row",flexWrap:"wrap",gap:7,marginTop:9}}>
            {quickMemos.map(memo=><button key={memo} type="button" onClick={()=>setValue("description",memo,{shouldDirty:true,shouldValidate:true})} style={{border:"1px solid #DCEBFF",backgroundColor:"#F4F8FF",color:palette.blue,borderRadius:10,padding:"7px 9px",fontSize:11.5,fontWeight:600,textAlign:"left"}}>{memo}</button>)}
          </div>
          {errors.description && <p style={{fontSize:12,color:palette.red,margin:"6px 0 0"}}>{errors.description.message}</p>}
        </div>
      </section>
      {submitError && <div role="alert" style={{marginTop:14,padding:13,borderRadius:14,backgroundColor:"#FFF0F1",color:palette.red,fontSize:13,lineHeight:1.5}}>{submitError}</div>}
      {isSubmitting && <div style={{marginTop:14,padding:14,borderRadius:14,backgroundColor:palette.white}}><div style={{display:"flex",justifyContent:"space-between",fontSize:12,color:palette.muted,marginBottom:8}}><span>{stage==="compressing"?"사진 최적화 중...":stage==="uploading"?"사진 업로드 중...":"물건 정보 저장 중..."}</span><strong>{progress}%</strong></div><div style={{height:6,borderRadius:99,backgroundColor:palette.page,overflow:"hidden"}}><div style={{width:progress+"%",height:"100%",backgroundColor:palette.blue,transition:"width .2s"}}/></div></div>}
      <div style={{fontSize:11.5,color:palette.subtle,lineHeight:1.6,margin:"14px 2px 0"}}>구매한 SafeTag QR 스티커가 이 물건에 연결됩니다. 스캔한 사람은 이 메모를 확인하고 소유자에게 연락할 수 있습니다.</div>
    </form>
    <div style={{position:"fixed",bottom:0,left:0,right:0,padding:"12px 20px calc(16px + env(safe-area-inset-bottom))",backgroundColor:palette.white,borderTop:"1px solid "+palette.line,zIndex:30,boxSizing:"border-box"}}>
      <button type="button" onClick={handleSubmit(onSubmit)} disabled={isSubmitting||!canRegister} style={{width:"100%",maxWidth:440,margin:"0 auto",display:"flex",alignItems:"center",justifyContent:"center",height:54,border:0,borderRadius:16,backgroundColor:isSubmitting||!canRegister?"#A9C9F5":palette.blue,color:palette.white,fontSize:16,fontWeight:700,cursor:isSubmitting?"wait":"pointer"}}>{isSubmitting?"등록 중...":"등록하고 QR 코드 받기"}</button>
    </div>
  </div>
}