import { useState, useRef } from "react"
import { useForm, Controller } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { Link, useLocation } from "wouter"
import {
  Upload, X, ImagePlus, CheckCircle2,
  Package, Tag, Palette, FileText, Type, Info, QrCode,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { StatusAlert } from "@/components/ui/feedback"
import { PageHeader } from "@/components/ui/page-header"
import { ITEM_CATEGORIES, ACCEPTED_IMAGE_TYPES, type ItemCategory } from "@/constants"
import { validateImageFile } from "@/lib/image"
import { useCreateItem, useQrStickerStatus } from "@/hooks/use-items"
import type { QrDesign } from "@/lib/qr"

const formSchema = z.object({
  name: z.string().min(1, "물건 이름을 입력해주세요.").max(50, "최대 50자 이내로 입력해주세요."),
  description: z.string().max(300, "최대 300자 이내로 입력해주세요.").optional(),
  category: z.string().min(1, "카테고리를 선택해주세요."),
  color: z.string().max(20).optional(),
})

type FormData = z.infer<typeof formSchema>

const categoryLabel = (cat: string) =>
  ITEM_CATEGORIES.find((c) => c.value === cat)?.label ?? cat

const QR_DESIGNS: Array<{ value: QrDesign; label: string; description: string }> = [
  { value: "basic", label: "기본형", description: "일반 사각형 모듈" },
  { value: "rounded", label: "라운드형", description: "둥근 모서리 모듈" },
  { value: "dots", label: "도트형", description: "원형 점 모듈" },
]

const UPLOAD_STAGE_LABEL: Record<string, string> = {
  compressing: "이미지 최적화 중...",
  uploading: "이미지 업로드 중...",
  saving: "물건 정보 저장 중...",
}

export default function RegisterPage() {
  const [, navigate] = useLocation()
  const [photoFile, setPhotoFile] = useState<File | null>(null)
  const [photoPreview, setPhotoPreview] = useState<string | null>(null)
  const [photoError, setPhotoError] = useState<string | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [createdItemId, setCreatedItemId] = useState<string | null>(null)
  const [qrToken] = useState(() => new URLSearchParams(window.location.search).get("qr")?.trim() ?? "")
  const [createdItemName, setCreatedItemName] = useState<string>("")
  const [progress, setProgress] = useState(0)
  const [stage, setStage] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const createItem = useCreateItem()
  const hasValidQrToken = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(qrToken)
  const { data: stickerStatus, isLoading: stickerStatusLoading } = useQrStickerStatus(hasValidQrToken ? qrToken : undefined)

  const {
    register,
    handleSubmit,
    control,
    watch,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: { name: "", description: "", category: "", color: "" },
  })

  const watchedCategory = watch("category")
  const watchedName = watch("name")
  const isSubmitting = createItem.isPending
  const canRegister = stickerStatus === "delivered"
  const applyPhotoFile = (file: File) => {
    const validationError = validateImageFile(file)
    if (validationError) {
      setPhotoError(validationError)
      return
    }
    setPhotoError(null)
    setPhotoFile(file)
    const reader = new FileReader()
    reader.onloadend = () => setPhotoPreview(reader.result as string)
    reader.readAsDataURL(file)
  }

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) applyPhotoFile(file)
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    const file = e.dataTransfer.files?.[0]
    if (file) applyPhotoFile(file)
  }

  const removePhoto = () => {
    setPhotoFile(null)
    setPhotoPreview(null)
    setPhotoError(null)
    if (fileInputRef.current) fileInputRef.current.value = ""
  }

  const onSubmit = async (data: FormData) => {
    setProgress(0)
    setSubmitError(null)
    setStage(photoFile ? "compressing" : "saving")
    const item = await createItem.mutateAsync({
      name: data.name,
      description: data.description,
      category: data.category as ItemCategory,
      color: data.color,
      qrToken,
      photo: photoFile,
      onProgress: (nextStage, percent) => {
        setStage(nextStage)
        setProgress(percent)
      },
    }).catch((error: unknown) => {
      setSubmitError(error instanceof Error ? error.message : "물건 등록에 실패했습니다. 잠시 후 다시 시도해주세요.")
      return null
    })

    if (item) {
      setCreatedItemId(item.id)
      setCreatedItemName(item.name)
    }
    setStage(null)
  }

  if (!hasValidQrToken || (!stickerStatusLoading && !canRegister && !createdItemId)) {
    return (
      <div className="mx-auto max-w-xl animate-fade-in py-8">
        <Card className="overflow-hidden rounded-3xl border-primary/15 shadow-soft-lg">
          <CardContent className="flex flex-col items-center gap-5 p-8 text-center sm:p-10">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary"><QrCode className="h-8 w-8" /></div>
            <div className="space-y-2">
              <h1 className="text-xl font-bold">SafeTag QR 스티커가 필요합니다</h1>
              <p className="text-sm leading-6 text-muted-foreground">SafeTag에서 구매하고 배송 처리된 실물 QR 스티커만 물건에 연결할 수 있습니다.</p>
            </div>
            <Link href="/dashboard/items"><Button variant="outline">내 물건으로 돌아가기</Button></Link>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (createdItemId) {
    return (
      <div className="max-w-xl mx-auto animate-fade-in">
        <div className="flex flex-col items-center text-center space-y-6 py-12">
          <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-success/10 animate-scale-in">
            <CheckCircle2 className="h-10 w-10 text-success" />
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl font-extrabold">등록 완료!</h1>
            <p className="text-muted-foreground leading-relaxed">
              <strong className="text-foreground">{createdItemName}</strong>이 성공적으로 등록되었습니다.
              <br />
              SafeTag QR 스티커가 이 물건에 연결되었습니다. 스티커는 이미 물건에 붙어 있으므로 별도 출력이 필요하지 않습니다.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 w-full max-w-xs">
            <Link href={`/dashboard/items?item=${encodeURIComponent(createdItemId)}&view=qr`} className="flex-1">
              <Button className="w-full gap-2">
                <QrCode className="h-4 w-4" />
                QR코드 보기
              </Button>
            </Link>
            <Link href="/dashboard/items" className="flex-1">
              <Button variant="outline" className="w-full">
                내 물건 보기
              </Button>
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6 animate-fade-in">
      <PageHeader
        title="물건 등록"
        description="새 물품을 등록하고 QR 태그를 연결하세요."
      />

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {/* Photo upload */}
        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-base flex items-center gap-2">
              <ImagePlus className="h-4 w-4" />
              사진 업로드
              <Badge variant="muted" className="text-xs ml-auto">선택사항</Badge>
            </CardTitle>
            <CardDescription>물건 사진을 업로드하면 분실 시 더 쉽게 찾을 수 있어요.</CardDescription>
          </CardHeader>
          <CardContent>
            <div
              className={`relative border-2 border-dashed rounded-2xl transition-all ${
                photoPreview
                  ? "border-primary/30 bg-primary/5"
                  : isDragging
                    ? "border-primary bg-primary/5"
                    : "border-border hover:border-primary/50 hover:bg-muted/30 cursor-pointer"
              }`}
              onDrop={handleDrop}
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true) }}
              onDragLeave={() => setIsDragging(false)}
              role={!photoPreview ? "button" : undefined}
              tabIndex={!photoPreview ? 0 : undefined}
              aria-label={!photoPreview ? "물건 사진 업로드" : undefined}
              onKeyDown={(e) => { if (!photoPreview && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); fileInputRef.current?.click() } }}
              onClick={() => !photoPreview && fileInputRef.current?.click()}
            >
              {photoPreview ? (
                <div className="relative">
                  <img
                    src={photoPreview}
                    alt="Preview"
                    className="w-full h-56 object-cover rounded-2xl"
                  />
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); removePhoto() }}
                    className="absolute top-3 right-3 flex h-9 w-9 items-center justify-center rounded-xl bg-background/80 backdrop-blur-sm hover:bg-background shadow-soft transition-colors"
                    aria-label="사진 삭제"
                  >
                    <X className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); fileInputRef.current?.click() }}
                    className="absolute bottom-3 right-3 flex items-center gap-1.5 rounded-xl bg-background/80 backdrop-blur-sm hover:bg-background shadow-soft px-3 py-2 text-xs font-medium transition-colors"
                  >
                    <ImagePlus className="h-3.5 w-3.5" />
                    사진 변경
                  </button>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-12 gap-3 text-center px-4">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-muted">
                    <Upload className="h-6 w-6 text-muted-foreground" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-foreground">드래그하거나 클릭하여 업로드</p>
                    <p className="text-xs text-muted-foreground mt-1">PNG, JPG, WEBP 최대 5MB</p>
                  </div>
                </div>
              )}
            </div>
            {photoError && (
              <p className="text-xs text-destructive mt-2">{photoError}</p>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept={ACCEPTED_IMAGE_TYPES.join(",")}
              className="hidden"
              onChange={handlePhotoChange}
            />
          </CardContent>
        </Card>

        {/* Basic info */}
        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-base flex items-center gap-2">
              <Info className="h-4 w-4" />
              기본 정보
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Name */}
            <div className="space-y-2">
              <Label htmlFor="name" className="flex items-center gap-2">
                <Type className="h-3.5 w-3.5" />
                물건 이름 <span className="text-destructive">*</span>
              </Label>
              <Input
                id="name"
                placeholder="예: MacBook Pro, 노스페이스 백팩"
                maxLength={50}
                {...register("name")}
                aria-invalid={!!errors.name}
              />
              {errors.name && (
                <p className="text-xs text-destructive">{errors.name.message}</p>
              )}
            </div>

            {/* Description */}
            <div className="space-y-2">
              <Label htmlFor="description" className="flex items-center gap-2">
                <FileText className="h-3.5 w-3.5" />
                설명
                <Badge variant="muted" className="text-xs">선택사항</Badge>
              </Label>
              <Textarea
                id="description"
                placeholder="물건의 특징을 자세히 적어주세요. 예: 실버 색상, 뒷면에 스티커 있음"
                rows={3}
                maxLength={300}
                {...register("description")}
                aria-invalid={!!errors.description}
              />
              {errors.description && (
                <p className="text-xs text-destructive">{errors.description.message}</p>
              )}
            </div>

            {/* Category */}
            <div className="space-y-2">
              <Label className="flex items-center gap-2">
                <Tag className="h-3.5 w-3.5" />
                카테고리 <span className="text-destructive">*</span>
              </Label>
              <Controller
                name="category"
                control={control}
                render={({ field }) => (
                  <Select onValueChange={field.onChange} value={field.value}>
                    <SelectTrigger aria-invalid={!!errors.category}>
                      <SelectValue placeholder="카테고리를 선택하세요" />
                    </SelectTrigger>
                    <SelectContent>
                      {ITEM_CATEGORIES.map((cat) => (
                        <SelectItem key={cat.value} value={cat.value}>
                          {cat.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              {errors.category && (
                <p className="text-xs text-destructive">{errors.category.message}</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Optional info */}
        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-base flex items-center gap-2">
              <Palette className="h-4 w-4" />
              추가 정보
              <Badge variant="muted" className="text-xs ml-auto">선택사항</Badge>
            </CardTitle>
            <CardDescription>색상을 입력하면 분실 시 더 쉽게 확인할 수 있어요.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <Label htmlFor="color" className="flex items-center gap-2">
                <Palette className="h-3.5 w-3.5" />
                색상
              </Label>
              <Input
                id="color"
                placeholder="예: 검정, 실버"
                maxLength={20}
                {...register("color")}
              />
            </div>
          </CardContent>
        </Card>

        {/* Preview */}
        {(watchedName || watchedCategory) && (
          <Card className="border-primary/20 bg-primary/5">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">미리보기</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-3">
                {photoPreview ? (
                  <img src={photoPreview} alt="" className="h-12 w-12 rounded-xl object-cover shrink-0" />
                ) : (
                  <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                    <Package className="h-6 w-6 text-primary" />
                  </div>
                )}
                <div>
                  <p className="font-semibold">{watchedName || "물건 이름"}</p>
                  <p className="text-xs text-muted-foreground">
                    {watchedCategory ? categoryLabel(watchedCategory) : "카테고리 없음"}
                  </p>
                </div>
                <Badge variant="success" className="ml-auto">등록됨</Badge>
              </div>
            </CardContent>
          </Card>
        )}

        <StatusAlert variant="info" title="안내">
          구매한 SafeTag QR을 연결한 뒤 물건에 부착하세요. QR은 구매자 계정에 배정된 고유 QR입니다.
          누군가 스캔하면 개인정보 없이 연락받을 수 있습니다.
        </StatusAlert>

        {/* Upload progress */}
        {isSubmitting && stage && (
          <div className="space-y-2 rounded-2xl border border-border p-4 animate-fade-in">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium">{UPLOAD_STAGE_LABEL[stage] ?? "처리 중..."}</span>
              <span className="text-muted-foreground">{progress}%</span>
            </div>
            <Progress value={progress} />
          </div>
        )}

        {/* Submit */}
        {submitError && (
          <div role="alert" aria-live="assertive" className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
            <p className="font-semibold">물건을 등록하지 못했습니다.</p>
            <p className="mt-1 break-words">{submitError}</p>
          </div>
        )}
        <div className="flex flex-col sm:flex-row gap-3 pb-4">
          <Link href="/dashboard/items" className="sm:w-auto">
            <Button variant="outline" className="w-full sm:w-auto" disabled={isSubmitting} type="button">
              취소
            </Button>
          </Link>
          <Button
            type="submit"
            className="flex-1 gap-2"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                등록 중...
              </>
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4" />
                물건 등록하기
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  )
}
