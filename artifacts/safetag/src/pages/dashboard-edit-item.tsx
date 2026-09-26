import { useEffect, useRef, useState } from "react"
import { Link, useLocation } from "wouter"
import { ArrowLeft, ImagePlus, Package, Palette, FileText, Tag, Type, Upload, X } from "lucide-react"
import { useForm, Controller } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { StatusAlert } from "@/components/ui/feedback"
import { ITEM_CATEGORIES, ITEM_STATUSES, ACCEPTED_IMAGE_TYPES, type ItemCategory, type ItemStatus } from "@/constants"
import { validateImageFile } from "@/lib/image"
import { useItem, useUpdateItem } from "@/hooks/use-items"

const formSchema = z.object({
  name: z.string().min(1, "물건 이름을 입력해주세요.").max(50, "최대 50자 이내로 입력해주세요."),
  description: z.string().max(300, "최대 300자 이내로 입력해주세요.").optional(),
  category: z.string().min(1, "카테고리를 선택해주세요."),
  brand: z.string().max(50, "최대 50자 이내로 입력해주세요.").optional(),
  color: z.string().max(20, "최대 20자 이내로 입력해주세요.").optional(),
  status: z.string().min(1, "상태를 선택해주세요."),
})

type FormData = z.infer<typeof formSchema>

export default function EditItemPage({ itemId: itemIdProp }: { itemId?: string }) {
  const [, navigate] = useLocation()
  const itemId = itemIdProp ?? new URLSearchParams(window.location.search).get("edit") ?? undefined
  const { data: item, isLoading, isError } = useItem(itemId)
  const updateItem = useUpdateItem()
  const [photoFile, setPhotoFile] = useState<File | null>(null)
  const [photoPreview, setPhotoPreview] = useState<string | null>(null)
  const [photoError, setPhotoError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const { register, handleSubmit, control, reset, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: { name: "", description: "", category: "", brand: "", color: "", status: "active" },
  })

  useEffect(() => {
    if (!item) return

    // 기존 데이터가 category value(예: "electronics")가 아닌
    // 표시명(예: "전자기기")으로 저장된 경우에도 Select가 현재 값을
    // 정확히 인식하도록 value를 정규화한다.
    const categoryValue =
      ITEM_CATEGORIES.find((category) => category.value === item.category)?.value ??
      ITEM_CATEGORIES.find((category) => category.label === item.category)?.value ??
      ""

    reset({
      name: item.name,
      description: item.description,
      category: categoryValue,
      brand: item.brand ?? "",
      color: item.color ?? "",
      status: item.status,
    })
    setPhotoFile(null)
    setPhotoPreview(item.imageUrl ?? null)
  }, [item, reset])

  const applyPhotoFile = (file: File) => {
    const validationError = validateImageFile(file)
    if (validationError) { setPhotoError(validationError); return }
    setPhotoError(null)
    setPhotoFile(file)
    const reader = new FileReader()
    reader.onloadend = () => setPhotoPreview(reader.result as string)
    reader.readAsDataURL(file)
  }

  const onSubmit = async (data: FormData) => {
    if (!item) return
    try {
      await updateItem.mutateAsync({
        id: item.id,
        name: data.name,
        description: data.description,
        category: data.category as ItemCategory,
        brand: data.brand,
        color: data.color,
        status: data.status as ItemStatus,
        photo: photoFile,
      })
      navigate("/dashboard/items")
    } catch {
      // useUpdateItem shows the user-facing error toast.
    }
  }

  if (!itemId) return <div className="max-w-2xl mx-auto"><StatusAlert variant="error" title="물건을 찾을 수 없습니다.">수정할 물건이 지정되지 않았습니다.</StatusAlert></div>
  if (isLoading) return <div className="max-w-2xl mx-auto py-12 text-center text-sm text-muted-foreground">물건 정보를 불러오는 중...</div>
  if (isError || !item) return <div className="max-w-2xl mx-auto"><StatusAlert variant="error" title="물건을 불러오지 못했습니다.">본인의 물건만 수정할 수 있습니다.</StatusAlert><Link href="/dashboard/items" className="inline-block mt-4"><Button variant="outline">물건 목록으로</Button></Link></div>

  return (
    <div className="max-w-2xl mx-auto animate-fade-in">
      <div className="flex items-center gap-3 mb-6">
        <Link href="/dashboard/items"><Button variant="ghost" size="icon" className="rounded-xl"><ArrowLeft className="h-5 w-5" /></Button></Link>
        <div><h1 className="text-2xl font-extrabold">물건 수정</h1><p className="text-sm text-muted-foreground">등록된 물건 정보를 수정하세요.</p></div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <Card>
          <CardHeader className="pb-4"><CardTitle className="text-base flex items-center gap-2"><ImagePlus className="h-4 w-4" />사진</CardTitle><CardDescription>새 사진을 선택하지 않으면 현재 사진을 유지합니다.</CardDescription></CardHeader>
          <CardContent>
            <div className="relative border-2 border-dashed rounded-2xl border-border hover:border-primary/50 transition-all">
              {photoPreview ? <div className="relative"><img src={photoPreview} alt={item.name} className="w-full h-56 object-cover rounded-2xl" /><button type="button" onClick={() => { setPhotoFile(null); setPhotoPreview(item.imageUrl ?? null) }} className="absolute top-3 right-3 flex h-9 w-9 items-center justify-center rounded-xl bg-background/80 backdrop-blur-sm shadow-soft"><X className="h-4 w-4" /></button></div> : <div className="flex flex-col items-center justify-center py-12 gap-3 text-center"><Package className="h-10 w-10 text-muted-foreground/50" /><p className="text-sm text-muted-foreground">현재 등록된 사진이 없습니다.</p></div>}
            </div>
            <div className="mt-3 flex justify-end"><Button type="button" variant="outline" size="sm" onClick={() => fileInputRef.current?.click()} className="gap-2"><Upload className="h-4 w-4" />사진 변경</Button></div>
            {photoError && <p className="text-xs text-destructive mt-2">{photoError}</p>}
            <input ref={fileInputRef} type="file" accept={ACCEPTED_IMAGE_TYPES.join(",")} className="hidden" onChange={(e) => { const file = e.target.files?.[0]; if (file) applyPhotoFile(file) }} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-4"><CardTitle className="text-base flex items-center gap-2"><FileText className="h-4 w-4" />기본 정보</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2"><Label htmlFor="name"><Type className="h-3.5 w-3.5 inline mr-2" />물건 이름</Label><Input id="name" maxLength={50} {...register("name")} aria-invalid={!!errors.name} />{errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}</div>
            <div className="space-y-2"><Label htmlFor="description"><FileText className="h-3.5 w-3.5 inline mr-2" />설명</Label><Textarea id="description" rows={3} maxLength={300} {...register("description")} />{errors.description && <p className="text-xs text-destructive">{errors.description.message}</p>}</div>
            <div className="space-y-2"><Label><Tag className="h-3.5 w-3.5 inline mr-2" />카테고리</Label><Controller name="category" control={control} render={({ field }) => <Select value={field.value} onValueChange={field.onChange}><SelectTrigger><SelectValue placeholder="카테고리를 선택하세요" /></SelectTrigger><SelectContent>{ITEM_CATEGORIES.map((cat) => <SelectItem key={cat.value} value={cat.value}>{cat.label}</SelectItem>)}</SelectContent></Select>} />{errors.category && <p className="text-xs text-destructive">{errors.category.message}</p>}</div>
            <div className="space-y-2"><Label htmlFor="brand">브랜드</Label><Input id="brand" maxLength={50} placeholder="예: Apple" {...register("brand")} /></div>
            <div className="space-y-2"><Label htmlFor="color"><Palette className="h-3.5 w-3.5 inline mr-2" />색상</Label><Input id="color" maxLength={20} {...register("color")} /></div>
            <div className="space-y-2"><Label>상태</Label><Controller name="status" control={control} render={({ field }) => <Select value={field.value} onValueChange={field.onChange}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{Object.entries(ITEM_STATUSES).map(([value, info]) => <SelectItem key={value} value={value}>{info.label}</SelectItem>)}</SelectContent></Select>} /></div>
          </CardContent>
        </Card>

        <Card className="border-primary/20 bg-primary/5"><CardContent className="p-4 flex items-start gap-3"><Badge variant="muted">QR 유지</Badge><p className="text-xs text-muted-foreground leading-relaxed">물건 정보를 수정해도 기존 QR token은 변경되지 않습니다.</p></CardContent></Card>

        <div className="flex flex-col-reverse sm:flex-row gap-3 sm:justify-end"><Link href="/dashboard/items"><Button type="button" variant="outline" className="w-full sm:w-auto">취소</Button></Link><Button type="submit" disabled={updateItem.isPending} className="w-full sm:w-auto">{updateItem.isPending ? "저장 중..." : "변경사항 저장"}</Button></div>
      </form>
    </div>
  )
}
