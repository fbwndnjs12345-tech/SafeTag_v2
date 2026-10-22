import { useState, useEffect } from "react"
import { useParams, useSearch, Link } from "wouter"
import {
  ArrowLeft, Download, Eye, EyeOff, FileImage,
  FileText, Package, ShieldOff, ShieldCheck, Loader2,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { StatusAlert } from "@/components/ui/feedback"
import { ITEM_CATEGORIES, ITEM_STATUSES } from "@/constants"
import { useItem, useSetQrActive } from "@/hooks/use-items"
import { generateQrDataUrl, downloadQrPng, downloadQrPdf, qrTokenToUrl, type QrDesign } from "@/lib/qr"
import { useLanguage } from "@/lib/language"
import { useToast } from "@/hooks/use-toast"

const categoryLabel = (cat: string, t: (value: string) => string) =>
  t(ITEM_CATEGORIES.find((c) => c.value === cat)?.label ?? cat)

const dateLabel = (iso: string, language: "ko" | "en") =>
  new Date(iso).toLocaleDateString(language === "en" ? "en-US" : "ko-KR", { year: "numeric", month: "long", day: "numeric" })

const QR_DESIGNS: Array<{ value: QrDesign; label: string; description: string }> = [
  { value: "basic", label: "기본형", description: "일반 사각형 모듈" },
  { value: "rounded", label: "라운드형", description: "둥근 모서리 모듈" },
  { value: "dots", label: "도트형", description: "원형 점 모듈" },
]

export default function ItemQrPage() {
  const { id: routeId } = useParams<{ id: string }>(); const search = useSearch(); const id = routeId ?? new URLSearchParams(search).get("item") ?? undefined
  const { data: item, isLoading, isError } = useItem(id)
  const setActive = useSetQrActive()
  const { language, t } = useLanguage()
  const { toast } = useToast()

  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null)
  const [revealToken, setRevealToken] = useState(false)
  const [downloading, setDownloading] = useState<string | null>(null)

  useEffect(() => {
    if (!item) return
    let cancelled = false
    generateQrDataUrl(item.qrToken, 480, item.qrDesign).then((url) => {
      if (!cancelled) setQrDataUrl(url)
    }).catch(() => {
      if (!cancelled) setQrDataUrl(null)
    })
    return () => { cancelled = true }
  }, [item?.qrToken, item?.qrDesign])

  if (isLoading) {
    return (
      <div className="max-w-xl mx-auto space-y-6 animate-fade-in">
        <div className="flex items-center gap-3">
          <Skeleton className="h-10 w-10 rounded-xl" />
          <Skeleton className="h-6 w-32" />
        </div>
        <Card>
          <CardContent className="p-8 flex flex-col items-center gap-4">
            <Skeleton className="h-64 w-64 rounded-2xl" />
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-4 w-24" />
          </CardContent>
        </Card>
      </div>
    )
  }

  if (isError || !item) {
    return (
      <div className="max-w-xl mx-auto animate-fade-in">
        <StatusAlert variant="error" title={t("물건을 찾을 수 없습니다")}>
          {t("삭제되었거나 접근 권한이 없는 물건입니다.")}
        </StatusAlert>
        <Link href="/dashboard/items" className="inline-block mt-4">
          <Button variant="outline" className="gap-2">
            <ArrowLeft className="h-4 w-4" />
            {t("내 물건으로 돌아가기")}
          </Button>
        </Link>
      </div>
    )
  }

  const statusInfo = ITEM_STATUSES[item.status]
  const badgeVariant: "success" | "destructive" | "default" =
    item.status === "active" ? "success" : item.status === "lost" ? "destructive" : "default"

  const handleDownload = async (kind: "png" | "png-hd" | "pdf") => {
    setDownloading(kind)
    try {
      if (kind === "png") await downloadQrPng(item.qrToken, item.name, false, item.qrDesign)
      else if (kind === "png-hd") await downloadQrPng(item.qrToken, item.name, true, item.qrDesign)
      else await downloadQrPdf(item.qrToken, item.name, item.qrDesign)
    } catch (error) {
      toast({ title: t("QR코드 다운로드에 실패했습니다"), description: error instanceof Error ? error.message : t("잠시 후 다시 시도해주세요"), variant: "destructive" })
    } finally {
      setDownloading(null)
    }
  }

  const handleToggleActive = () => {
    setActive.mutate({ id: item.id, active: !item.qrActive })
  }

  const designInfo = QR_DESIGNS.find((option) => option.value === item.qrDesign) ?? QR_DESIGNS[0]

  return (
    <div className="max-w-xl mx-auto space-y-6 animate-fade-in">
      <div className="flex items-center gap-3">
        <Link href="/dashboard/items">
          <Button variant="ghost" size="icon" className="rounded-xl">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-extrabold">{t("QR코드")}</h1>
          <p className="text-sm text-muted-foreground">{t("물건에 부착할 QR코드를 관리하세요")}</p>
        </div>
      </div>

      {!item.qrActive && (
        <StatusAlert variant="warning" title={t("QR코드가 비활성화되어 있습니다")}>
          {t("지금은 이 QR코드를 스캔해도 정보가 표시되지 않습니다. 다시 사용하려면 활성화하세요.")}
        </StatusAlert>
      )}

      <Card className="border-primary/20">
        <CardContent className="p-8 flex flex-col items-center gap-5 text-center">
          <div className="relative">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={`${item.name} QR코드`}
                className={`h-64 w-64 rounded-2xl border border-border p-2 bg-white transition-opacity animate-scale-in ${
                  item.qrActive ? "" : "opacity-30"
                }`}
              />
            ) : (
              <Skeleton className="h-64 w-64 rounded-2xl" />
            )}
            {!item.qrActive && qrDataUrl && (
              <div className="absolute inset-0 flex items-center justify-center">
                <Badge variant="destructive" className="shadow-soft">{t("비활성화됨")}</Badge>
              </div>
            )}
          </div>

          <div className="flex items-center gap-3">
            {item.imageUrl ? (
              <img src={item.imageUrl} alt="" className="h-12 w-12 rounded-xl object-cover" />
            ) : (
              <div className="h-12 w-12 rounded-xl bg-muted flex items-center justify-center">
                <Package className="h-6 w-6 text-muted-foreground" />
              </div>
            )}
            <div className="text-left">
              <p className="font-bold text-lg leading-tight">{item.name}</p>
              <p className="text-xs text-muted-foreground">{categoryLabel(item.category, t)}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Badge variant={badgeVariant}>{t(statusInfo.label)}</Badge>
            <span className="text-xs text-muted-foreground">{t("등록일")} {dateLabel(item.createdAt, language)}</span>
          </div>

          <div className="w-full rounded-2xl bg-muted/50 p-3 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">{t("QR 토큰")}</span>
              <button
                type="button"
                aria-expanded={revealToken}
                onClick={() => setRevealToken((v) => !v)}
                className="flex items-center gap-1 text-xs text-primary hover:underline"
              >
                {revealToken ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                {revealToken ? t("숨기기") : t("표시")}
              </button>
            </div>
            <p data-no-translate="true" className="text-xs font-mono text-left break-all">
              {revealToken ? qrTokenToUrl(item.qrToken) : "••••••••-••••-••••-••••-••••••••••••"}
            </p>
          </div>

          <div className="w-full space-y-2 text-left">
            <p className="text-sm font-semibold">{t("QR 디자인")}</p>
            <div className="rounded-2xl border border-border bg-muted/30 p-3">
              <p className="text-sm font-semibold">{t(designInfo.label)}</p>
              <p className="mt-1 text-[11px] leading-tight text-muted-foreground">{t(designInfo.description)}</p>
              <p className="mt-2 text-xs text-muted-foreground">{t("물건 등록 시 선택된 디자인은 이후 변경할 수 없습니다.")}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-base flex items-center gap-2">
            <Download className="h-4 w-4" />
            {t("QR코드 다운로드")}
          </CardTitle>
          <CardDescription>{t("물건에 부착할 QR코드를 다운로드하세요.")}</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-3 gap-3">
          <Button variant="outline" className="flex-col h-auto py-4 gap-2" onClick={() => handleDownload("png")} disabled={!!downloading}>
            {downloading === "png" ? <Loader2 className="h-5 w-5 animate-spin" /> : <FileImage className="h-5 w-5" />}
            <span className="text-xs">PNG</span>
          </Button>
          <Button variant="outline" className="flex-col h-auto py-4 gap-2" onClick={() => handleDownload("png-hd")} disabled={!!downloading}>
            {downloading === "png-hd" ? <Loader2 className="h-5 w-5 animate-spin" /> : <FileImage className="h-5 w-5" />}
            <span className="text-xs">{t("고해상도 PNG")}</span>
          </Button>
          <Button variant="outline" className="flex-col h-auto py-4 gap-2" onClick={() => handleDownload("pdf")} disabled={!!downloading}>
            {downloading === "pdf" ? <Loader2 className="h-5 w-5 animate-spin" /> : <FileText className="h-5 w-5" />}
            <span className="text-xs">PDF (A4)</span>
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-base">{t("QR코드 관리")}</CardTitle>
          <CardDescription>{t("실물 SafeTag QR 스티커의 활성 상태를 관리할 수 있습니다.")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Button
            variant="outline"
            className={`w-full justify-start gap-3 h-12 rounded-2xl ${item.qrActive ? "text-destructive border-destructive/30 hover:bg-destructive/5 hover:text-destructive" : "text-success border-success/30 hover:bg-success/5 hover:text-success"}`}
            onClick={handleToggleActive}
            disabled={setActive.isPending}
          >
            {setActive.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : item.qrActive ? <ShieldOff className="h-4 w-4" /> : <ShieldCheck className="h-4 w-4" />}
            {item.qrActive ? t("QR코드 비활성화") : t("QR코드 활성화")}
          </Button>
        </CardContent>
      </Card>

    </div>
  )
}
