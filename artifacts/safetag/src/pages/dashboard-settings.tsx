import { useRef, useState } from "react"
import {
  User, Mail, Bell, Shield, Globe, Moon, LogOut,
  Camera, ChevronRight, Smartphone, Lock, HelpCircle,
  Trash2, CheckCircle2,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Switch } from "@/components/ui/switch"
import { Separator } from "@/components/ui/separator"
import { Badge } from "@/components/ui/badge"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel,
  AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { ThemeToggle } from "@/components/layout/theme-toggle"
import { useAuth } from "@/hooks/use-auth"
import { useToast } from "@/hooks/use-toast"
import { updateCurrentProfile } from "@/lib/profile"
import { validateImageFile } from "@/lib/image"

interface SettingRow {
  icon: React.ElementType
  label: string
  description?: string
  action?: React.ReactNode
  danger?: boolean
  badge?: string
}

export default function SettingsPage() {
  const { toast } = useToast()
  const { user, signOut } = useAuth()
  const authName = (user?.user_metadata?.full_name as string | undefined) ?? user?.email ?? "사용자"
  const authAvatarUrl = user?.user_metadata?.avatar_url as string | undefined
  const [name, setName] = useState(authName)
  const [email] = useState(user?.email ?? "")
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null)
  const avatarInputRef = useRef<HTMLInputElement>(null)
  const [notifications, setNotifications] = useState({
    email: true,
    push: true,
    scan: true,
  })
  const [language, setLanguage] = useState<"ko" | "en">("ko")
  const [showDeleteAccount, setShowDeleteAccount] = useState(false)
  const [isSaving, setIsSaving] = useState(false)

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
      setAvatarPreview(null)
      toast({ title: "프로필이 저장되었습니다." })
    } catch (error) {
      console.error("Failed to save profile", error)
      toast({
        title: "저장에 실패했습니다.",
        description: error instanceof Error ? error.message : "잠시 후 다시 시도해주세요.",
        variant: "destructive",
      })
    } finally {
      setIsSaving(false)
    }
  }

  const handleSignOut = async () => {
    await signOut()
  }

  const accountSettings: SettingRow[] = [
    {
      icon: Bell,
      label: "이메일 알림",
      description: "QR 스캔 시 이메일 알림",
      action: (
        <Switch
          checked={notifications.email}
          onCheckedChange={(v) => setNotifications((p) => ({ ...p, email: v }))}
        />
      ),
    },
    {
      icon: Smartphone,
      label: "푸시 알림",
      description: "앱 푸시 알림 수신",
      action: (
        <Switch
          checked={notifications.push}
          onCheckedChange={(v) => setNotifications((p) => ({ ...p, push: v }))}
        />
      ),
    },
    {
      icon: Shield,
      label: "QR 스캔 알림",
      description: "내 QR 스캔 시 즉시 알림",
      action: (
        <Switch
          checked={notifications.scan}
          onCheckedChange={(v) => setNotifications((p) => ({ ...p, scan: v }))}
        />
      ),
    },
  ]

  const privacySettings: SettingRow[] = [
    {
      icon: Lock,
      label: "비밀번호 변경",
      action: <ChevronRight className="h-4 w-4 text-muted-foreground" />,
    },
    {
      icon: Shield,
      label: "2단계 인증",
      description: "추가 보안 레이어",
      badge: "미설정",
      action: <ChevronRight className="h-4 w-4 text-muted-foreground" />,
    },
    {
      icon: Globe,
      label: "개인정보처리방침",
      action: <ChevronRight className="h-4 w-4 text-muted-foreground" />,
    },
  ]

  return (
    <div className="max-w-2xl mx-auto space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-extrabold">설정</h1>
        <p className="text-muted-foreground text-sm mt-0.5">계정 및 앱 설정을 관리하세요</p>
      </div>

      {/* Profile */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">프로필</CardTitle>
          <CardDescription>이름과 아바타를 변경할 수 있습니다.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {/* Avatar */}
          <div className="flex items-center gap-4">
            <div className="relative">
              <Avatar className="h-20 w-20 text-2xl">
                <AvatarImage src={avatarPreview ?? authAvatarUrl} />
                <AvatarFallback>{name.slice(0, 2)}</AvatarFallback>
              </Avatar>
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(event) => handleAvatarSelect(event.target.files?.[0])}
              />
              <button
                type="button"
                aria-label="아바타 변경"
                className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full bg-primary text-white shadow-soft hover:bg-primary/90 transition-colors"
                onClick={() => avatarInputRef.current?.click()}
              >
                <Camera className="h-3.5 w-3.5" />
              </button>
            </div>
            <div>
              <p className="font-semibold text-lg">{name}</p>
              <p className="text-sm text-muted-foreground">{email}</p>
              <Badge variant="secondary" className="mt-1.5 text-xs">Google 연동</Badge>
            </div>
          </div>

          <Separator />

          {/* Name field */}
          <div className="space-y-2">
            <Label htmlFor="name" className="flex items-center gap-2 text-sm">
              <User className="h-3.5 w-3.5" />
              이름
            </Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="이름을 입력하세요"
            />
          </div>

          {/* Email field */}
          <div className="space-y-2">
            <Label htmlFor="email" className="flex items-center gap-2 text-sm">
              <Mail className="h-3.5 w-3.5" />
              이메일
            </Label>
            <Input id="email" value={email} disabled className="opacity-60" />
            <p className="text-xs text-muted-foreground">Google 계정 이메일은 변경할 수 없습니다.</p>
          </div>

          <Button onClick={handleSaveProfile} className="gap-2" disabled={isSaving}>
            {isSaving ? (
              <>
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                저장 중...
              </>
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4" />
                저장
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Appearance */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">외관</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-muted">
                <Moon className="h-4 w-4 text-muted-foreground" />
              </div>
              <div>
                <p className="text-sm font-medium">테마</p>
                <p className="text-xs text-muted-foreground">라이트 / 다크 모드</p>
              </div>
            </div>
            <ThemeToggle />
          </div>

          <Separator />

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-muted">
                <Globe className="h-4 w-4 text-muted-foreground" />
              </div>
              <div>
                <p className="text-sm font-medium">언어</p>
                <p className="text-xs text-muted-foreground">앱 표시 언어</p>
              </div>
            </div>
            <div className="flex rounded-xl border border-border overflow-hidden">
              {(["ko", "en"] as const).map((lang) => (
                <button
                  key={lang}
                  onClick={() => setLanguage(lang)}
                  className={`px-3.5 py-1.5 text-xs font-medium transition-colors ${
                    language === lang
                      ? "bg-primary text-white"
                      : "text-muted-foreground hover:bg-muted"
                  }`}
                >
                  {lang === "ko" ? "한국어" : "English"}
                </button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Notifications */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">알림</CardTitle>
          <CardDescription>알림 설정을 관리하세요.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-1">
            {accountSettings.map((setting, i) => {
              const Icon = setting.icon
              return (
                <div key={setting.label}>
                  <div className="flex items-center justify-between py-3.5">
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-muted">
                        <Icon className="h-4 w-4 text-muted-foreground" />
                      </div>
                      <div>
                        <p className="text-sm font-medium">{setting.label}</p>
                        {setting.description && (
                          <p className="text-xs text-muted-foreground">{setting.description}</p>
                        )}
                      </div>
                    </div>
                    {setting.action}
                  </div>
                  {i < accountSettings.length - 1 && <Separator />}
                </div>
              )
            })}
          </div>
        </CardContent>
      </Card>

      {/* Privacy & Security */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">개인정보 및 보안</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-1">
            {privacySettings.map((setting, i) => {
              const Icon = setting.icon
              return (
                <div key={setting.label}>
                  <button className="flex w-full items-center justify-between py-3.5 text-left hover:bg-muted/30 rounded-xl px-1 transition-colors">
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-muted">
                        <Icon className="h-4 w-4 text-muted-foreground" />
                      </div>
                      <div>
                        <p className="text-sm font-medium">{setting.label}</p>
                        {setting.description && (
                          <p className="text-xs text-muted-foreground">{setting.description}</p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {setting.badge && (
                        <Badge variant="warning" className="text-xs">{setting.badge}</Badge>
                      )}
                      {setting.action}
                    </div>
                  </button>
                  {i < privacySettings.length - 1 && <Separator />}
                </div>
              )
            })}
          </div>
        </CardContent>
      </Card>

      {/* Account actions */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">계정</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <Button
            variant="outline"
            className="w-full justify-start gap-3 h-12 rounded-2xl"
            onClick={() => {}}
          >
            <HelpCircle className="h-4 w-4 text-muted-foreground" />
            도움말 및 지원
          </Button>

          <Button
            variant="outline"
            className="w-full justify-start gap-3 h-12 rounded-2xl text-destructive border-destructive/30 hover:bg-destructive/5 hover:text-destructive"
            onClick={handleSignOut}
          >
            <LogOut className="h-4 w-4" />
            로그아웃
          </Button>

          <Button
            variant="ghost"
            className="w-full justify-start gap-3 h-12 rounded-2xl text-muted-foreground hover:text-destructive hover:bg-destructive/5 text-sm"
            onClick={() => setShowDeleteAccount(true)}
          >
            <Trash2 className="h-4 w-4" />
            계정 삭제
          </Button>
        </CardContent>
      </Card>

      <p className="text-xs text-center text-muted-foreground pb-8">
        SafeTag v1.0.0 · © 2024 SafeTag
      </p>

      {/* Delete Account Dialog */}
      <AlertDialog open={showDeleteAccount} onOpenChange={setShowDeleteAccount}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>계정을 삭제하시겠어요?</AlertDialogTitle>
            <AlertDialogDescription>
              계정을 삭제하면 모든 데이터가 영구적으로 삭제됩니다.
              등록된 물건, QR코드, 활동 내역이 모두 사라지며 복구할 수 없습니다.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>취소</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-white hover:bg-destructive/90">
              계정 삭제
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
