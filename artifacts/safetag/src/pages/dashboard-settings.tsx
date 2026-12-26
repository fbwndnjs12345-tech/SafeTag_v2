import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import { Camera, ChevronRight, ShieldCheck, UserRound } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useTheme } from "next-themes";
import { PushNotificationSettings } from "@/components/push-notification-settings";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { updateCurrentProfile } from "@/lib/profile";
import { deleteCurrentAccount } from "@/lib/account";
import { validateImageFile } from "@/lib/image";
import { useLanguage } from "@/lib/language";
import { getUserDisplayName } from "@/lib/user-display";
import { supabase } from "@/lib/supabase";
import { maskEmail } from "@/lib/format-utils";

const providerLabels: Record<string, { name: string; mark: string }> = {
  google: { name: "Google", mark: "G" }, kakao: { name: "Kakao", mark: "K" },
  naver: { name: "Naver", mark: "N" }, "custom:naver": { name: "Naver", mark: "N" },
};
function readThemePreference(): "system" | "light" | "dark" | null {
  try {
    const value = window.localStorage.getItem("safetag_theme");
    return value === "system" || value === "dark" || value === "light" ? value : null;
  } catch {
    return null;
  }
}

function writeThemePreference(value: "system" | "light" | "dark") {
  try { window.localStorage.setItem("safetag_theme", value); } catch { /* Theme still works for this session without storage. */ }
}

const DELETE_PHRASE = "탈퇴하겠습니다";
const DELETE_ACKNOWLEDGEMENT = "이 내용을 충분히 숙지하였습니다";

function SettingLink({ href, title, description, last = false }: { href: string; title: string; description?: string; last?: boolean }) {
  return <Link href={href} className="flex items-center justify-between gap-3 py-3">
    <span className="flex min-w-0 flex-col gap-1">
      <span className="text-sm font-semibold">{title}</span>
      {description && <span className="text-[13px] text-[#6B7684]">{description}</span>}
    </span>
    <ChevronRight aria-hidden="true"   className="text-[#6B7684] shrink-0"/>
  </Link>;
}

export default function SettingsPage() {
  const { toast } = useToast();
  const { user, signOut } = useAuth();
  const [, navigate] = useLocation();
  const { language, setLanguage } = useLanguage();
  const { theme, setTheme } = useTheme();
  const authName = getUserDisplayName(user);
  const authAvatarUrl = user?.user_metadata?.avatar_url as string | undefined;
  const linkedProviders = Array.from(new Set((user?.identities ?? []).map((i) => i.provider).filter((p): p is string => p in providerLabels)));
  const googleLinked = linkedProviders.includes("google");
  const [name, setName] = useState(authName);
  const [email] = useState(user?.email ?? "");
  const maskedEmail = maskEmail(email);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [showDeleteAccount, setShowDeleteAccount] = useState(false);
  const [deletePhrase, setDeletePhrase] = useState("");
  const [deleteAcknowledgement, setDeleteAcknowledgement] = useState("");
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [appVersion, setAppVersion] = useState("");

  useEffect(() => {
    const savedTheme = readThemePreference();
    if (savedTheme) setTheme(savedTheme);
    else { setTheme("system"); writeThemePreference("system"); }
  }, []);

  useEffect(() => {
    let mounted = true;
    supabase.from("app_settings").select("value").eq("key", "app_version").maybeSingle().then(({ data }) => {
      if (mounted && data?.value) setAppVersion(data.value);
    });
    return () => { mounted = false };
  }, []);

  useEffect(() => {
    setName(authName);
  }, [authName]);

  useEffect(() => () => { if (avatarPreview) URL.revokeObjectURL(avatarPreview); }, [avatarPreview]);

  const canDeleteAccount = deletePhrase === DELETE_PHRASE && deleteAcknowledgement === DELETE_ACKNOWLEDGEMENT;

  const handleAvatarSelect = (file: File | undefined) => {
    if (!file) return;
    const validationError = validateImageFile(file);
    if (validationError) {
      toast({ title: "아바타를 변경할 수 없습니다.", description: validationError, variant: "destructive" });
      return;
    }
    setAvatarFile(file);
    setProfileOpen(true);
    const previewUrl = URL.createObjectURL(file);
    setAvatarPreview((previous) => { if (previous) URL.revokeObjectURL(previous); return previewUrl; });
  };

  const handleSaveProfile = async () => {
    setIsSaving(true);
    try {
      const profile = await updateCurrentProfile(name, avatarFile);
      setName(profile.fullName);
      setAvatarFile(null);
      setAvatarPreview((previous) => { if (previous) URL.revokeObjectURL(previous); return null; });
      setProfileOpen(false);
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

  const handleDownloadBackup = async () => {
    if (!user?.id) return;
    try {
      const { data, error } = await supabase.from("items").select("id,user_id,name,description,category,brand,color,status,image_url,qr_token,qr_active,qr_design,created_at,updated_at").eq("user_id", user.id).order("created_at", { ascending: false });
      if (error) throw error;
      const payload = { exportedAt: new Date().toISOString(), format: "SafeTag JSON backup", version: 1, items: data ?? [] };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url; link.download = `safetag-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url);
      toast({ title: "소지품 데이터 백업을 다운로드했습니다." });
    } catch (error) {
      toast({ title: "백업에 실패했습니다.", description: error instanceof Error ? error.message : "데이터를 내보내지 못했습니다.", variant: "destructive" });
    }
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
    <div className="w-full box-border text-[#191F28]">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 pt-5 font-sans text-[#191F28] sm:px-6 lg:pt-8">
        <header className="flex w-full items-center justify-between py-2">
          <h1 className="text-[24px] font-bold tracking-tight">설정</h1>
        </header>

        <section aria-label="프로필" className="rounded-[24px] bg-white p-6 box-border">
          <div  className="flex flex-row items-center justify-between gap-3">
            <div className="flex min-w-0 flex-row items-center gap-3">
              <button type="button" aria-label="아바타 이미지 변경" onClick={() => avatarInputRef.current?.click()} className="relative h-14 w-14 shrink-0 overflow-hidden rounded-full bg-[#F2F4F6]">
                {avatarPreview || authAvatarUrl ? <img src={avatarPreview ?? authAvatarUrl} alt="프로필 아바타"   loading="lazy" onError={(event) => { event.currentTarget.style.visibility = "hidden"; }} className="block h-14 w-14 rounded-full object-cover"/> : <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#F2F4F6] font-bold">{name.slice(0, 1) || <UserRound size={22} />}</span>}
                <span  className="flex items-center justify-center box-border"><Camera size={11} strokeWidth={2.2} /></span>
              </button>
              <input ref={avatarInputRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(event) => { handleAvatarSelect(event.target.files?.[0]); event.currentTarget.value = ""; }} />
              <div className="min-w-0">
                <p className="truncate font-bold">{name || "사용자"}</p>
                <p className="truncate text-[13px] text-[#6B7684]">{maskedEmail}</p>
                <div className="mt-2 flex flex-wrap items-center gap-1">
                  {googleLinked ? <span  className="inline-flex items-center bg-[#F2F4F6] text-[#6B7684] font-bold"><ShieldCheck size={11} />Google 연동됨</span> : <span >Google 미연동</span>}
                  {linkedProviders.filter((provider) => provider !== "google").map((provider) => <span key={provider} >{providerLabels[provider].name} 연동됨</span>)}
                </div>
              </div>
            </div>
            <Link href="/settings/profile" className="inline-flex min-h-11 items-center rounded-xl px-2 text-sm font-semibold text-[#1B64DA] whitespace-nowrap shrink-0">프로필 수정 ›</Link>
          </div>

        </section>

        <section aria-label="알림 설정" className="rounded-[24px] bg-white p-6 space-y-4">
          <h2 className="text-[16px] font-bold">알림 설정</h2>
          {user?.id ? <PushNotificationSettings userId={user.id} variant="settings" /> : <div  className="text-[13px]">로그인 정보를 확인할 수 없습니다.</div>}
        </section>

        <section aria-label="화면 및 언어" className="rounded-[24px] bg-white p-6 space-y-4">
          <h2 className="text-[16px] font-bold">화면 및 언어</h2>
          <div className="divide-y divide-[#E5E8EB]">
            <div className="flex flex-wrap items-center justify-between gap-3 py-3">
              <span className="flex flex-col gap-1"><span className="text-sm font-semibold">테마</span><span className="text-[13px] text-[#6B7684]">기기 설정에 따라 자동으로 변경</span></span>
              <div role="group" aria-label="테마 선택"  className="inline-flex shrink-0 rounded-full bg-[#F2F4F6] p-1 box-border">
                {(["system", "light", "dark"] as const).map((mode) => { const active = theme === mode; return <button key={mode} type="button" aria-pressed={active} onClick={() => { writeThemePreference(mode); setTheme(mode); }}  className={`rounded-full px-3 py-2 text-[13px] font-bold ${active ? "bg-white text-[#3182F6]" : "text-[#6B7684]"}`}>{mode === "system" ? "시스템" : mode === "light" ? "라이트" : "다크"}</button> })}
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 py-3">
              <span className="flex flex-col gap-1"><span className="text-sm font-semibold">언어</span><span className="text-[13px] text-[#6B7684]">앱 표시 언어</span></span>
              <div role="group" aria-label="앱 표시 언어" className="inline-flex shrink-0 rounded-full bg-[#F2F4F6] p-1 box-border">
                {(["ko", "en"] as const).map((lang) => <button key={lang} type="button" aria-pressed={language === lang} onClick={() => void handleLanguageChange(lang)}  className={`rounded-full px-3 py-2 text-[13px] font-bold ${language === lang ? "bg-white text-[#3182F6]" : "text-[#6B7684]"}`}>{lang === "ko" ? "한국어" : "English"}</button>)}
              </div>
            </div>
          </div>
        </section>

        <section aria-label="고객지원 및 약관" className="rounded-[24px] bg-white p-6 space-y-4">
          <h2 className="text-[16px] font-bold">고객지원 및 약관</h2>
          <div className="divide-y divide-[#E5E8EB]">
            <SettingLink href="/support" title="1:1 고객센터" description="자주 묻는 질문, 1:1 채팅 문의"  />
            <SettingLink href="/terms" title="이용약관"  />
            <SettingLink href="/privacy" title="개인정보처리방침" last  />
          </div>
        </section>



        <section aria-label="계정" className="box-border rounded-[24px] bg-white p-6 space-y-4">
          <button type="button" onClick={() => void signOut()} className="min-h-12 w-full rounded-xl bg-[#F2F4F6] text-[15px] font-semibold">로그아웃</button>
          <div className="space-y-2 rounded-[16px] bg-[#F2F4F6] px-4 py-3">
            <h2  className="text-[13px] font-bold">계정 관리</h2>
            <p  className="text-[13px]">계정과 연결된 데이터 삭제 등 계정 관련 작업을 관리합니다.</p>
            <button type="button" onClick={() => setShowDeleteAccount(true)}  className="text-[#6B7684] text-[13px] font-bold">회원 탈퇴</button>
          </div>
          <div className="space-y-1 text-center text-[#6B7684]">
            <p  className="text-[13px]">SafeTag v{appVersion || "1.3.1"} · © 2026 SafeTag</p>
            <p  className="text-[13px]">문의처 <a href="mailto:support@safetag.kr" >support@safetag.kr</a></p>

          </div>
        </section>
      </div>

      <AlertDialog open={showDeleteAccount} onOpenChange={(open) => { if (!isDeletingAccount) { setShowDeleteAccount(open); if (!open) { setDeletePhrase(""); setDeleteAcknowledgement(""); } } }}>
        <AlertDialogContent><AlertDialogHeader><AlertDialogTitle>계정을 삭제하시겠어요?</AlertDialogTitle><AlertDialogDescription>계정을 삭제하면 SafeTag 계정과 연결된 등록 물건, QR 코드, 스캔 기록, 메시지, 알림 및 저장된 이미지가 영구적으로 삭제됩니다. 복구할 수 없습니다.</AlertDialogDescription></AlertDialogHeader>
          <div  className="flex flex-col gap-3.5">
            <div  className="flex flex-col"><Label htmlFor="delete-phrase">탈퇴 확인</Label><Input id="delete-phrase" value={deletePhrase} onChange={(event) => setDeletePhrase(event.target.value)} placeholder={DELETE_PHRASE} disabled={isDeletingAccount} /></div>
            <div  className="flex flex-col"><Label htmlFor="delete-acknowledgement">내용 숙지 확인</Label><Input id="delete-acknowledgement" value={deleteAcknowledgement} onChange={(event) => setDeleteAcknowledgement(event.target.value)} placeholder={DELETE_ACKNOWLEDGEMENT} disabled={isDeletingAccount} /></div>
          </div>
          <AlertDialogFooter><AlertDialogCancel disabled={isDeletingAccount}>취소</AlertDialogCancel><AlertDialogAction className="bg-destructive text-white" disabled={!canDeleteAccount || isDeletingAccount} onClick={(event) => { event.preventDefault(); void handleDeleteAccount(); }}>{isDeletingAccount ? "삭제 중..." : "계정 영구 삭제"}</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
