import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import { User, Mail, Bell, Globe, Moon, LogOut, Camera, ChevronRight, Lock, LifeBuoy, Trash2, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { PageHeader } from "@/components/ui/page-header";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { updateCurrentProfile } from "@/lib/profile";
import { deleteCurrentAccount } from "@/lib/account";
import { validateImageFile } from "@/lib/image";
import { useLanguage } from "@/lib/language";
import { getUserDisplayName } from "@/lib/user-display";
import { supabase } from "@/lib/supabase";
import { PushNotificationSettings } from "@/components/push-notification-settings";

const providerLabels: Record<string, { name: string; mark: string }> = {
  google: { name: "Google", mark: "G" }, kakao: { name: "Kakao", mark: "K" },
  naver: { name: "Naver", mark: "N" }, "custom:naver": { name: "Naver", mark: "N" },
};
const DELETE_PHRASE = "탈퇴하겠습니다";
const DELETE_ACKNOWLEDGEMENT = "이 내용을 충분히 숙지하였습니다";

export default function SettingsPage() {
  const { toast } = useToast();
  const { user, signOut, passwordStatus } = useAuth();
  const [, navigate] = useLocation();
  const { language, setLanguage } = useLanguage();
  const authName = getUserDisplayName(user);
  const authAvatarUrl = user?.user_metadata?.avatar_url as string | undefined;
  const linkedProviders = Array.from(new Set((user?.identities ?? []).map((i) => i.provider).filter((p): p is string => p in providerLabels)));
  const [name, setName] = useState(authName);
  const [email] = useState(user?.email ?? "");
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [showDeleteAccount, setShowDeleteAccount] = useState(false);
  const [deletePhrase, setDeletePhrase] = useState("");
  const [deleteAcknowledgement, setDeleteAcknowledgement] = useState("");
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [appVersion, setAppVersion] = useState("");

  useEffect(() => {
    let mounted = true;
    supabase.from("app_settings").select("value").eq("key", "app_version").maybeSingle().then(({ data }) => {
      if (mounted && data?.value) setAppVersion(data.value);
    });
    return () => { mounted = false };
  }, []);

  const canDeleteAccount = deletePhrase === DELETE_PHRASE && deleteAcknowledgement === DELETE_ACKNOWLEDGEMENT;

  const handleAvatarSelect = (file: File | undefined) => {
    if (!file) return;
    const validationError = validateImageFile(file);
    if (validationError) {
      toast({ title: "아바타를 변경할 수 없습니다.", description: validationError, variant: "destructive" });
      return;
    }
    setAvatarFile(file);
    const previewUrl = URL.createObjectURL(file);
    setAvatarPreview((previous) => { if (previous) URL.revokeObjectURL(previous); return previewUrl; });
  };

  const handleSaveProfile = async () => {
    setIsSaving(true);
    try {
      const profile = await updateCurrentProfile(name, avatarFile);
      setName(profile.fullName); setAvatarFile(null);
      setAvatarPreview((previous) => { if (previous) URL.revokeObjectURL(previous); return null; });
      toast({ title: "프로필이 저장되었습니다." });
    } catch (error) {
      toast({ title: "저장에 실패했습니다.", description: error instanceof Error ? error.message : "잠시 후 다시 시도해주세요.", variant: "destructive" });
    } finally { setIsSaving(false); }
  };

  const handleLanguageChange = async (next: "ko" | "en") => {
    if (next === language) return;
    try { await setLanguage(next); }
    catch (error) { toast({ title: "언어 설정을 저장하지 못했습니다.", description: error instanceof Error ? error.message : "잠시 후 다시 시도해주세요.", variant: "destructive" }); }
  };

  const handleDeleteAccount = async () => {
    if (!canDeleteAccount || isDeletingAccount) return;
    setIsDeletingAccount(true);
    try {
      await deleteCurrentAccount();
      toast({ title: "계정이 삭제되었습니다.", description: "SafeTag 계정과 연결된 데이터가 삭제되었습니다." });
      window.location.replace(`${import.meta.env.BASE_URL}login`);
    } catch (error) {
      toast({ title: "계정 삭제에 실패했습니다.", description: error instanceof Error ? error.message : "계정을 삭제하지 못했습니다.", variant: "destructive" });
    } finally { setIsDeletingAccount(false); }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6 animate-fade-in">
      <PageHeader title="설정" description="계정과 SafeTag 사용 환경을 관리하세요." />

      <Card><CardHeader><CardTitle className="text-base">프로필</CardTitle><CardDescription>이름과 아바타를 변경할 수 있습니다.</CardDescription></CardHeader>
        <CardContent className="space-y-5">
          <div className="flex items-start gap-4"><div className="shrink-0"><Avatar className="h-20 w-20 text-2xl"><AvatarImage src={avatarPreview ?? authAvatarUrl} /><AvatarFallback>{name.slice(0, 2)}</AvatarFallback></Avatar><div className="relative h-0"><input ref={avatarInputRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => handleAvatarSelect(e.target.files?.[0])} /><button type="button" aria-label="아바타 변경" className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full bg-primary text-white shadow-soft" onClick={() => avatarInputRef.current?.click()}><Camera className="h-3.5 w-3.5" /></button></div></div><div className="min-w-0 flex-1"><p className="truncate font-semibold text-lg">{name}</p><p className="truncate text-sm text-muted-foreground">{email}</p><div className="mt-1.5 flex flex-wrap gap-1.5">{linkedProviders.map((provider) => { const info = providerLabels[provider]; return <Badge key={provider} variant="secondary" className="gap-1.5 text-xs">{info.mark} {info.name} 연동됨</Badge>; })}</div></div></div>
          <p className="text-xs text-muted-foreground">허용 형식: JPG, JPEG, PNG, WEBP · 최대 용량: 5MB</p><Separator />
          <div className="space-y-2"><Label htmlFor="name"><User className="mr-2 inline h-3.5 w-3.5" />이름</Label><Input id="name" value={name} onChange={(e) => setName(e.target.value)} /></div>
          <div className="space-y-2"><Label htmlFor="email"><Mail className="mr-2 inline h-3.5 w-3.5" />이메일</Label><Input id="email" value={email} disabled className="opacity-60" /><p className="text-xs text-muted-foreground">이메일은 변경할 수 없습니다.</p></div>
          <Button onClick={handleSaveProfile} disabled={isSaving} className="gap-2">{isSaving ? "저장 중..." : <><CheckCircle2 className="h-4 w-4" />저장</>}</Button>
        </CardContent>
      </Card>

      <Card><CardHeader><CardTitle className="text-base">외관</CardTitle></CardHeader><CardContent className="space-y-4">
        <div className="flex items-center justify-between gap-4"><div className="flex items-center gap-3"><Moon className="h-4 w-4 text-muted-foreground" /><div><p className="text-sm font-medium">테마</p><p className="text-xs text-muted-foreground">라이트 / 다크 모드</p></div></div><ThemeToggle /></div><Separator />
        <div className="flex items-center justify-between gap-4"><div className="flex items-center gap-3"><Globe className="h-4 w-4 text-muted-foreground" /><div><p className="text-sm font-medium">언어</p><p className="text-xs text-muted-foreground">앱 표시 언어</p></div></div><div className="flex overflow-hidden rounded-xl border">{(["ko","en"] as const).map((lang) => <button type="button" key={lang} aria-pressed={language === lang} onClick={() => void handleLanguageChange(lang)} className={`min-h-10 px-3.5 py-2 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${language === lang ? "bg-primary text-white" : "text-muted-foreground hover:bg-muted"}`}>{lang === "ko" ? "한국어" : "English"}</button>)}</div></div>
      </CardContent></Card>

      <Card><CardHeader><CardTitle className="flex items-center gap-2 text-base"><Bell className="h-4 w-4" />알림</CardTitle><CardDescription>휴대폰과 브라우저에서 받을 알림을 관리하세요.</CardDescription></CardHeader><CardContent>{user?.id && <PushNotificationSettings userId={user.id} />}</CardContent></Card>

      <Card><CardHeader><CardTitle className="text-base">개인정보 및 보안</CardTitle></CardHeader><CardContent className="space-y-1">
        <button type="button" onClick={() => navigate("/password-settings")} className="flex w-full items-center justify-between rounded-xl px-1 py-3.5 text-left hover:bg-muted/30"><div className="flex items-center gap-3"><Lock className="h-4 w-4 text-muted-foreground" /><div><p className="text-sm font-medium">비밀번호</p><p className="text-xs text-muted-foreground">{passwordStatus.configured ? "SafeTag 로그인 비밀번호 관리" : "SafeTag 자체 비밀번호가 설정되어 있지 않습니다."}</p></div></div><div className="flex items-center gap-2">{!passwordStatus.configured && <Badge variant="warning">미설정</Badge>}<ChevronRight className="h-4 w-4 text-muted-foreground" /></div></button>
        <Link href="/privacy" target="_blank" className="flex items-center justify-between rounded-xl px-1 py-3.5 hover:bg-muted/30"><span className="flex items-center gap-3 text-sm"><Globe className="h-4 w-4 text-muted-foreground" />개인정보처리방침</span><ChevronRight className="h-4 w-4" /></Link>
        <Link href="/terms" target="_blank" className="flex items-center justify-between rounded-xl px-1 py-3.5 hover:bg-muted/30"><span className="flex items-center gap-3 text-sm"><Globe className="h-4 w-4 text-muted-foreground" />이용약관</span><ChevronRight className="h-4 w-4" /></Link>
      </CardContent></Card>

      <Card><CardHeader><CardTitle className="text-base">계정</CardTitle></CardHeader><CardContent className="space-y-3">
        <Link href="/support" target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 rounded-2xl p-2 hover:bg-muted/40"><LifeBuoy className="h-4 w-4 text-muted-foreground" /><div className="flex-1"><p className="text-sm font-semibold">고객센터</p><p className="text-xs text-muted-foreground">도움말, 문의, 신고를 한 곳에서 이용합니다</p></div><ChevronRight className="h-4 w-4" /></Link>
        <Button variant="outline" className="w-full justify-start gap-3 h-12 rounded-2xl text-destructive border-destructive/30" onClick={() => void signOut()}><LogOut className="h-4 w-4" />로그아웃</Button>
        <Button variant="ghost" className="w-full justify-start gap-3 h-12 rounded-2xl text-muted-foreground hover:text-destructive" onClick={() => setShowDeleteAccount(true)} disabled={isDeletingAccount}><Trash2 className="h-4 w-4" />계정 삭제</Button>
      </CardContent></Card>

      <div className="pb-8 text-center"><p className="text-xs text-muted-foreground">SafeTag v{appVersion || "—"} · © 2026 SafeTag</p><p className="mt-2 text-xs text-muted-foreground">문의처 <a href="mailto:support@safetag.kr" className="underline-offset-2 hover:underline">support@safetag.kr</a></p></div>

      <AlertDialog open={showDeleteAccount} onOpenChange={(open) => { if (!isDeletingAccount) { setShowDeleteAccount(open); if (!open) { setDeletePhrase(""); setDeleteAcknowledgement(""); } } }}>
        <AlertDialogContent><AlertDialogHeader><AlertDialogTitle>계정을 삭제하시겠어요?</AlertDialogTitle><AlertDialogDescription>계정을 삭제하면 SafeTag 계정과 연결된 등록 물건, QR 코드, 스캔 기록, 메시지, 알림 및 저장된 이미지가 영구적으로 삭제됩니다. 복구할 수 없습니다.</AlertDialogDescription></AlertDialogHeader>
          <div className="space-y-4 py-2"><div className="space-y-2"><Label htmlFor="delete-phrase">탈퇴 확인</Label><Input id="delete-phrase" value={deletePhrase} onChange={(e) => setDeletePhrase(e.target.value)} placeholder={DELETE_PHRASE} disabled={isDeletingAccount} /></div><div className="space-y-2"><Label htmlFor="delete-acknowledgement">내용 숙지 확인</Label><Input id="delete-acknowledgement" value={deleteAcknowledgement} onChange={(e) => setDeleteAcknowledgement(e.target.value)} placeholder={DELETE_ACKNOWLEDGEMENT} disabled={isDeletingAccount} /></div></div>
          <AlertDialogFooter><AlertDialogCancel disabled={isDeletingAccount}>취소</AlertDialogCancel><AlertDialogAction className="bg-destructive text-white" disabled={!canDeleteAccount || isDeletingAccount} onClick={(e) => { e.preventDefault(); void handleDeleteAccount(); }}>{isDeletingAccount ? "삭제 중..." : "계정 영구 삭제"}</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}