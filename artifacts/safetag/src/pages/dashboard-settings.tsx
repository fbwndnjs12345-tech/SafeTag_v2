import { useEffect, useRef, useState } from "react"
import { Link, useLocation } from "wouter"
import { User, Mail, Bell, Shield, Globe, Moon, LogOut, Camera, ChevronRight, Lock, HelpCircle, Trash2, CheckCircle2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Switch } from "@/components/ui/switch"
import { Separator } from "@/components/ui/separator"
import { Badge } from "@/components/ui/badge"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { PageHeader } from "@/components/ui/page-header"
import { ThemeToggle } from "@/components/layout/theme-toggle"
import { useAuth } from "@/hooks/use-auth"
import { useToast } from "@/hooks/use-toast"
import { updateCurrentProfile } from "@/lib/profile"
import { deleteCurrentAccount } from "@/lib/account"
import { validateImageFile } from "@/lib/image"
import { useLanguage } from "@/lib/language"
import { getUserDisplayName } from "@/lib/user-display"
import { supabase } from "@/lib/supabase"

interface SettingRow { icon: React.ElementType; label: string; description?: string; action?: React.ReactNode; danger?: boolean; badge?: string }

const providerLabels: Record<string, { name: string; mark: string }> = {
  google: { name: "Google", mark: "G" },
  kakao: { name: "Kakao", mark: "K" },
  naver: { name: "Naver", mark: "N" },
  "custom:naver": { name: "Naver", mark: "N" },
}

const DELETE_PHRASE = "탈퇴하겠습니다"
const DELETE_ACKNOWLEDGEMENT = "이 내용을 충분히 숙지하였습니다"

export default function SettingsPage() {
  const { toast } = useToast()
  const { user, signOut, passwordStatus } = useAuth()
  const [, navigate] = useLocation()
  const { language, setLanguage } = useLanguage()
  const authName = getUserDisplayName(user)
  const authAvatarUrl = user?.user_metadata?.avatar_url as string | undefined
  const linkedProviders = Array.from(new Set((user?.identities ?? []).map((identity) => identity.provider).filter((provider): provider is string => provider in providerLabels)))
  const [name, setName] = useState(authName)
  const [email] = useState(user?.email ?? "")
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null)
  const avatarInputRef = useRef<HTMLInputElement>(null)
  const [scanNotificationsEnabled, setScanNotificationsEnabled] = useState(true)
  const [showDeleteAccount, setShowDeleteAccount] = useState(false)
  const [deletePhrase, setDeletePhrase] = useState("")
  const [deleteAcknowledgement, setDeleteAcknowledgement] = useState("")
  const [isDeletingAccount, setIsDeletingAccount] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [appVersion, setAppVersion] = useState("")

  useEffect(() => {
    let mounted = true
    const loadAppVersion = async () => {
      const { data } = await supabase.from("app_settings").select("value").eq("key", "app_version").maybeSingle()
      if (mounted && data?.value) setAppVersion(data.value)
    }
    void loadAppVersion()
    return () => { mounted = false }
  }, [])

  useEffect(() => {
    if (!user?.id) return
    let mounted = true
    supabase.from("users").select("scan_notifications_enabled").eq("id", user.id).maybeSingle().then(({ data }) => {
      if (mounted && data) setScanNotificationsEnabled(data.scan_notifications_enabled !== false)
    })
    return () => { mounted = false }
  }, [user?.id])

  const canDeleteAccount = deletePhrase === DELETE_PHRASE && deleteAcknowledgement === DELETE_ACKNOWLEDGEMENT

  const handleAvatarSelect = (file: File | undefined) => {
    if (!file) return
    const validationError = validateImageFile(file)
    if (validationError) {
      toast({ title: "아바타를 변경할 수 없습니다.", description: validationError, variant: "destructive" })
      return
    }
    setAvatarFile(file)
    const previewUrl = URL.createObjectURL(file)
    setAvatarPreview((previous) => {
      if (previous) URL.revokeObjectURL(previous)
      return previewUrl
    })
  }

  const handleSaveProfile = async () => {
    setIsSaving(true)
    try {
      const profile = await updateCurrentProfile(name, avatarFile)
      setName(profile.fullName)
      setAvatarFile(null)
      setAvatarPreview((previous) => {
        if (previous) URL.revokeObjectURL(previous)
        return null
      })
      toast({ title: "프로필이 저장되었습니다." })
    } catch (error) {
      console.error("Failed to save profile", error)
      toast({ title: "저장에 실패했습니다.", description: error instanceof Error ? error.message : "잠시 후 다시 시도해주세요.", variant: "destructive" })
    } finally {
      setIsSaving(false)
    }
  }

  const handleLanguageChange = async (next: "ko" | "en") => {
    if (next === language) return
    try {
      await setLanguage(next)
    } catch (error) {
      toast({ title: "언어 설정을 저장하지 못했습니다.", description: error instanceof Error ? error.message : "잠시 후 다시 시도해주세요.", variant: "destructive" })
    }
  }

  const handleDeleteAccount = async () => {
    if (!canDeleteAccount || isDeletingAccount) return
    setIsDeletingAccount(true)
    try {
      await deleteCurrentAccount()
      setShowDeleteAccount(false)
      setDeletePhrase("")
      setDeleteAcknowledgement("")
      toast({ title: "계정이 삭제되었습니다.", description: "SafeTag 계정과 연결된 데이터가 삭제되었습니다." })
      window.location.replace(`${import.meta.env.BASE_URL}login`)
    } catch (error) {
      console.error("Failed to delete account", error)
      toast({ title: "계정 삭제에 실패했습니다.", description: error instanceof Error ? error.message : "계정을 삭제하지 못했습니다. 잠시 후 다시 시도해주세요.", variant: "destructive" })
    } finally {
      setIsDeletingAccount(false)
    }
  }

  const handleDeleteDialogChange = (open: boolean) => {
    if (isDeletingAccount) return
    setShowDeleteAccount(open)
    if (!open) {
      setDeletePhrase("")
      setDeleteAcknowledgement("")
    }
  }

  const handleScanNotificationChange = async (enabled: boolean) => {
    if (!user?.id) return
    const previous = scanNotificationsEnabled
    setScanNotificationsEnabled(enabled)
    const { error } = await supabase.from("users").update({ scan_notifications_enabled: enabled, updated_at: new Date().toISOString() }).eq("id", user.id)
    if (error) {
      setScanNotificationsEnabled(previous)
      toast({ title: "알림 설정을 저장하지 못했습니다.", description: error.message, variant: "destructive" })
      return
    }
    toast({ title: enabled ? "QR 스캔 알림이 켜졌습니다." : "QR 스캔 알림이 꺼졌습니다." })
  }

  const accountSettings: SettingRow[] = [
    { icon: Bell, label: "QR 스캔 알림", description: "내 QR이 스캔되면 SafeTag 알림으로 알려드립니다.", action: <Switch checked={scanNotificationsEnabled} onCheckedChange={handleScanNotificationChange} /> },
  ]

  const privacySettings: SettingRow[] = [
    { icon: Lock, label: "비밀번호", description: passwordStatus.configured ? "SafeTag 로그인에 사용할 비밀번호를 관리합니다." : "SafeTag 자체 비밀번호가 설정되어 있지 않습니다.", badge: passwordStatus.configured ? undefined : "미설정", action: <ChevronRight className="h-4 w-4 text-muted-foreground" /> },
  ]

  return (
    <div className="max-w-2xl mx-auto space-y-6 animate-fade-in">
      <PageHeader title="설정" description="계정과 SafeTag 사용 환경을 관리하세요." />

      <Card className="animate-fade-in [animation-delay:40ms]">
        <CardHeader><CardTitle className="text-base">프로필</CardTitle><CardDescription>이름과 아바타를 변경할 수 있습니다.</CardDescription></CardHeader>
        <CardContent className="space-y-5">
          <div className="flex items-start gap-4"><div className="shrink-0"><Avatar className="h-20 w-20 text-2xl"><AvatarImage src={avatarPreview ?? authAvatarUrl} /><AvatarFallback>{name.slice(0, 2)}</AvatarFallback></Avatar><div className="relative h-0"><input ref={avatarInputRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(event) => handleAvatarSelect(event.target.files?.[0])} /><button type="button" aria-label="아바타 변경" className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full bg-primary text-white shadow-soft transition-all duration-200 hover:bg-primary/90 active:scale-95" onClick={() => avatarInputRef.current?.click()}><Camera className="h-3.5 w-3.5" /></button></div></div><div className="min-w-0 flex-1"><p className="truncate font-semibold text-lg">{name}</p><p className="truncate text-sm text-muted-foreground">{email}</p><div className="mt-1.5 flex flex-wrap gap-1.5">{linkedProviders.map((provider) => { const info = providerLabels[provider]; return <Badge key={provider} variant="secondary" className="gap-1.5 text-xs"><span className="flex h-4 w-4 items-center justify-center rounded-full bg-background text-[10px] font-bold">{info.mark}</span>{info.name} 연동됨</Badge> })}</div></div></div>
          <p className="text-xs leading-5 text-muted-foreground">허용 형식: JPG, JPEG, PNG, WEBP · 최대 용량: 5MB</p>
          <Separator />
          <div className="space-y-2"><Label htmlFor="name" className="flex items-center gap-2 text-sm whitespace-nowrap"><User className="h-3.5 w-3.5 shrink-0" />이름</Label><Input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="이름을 입력하세요" /></div>
          <div className="space-y-2"><Label htmlFor="email" className="flex items-center gap-2 text-sm whitespace-nowrap"><Mail className="h-3.5 w-3.5 shrink-0" />이메일</Label><Input id="email" value={email} disabled className="opacity-60" /><p className="text-xs text-muted-foreground">이메일은 변경할 수 없습니다.</p></div>
          <Button onClick={handleSaveProfile} className="gap-2 transition-all duration-200 active:scale-[0.98]" disabled={isSaving}>{isSaving ? <><div className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />저장 중...</> : <><CheckCircle2 className="h-4 w-4" />저장</>}</Button>
        </CardContent>
      </Card>

      <Card className="animate-fade-in [animation-delay:80ms]"><CardHeader><CardTitle className="text-base">외관</CardTitle></CardHeader><CardContent className="space-y-4"><div className="flex items-center justify-between gap-4"><div className="flex min-w-0 items-center gap-3"><div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-muted"><Moon className="h-4 w-4 text-muted-foreground" /></div><div className="min-w-0"><p className="text-sm font-medium whitespace-nowrap">테마</p><p className="truncate text-xs text-muted-foreground">라이트 / 다크 모드</p></div></div><div className="shrink-0"><ThemeToggle /></div></div><Separator /><div className="flex items-center justify-between gap-4"><div className="flex min-w-0 items-center gap-3"><div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-muted"><Globe className="h-4 w-4 text-muted-foreground" /></div><div className="min-w-0"><p className="text-sm font-medium whitespace-nowrap">언어</p><p className="truncate text-xs text-muted-foreground">앱 표시 언어</p></div></div><div className="flex shrink-0 overflow-hidden rounded-xl border border-border">{(["ko", "en"] as const).map((lang) => <button data-language-option="true" key={lang} onClick={() => void handleLanguageChange(lang)} className={`px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-all duration-200 ${language === lang ? "bg-primary text-white" : "text-muted-foreground hover:bg-muted"} active:scale-[0.98]`}>{lang === "ko" ? "한국어" : "English"}</button>)}</div></div></CardContent></Card>

      <Card className="animate-fade-in [animation-delay:120ms]"><CardHeader><CardTitle className="text-base">알림</CardTitle><CardDescription>알림 설정을 관리하세요.</CardDescription></CardHeader><CardContent><div className="space-y-1">{accountSettings.map((setting, i) => { const Icon = setting.icon; return <div key={setting.label}><div className="flex min-w-0 items-center justify-between gap-4 py-3.5"><div className="flex min-w-0 items-center gap-3"><div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-muted"><Icon className="h-4 w-4 text-muted-foreground" /></div><div className="min-w-0"><p className="text-sm font-medium whitespace-nowrap">{setting.label}</p>{setting.description && <p className="truncate text-xs text-muted-foreground">{setting.description}</p>}</div></div><div className="shrink-0">{setting.action}</div></div>{i < accountSettings.length - 1 && <Separator />}</div> })}</div></CardContent></Card>

      <Card className="animate-fade-in [animation-delay:160ms]"><CardHeader><CardTitle className="text-base">개인정보 및 보안</CardTitle></CardHeader><CardContent><div className="space-y-1">{privacySettings.map((setting) => { const Icon = setting.icon; return <div key={setting.label}><button type="button" onClick={() => navigate("/password-settings")} className="flex w-full items-center justify-between gap-3 rounded-xl px-1 py-3.5 text-left transition-all duration-200 hover:bg-muted/30 active:scale-[0.995]"><div className="flex min-w-0 items-center gap-3"><div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-muted"><Icon className="h-4 w-4 text-muted-foreground" /></div><div className="min-w-0"><p className="text-sm font-medium whitespace-nowrap">{setting.label}</p>{setting.description && <p className="truncate text-xs text-muted-foreground">{setting.description}</p>}</div></div><div className="flex shrink-0 items-center gap-2">{setting.badge && <Badge variant="warning" className="text-xs">{setting.badge}</Badge>}{setting.action}</div></button></div> })}<div><Link href="/privacy" target="_blank" rel="noopener noreferrer" className="block w-full"><div className="flex w-full items-center justify-between gap-3 rounded-xl px-1 py-3.5 text-left transition-all duration-200 hover:bg-muted/30 active:scale-[0.995]"><div className="flex min-w-0 items-center gap-3"><div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-muted"><Globe className="h-4 w-4 text-muted-foreground" /></div><div className="min-w-0"><p className="text-sm font-medium whitespace-nowrap">개인정보처리방침</p></div></div><ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" /></div></Link></div><div><Link href="/terms" target="_blank" rel="noopener noreferrer" className="block w-full"><div className="flex w-full items-center justify-between gap-3 rounded-xl px-1 py-3.5 text-left transition-all duration-200 hover:bg-muted/30 active:scale-[0.995]"><div className="flex min-w-0 items-center gap-3"><div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-muted"><Globe className="h-4 w-4 text-muted-foreground" /></div><div className="min-w-0"><p className="text-sm font-medium whitespace-nowrap">이용약관</p></div></div><ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" /></div></Link></div></div></CardContent></Card>

      <Card className="animate-fade-in [animation-delay:200ms]"><CardHeader><CardTitle className="text-base">계정</CardTitle></CardHeader><CardContent className="space-y-3"><Link href="/help" className="flex w-full items-center gap-3 rounded-2xl p-2 transition-all duration-200 hover:bg-muted/40 active:scale-[0.995]"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted"><HelpCircle className="h-4 w-4 text-muted-foreground" /></div><div className="min-w-0 flex-1"><p className="text-sm font-semibold">도움말 및 지원</p><p className="text-xs text-muted-foreground">자주 묻는 질문과 문제 해결 방법</p></div><ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" /></Link><Link href="/contact" target="_blank" rel="noopener noreferrer" className="flex w-full items-center gap-3 rounded-2xl p-2 transition-all duration-200 hover:bg-muted/40 active:scale-[0.995]"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted"><Shield className="h-4 w-4 text-muted-foreground" /></div><div className="min-w-0 flex-1"><p className="text-sm font-semibold">신고하기</p><p className="text-xs text-muted-foreground">SafeTag의 문제나 콘텐츠를 신고합니다</p></div><ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" /></Link><Button variant="outline" className="w-full justify-start gap-3 h-12 rounded-2xl text-destructive border-destructive/30 hover:bg-destructive/5 hover:text-destructive transition-all duration-200 active:scale-[0.995]" onClick={() => void signOut()}><LogOut className="h-4 w-4" />로그아웃</Button><Button variant="ghost" className="w-full justify-start gap-3 h-12 rounded-2xl text-muted-foreground hover:text-destructive hover:bg-destructive/5 text-sm transition-all duration-200 active:scale-[0.995]" onClick={() => setShowDeleteAccount(true)} disabled={isDeletingAccount}><Trash2 className="h-4 w-4" />계정 삭제</Button></CardContent></Card>
      <div className="animate-fade-in [animation-delay:240ms] pb-8 text-center"><p className="text-xs text-muted-foreground">SafeTag v{appVersion || "—"} · © 2026 SafeTag</p><p className="mt-2 text-xs text-muted-foreground"><span className="mr-1">문의처</span><a href="mailto:support@safetag.kr" className="break-all underline-offset-2 transition-colors hover:text-foreground hover:underline">support@safetag.kr</a></p></div>
      <AlertDialog open={showDeleteAccount} onOpenChange={handleDeleteDialogChange}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>계정을 삭제하시겠어요?</AlertDialogTitle><AlertDialogDescription>계정을 삭제하면 SafeTag 계정과 연결된 등록 물건, QR 코드, 스캔 기록, 메시지, 알림 및 저장된 이미지가 영구적으로 삭제됩니다. 탈퇴 후에는 기존 계정 데이터를 복구할 수 없습니다. 계속하려면 아래 문구를 정확하게 입력해주세요.</AlertDialogDescription></AlertDialogHeader><div className="space-y-4 py-2"><div className="space-y-2"><Label htmlFor="delete-phrase">탈퇴 확인</Label><Input id="delete-phrase" value={deletePhrase} onChange={(event) => setDeletePhrase(event.target.value)} placeholder={DELETE_PHRASE} disabled={isDeletingAccount} autoComplete="off" /></div><div className="space-y-2"><Label htmlFor="delete-acknowledgement">내용 숙지 확인</Label><Input id="delete-acknowledgement" value={deleteAcknowledgement} onChange={(event) => setDeleteAcknowledgement(event.target.value)} placeholder={DELETE_ACKNOWLEDGEMENT} disabled={isDeletingAccount} autoComplete="off" /></div></div><AlertDialogFooter><AlertDialogCancel disabled={isDeletingAccount}>취소</AlertDialogCancel><AlertDialogAction className="bg-destructive text-white hover:bg-destructive/90" disabled={!canDeleteAccount || isDeletingAccount} onClick={(event) => { event.preventDefault(); void handleDeleteAccount() }}>{isDeletingAccount ? "삭제 중..." : "계정 영구 삭제"}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
    </div>
  )
}
