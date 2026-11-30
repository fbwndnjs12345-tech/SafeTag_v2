import { useEffect, useRef, useState, type CSSProperties } from "react";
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
function readThemePreference(): "light" | "dark" | null {
  try {
    const value = window.localStorage.getItem("safetag_theme");
    return value === "dark" || value === "light" ? value : null;
  } catch {
    return null;
  }
}

function writeThemePreference(value: "light" | "dark") {
  try { window.localStorage.setItem("safetag_theme", value); } catch { /* Theme still works for this session without storage. */ }
}

const DELETE_PHRASE = "탈퇴하겠습니다";
const DELETE_ACKNOWLEDGEMENT = "이 내용을 충분히 숙지하였습니다";
const C = { page: "#F2F4F6", white: "#FFFFFF", ink: "#191F28", muted: "#6B7684", subtle: "#6B7684", blue: "#3182F6", green: "#00B06B", red: "#F04452", line: "#F2F4F6" };
const contentStyle: CSSProperties = { width: "100%", maxWidth: 480, margin: "0 auto", boxSizing: "border-box", paddingBottom: "calc(116px + env(safe-area-inset-bottom))", fontFamily: "Pretendard Variable, Pretendard, Inter, sans-serif", color: C.ink, WebkitFontSmoothing: "antialiased" };
const sectionTitle: CSSProperties = { margin: 0, padding: "0 4px 8px", fontSize: 13, lineHeight: "18px", fontWeight: 600, color: C.muted };
const groupCard: CSSProperties = { backgroundColor: C.white, borderRadius: 22, overflow: "hidden", boxSizing: "border-box" };
const rowStyle: CSSProperties = { minHeight: 62, padding: "13px 18px", display: "flex", flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, boxSizing: "border-box", borderBottom: "1px solid #F2F4F6" };
const resetButton: CSSProperties = { border: "none", cursor: "pointer", font: "inherit" };

function SettingLink({ href, title, description, last = false, isDark = false }: { href: string; title: string; description?: string; last?: boolean; isDark?: boolean }) {
  return <Link href={href} style={{ ...rowStyle, minHeight: 64, borderBottom: last ? "none" : rowStyle.borderBottom, color: isDark ? "#F4F4F6" : C.ink, textDecoration: "none" }}>
    <span style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 0 }}>
      <span style={{ fontSize: 14, fontWeight: 650 }}>{title}</span>
      {description && <span style={{ fontSize: 12, color: C.subtle }}>{description}</span>}
    </span>
    <ChevronRight aria-hidden="true" style={{ width: 18, height: 18, color: "#6B7684", flexShrink: 0 }} />
  </Link>;
}

export default function SettingsPage() {
  const { toast } = useToast();
  const { user, signOut } = useAuth();
  const [, navigate] = useLocation();
  const { language, setLanguage } = useLanguage();
  const { resolvedTheme, theme, setTheme } = useTheme();
  const isDark = (resolvedTheme ?? theme) === "dark";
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
    else writeThemePreference(resolvedTheme === "dark" ? "dark" : "light");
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
      const { data, error } = await supabase.from("items").select("*").eq("user_id", user.id).order("created_at", { ascending: false });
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
    <div style={{ minHeight: "100dvh", width: "100%", backgroundColor: C.page, boxSizing: "border-box" }}>
      <div style={contentStyle}>
        <header style={{ position: "sticky", top: 0, zIndex: 30, minHeight: "64px", padding: "calc(12px + env(safe-area-inset-top)) 24px 10px", backgroundColor: isDark ? "rgba(16, 16, 19, 0.92)" : "rgba(242, 244, 246, 0.92)", backdropFilter: "blur(12px)", display: "flex", flexDirection: "row", alignItems: "center", boxSizing: "border-box" }}>
          <h1 style={{ margin: 0, fontSize: "21px", lineHeight: 1.3, fontWeight: 800, color: isDark ? "#F4F4F6" : "#191F28", letterSpacing: "-0.02em" }}>설정</h1>
        </header>

        <section aria-label="프로필" style={{ margin: "6px 20px 0", backgroundColor: C.white, borderRadius: 22, padding: 20, boxSizing: "border-box" }}>
          <div style={{ display: "flex", flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
            <div style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: 13, minWidth: 0, flex: 1 }}>
              <button type="button" aria-label="아바타 이미지 변경" onClick={() => avatarInputRef.current?.click()} style={{ ...resetButton, position: "relative", width: 56, height: 56, borderRadius: 9999, backgroundColor: C.page, padding: 0, flexShrink: 0, overflow: "visible" }}>
                {avatarPreview || authAvatarUrl ? <img src={avatarPreview ?? authAvatarUrl} alt="프로필 아바타" style={{ width: 56, height: 56, borderRadius: 9999, objectFit: "cover", display: "block" }} /> : <span style={{ width: 56, height: 56, borderRadius: 9999, display: "flex", alignItems: "center", justifyContent: "center", backgroundColor: "#E8EDF3", color: C.muted, fontSize: 18, fontWeight: 700 }}>{name.slice(0, 1) || <UserRound size={22} />}</span>}
                <span style={{ position: "absolute", right: -2, bottom: -2, width: 22, height: 22, borderRadius: 9999, backgroundColor: C.blue, color: C.white, border: "2px solid #FFFFFF", display: "flex", alignItems: "center", justifyContent: "center", boxSizing: "border-box" }}><Camera size={11} strokeWidth={2.2} /></span>
              </button>
              <input ref={avatarInputRef} type="file" accept="image/jpeg,image/png,image/webp" style={{ display: "none" }} onChange={(event) => { handleAvatarSelect(event.target.files?.[0]); event.currentTarget.value = ""; }} />
              <div style={{ minWidth: 0, flex: 1 }}>
                <p style={{ margin: 0, fontSize: 17, fontWeight: 750, color: C.ink, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{name || "사용자"}</p>
                <p style={{ margin: "4px 0 0", fontSize: 13, color: C.subtle, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{maskedEmail}</p>
                <div style={{ display: "flex", flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 5, marginTop: 6 }}>
                  {googleLinked ? <span style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "3px 7px", borderRadius: 9999, backgroundColor: "#EAF8F1", color: "#078653", fontSize: 10.5, fontWeight: 700 }}><ShieldCheck size={11} />Google 연동됨</span> : <span style={{ fontSize: 10.5, color: C.subtle }}>Google 미연동</span>}
                  {linkedProviders.filter((provider) => provider !== "google").map((provider) => <span key={provider} style={{ fontSize: 10.5, color: C.muted }}>{providerLabels[provider].name} 연동됨</span>)}
                </div>
              </div>
            </div>
            <button type="button" onClick={() => setProfileOpen((open) => !open)} aria-expanded={profileOpen} style={{ ...resetButton, flexShrink: 0, padding: "7px 12px", borderRadius: 10, backgroundColor: C.page, color: C.ink, fontSize: 12.5, fontWeight: 600, whiteSpace: "nowrap" }}>{profileOpen ? "접기" : "프로필 수정"}</button>
          </div>
          {profileOpen && <div style={{ marginTop: 20, paddingTop: 18, borderTop: "1px solid #F2F4F6", display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
              <Label htmlFor="settings-name" style={{ fontSize: 12, color: C.muted, fontWeight: 600 }}>이름</Label>
              <Input id="settings-name" value={name} onChange={(event) => setName(event.target.value)} style={{ width: "100%", boxSizing: "border-box", height: 46, borderRadius: 14, backgroundColor: C.page, padding: "0 14px", border: "1px solid transparent", fontSize: 14 }} />
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
              <Label htmlFor="settings-email" style={{ fontSize: 12, color: C.muted, fontWeight: 600 }}>이메일</Label>
              <Input id="settings-email" value={email} disabled readOnly style={{ width: "100%", boxSizing: "border-box", height: 46, borderRadius: 14, backgroundColor: C.page, padding: "0 14px", color: C.subtle, opacity: 1, border: "1px solid transparent", fontSize: 14 }} />
            </div>
            <p style={{ margin: 0, fontSize: 11.5, color: C.subtle }}>JPG, JPEG, PNG, WEBP · 최대 5MB</p>
            <button type="button" onClick={() => void handleSaveProfile()} disabled={isSaving} style={{ ...resetButton, width: "100%", height: 46, borderRadius: 14, backgroundColor: C.blue, color: C.white, fontSize: 14, fontWeight: 700, opacity: isSaving ? .65 : 1 }}>{isSaving ? "저장 중..." : "변경사항 저장"}</button>
          </div>}
        </section>

        <section aria-label="알림 설정" style={{ margin: "24px 20px 0" }}>
          <h2 style={{ ...sectionTitle, color: isDark ? "#9E9EA8" : "#6B7684" }}>알림 설정</h2>
          {user?.id ? <PushNotificationSettings userId={user.id} variant="settings" /> : <div style={{ ...groupCard, padding: 18, color: C.subtle, fontSize: 13 }}>로그인 정보를 확인할 수 없습니다.</div>}
        </section>

        <section aria-label="화면 및 언어" style={{ margin: "24px 20px 0" }}>
          <h2 style={{ ...sectionTitle, color: isDark ? "#9E9EA8" : "#6B7684" }}>화면 및 언어</h2>
          <div style={groupCard}>
            <div style={rowStyle}>
              <span style={{ display: "flex", flexDirection: "column", gap: 4 }}><span style={{ fontSize: 14, fontWeight: 650 }}>테마</span><span style={{ fontSize: 12, color: C.subtle }}>라이트 / 다크 모드</span></span>
              <div role="group" aria-label="테마 선택" style={{ display: "inline-flex", flexDirection: "row", backgroundColor: isDark ? "#25252D" : "#E2E5E9", padding: "3px", borderRadius: "10px", gap: "2px" }}>
                {(["light", "dark"] as const).map((mode) => <button key={mode} type="button" aria-pressed={(mode === "dark") === isDark} onClick={() => { writeThemePreference(mode); setTheme(mode); }} style={(mode === "dark") === isDark ? { backgroundColor: isDark ? "#3A3A46" : "#FFFFFF", color: isDark ? "#FFFFFF" : "#191F28", fontWeight: 700, fontSize: "13px", padding: "6px 12px", borderRadius: "8px", border: "none", boxShadow: "0 1px 3px rgba(0, 0, 0, 0.16)", cursor: "pointer", transition: "all 0.18s ease" } : { backgroundColor: "transparent", color: isDark ? "#8E8E98" : "#6B7684", fontWeight: 500, fontSize: "13px", padding: "6px 12px", borderRadius: "8px", border: "none", cursor: "pointer" }}>{mode === "light" ? "라이트" : "다크"}</button>)}
              </div>
            </div>
            <div style={{ ...rowStyle, borderBottom: "none" }}>
              <span style={{ display: "flex", flexDirection: "column", gap: 4 }}><span style={{ fontSize: 14, fontWeight: 650 }}>언어</span><span style={{ fontSize: 12, color: C.subtle }}>앱 표시 언어</span></span>
              <div role="group" aria-label="앱 표시 언어" style={{ display: "inline-flex", flexDirection: "row", backgroundColor: isDark ? "#25252D" : "#E2E5E9", padding: "3px", borderRadius: "10px", gap: "2px" }}>
                {(["ko", "en"] as const).map((lang) => <button key={lang} type="button" aria-pressed={language === lang} onClick={() => void handleLanguageChange(lang)} style={language === lang ? { backgroundColor: isDark ? "#3A3A46" : "#FFFFFF", color: isDark ? "#FFFFFF" : "#191F28", fontWeight: 700, fontSize: "13px", padding: "6px 12px", borderRadius: "8px", border: "none", boxShadow: "0 1px 3px rgba(0, 0, 0, 0.16)", cursor: "pointer", transition: "all 0.18s ease" } : { backgroundColor: "transparent", color: isDark ? "#8E8E98" : "#6B7684", fontWeight: 500, fontSize: "13px", padding: "6px 12px", borderRadius: "8px", border: "none", cursor: "pointer" }}>{lang === "ko" ? "한국어" : "English"}</button>)}
              </div>
            </div>
          </div>
        </section>

        <section aria-label="보안 및 지원" style={{ margin: "24px 20px 0" }}>
          <h2 style={{ ...sectionTitle, color: isDark ? "#9E9EA8" : "#6B7684" }}>보안 및 지원</h2>
          <div style={groupCard}>
            <SettingLink href="/support" title="1:1 고객센터" description="도움말, 문의, 신고" isDark={isDark} />
            <SettingLink href="/terms" title="이용약관" isDark={isDark} />
            <SettingLink href="/privacy" title="개인정보처리방침" last isDark={isDark} />
          </div>
        </section>

        <section aria-label="데이터 백업" style={{ margin: "24px 20px 0" }}>
          <button type="button" onClick={() => void handleDownloadBackup()} style={{ ...resetButton, width: "100%", minHeight: 52, borderRadius: 16, padding: "0 16px", backgroundColor: C.white, color: C.ink, fontSize: 14, fontWeight: 700, textAlign: "left" }}>내 소지품 데이터 백업 (JSON)</button>
        </section>

        <section aria-label="계정" style={{ padding: "24px 20px 0", boxSizing: "border-box" }}>
          <button type="button" onClick={() => void signOut()} style={{ ...resetButton, width: "100%", height: 52, borderRadius: 18, backgroundColor: C.white, color: C.ink, fontSize: 15, fontWeight: 600 }}>로그아웃</button>
          <div style={{ marginTop: 20, textAlign: "center" }}>
            <p style={{ margin: 0, fontSize: 12, color: C.subtle }}>SafeTag v{appVersion || "1.3.1"} · © 2026 SafeTag</p>
            <p style={{ margin: "3px 0 0", fontSize: 12, color: C.subtle }}>문의처 <a href="mailto:support@safetag.kr" style={{ color: "inherit", textDecoration: "none" }}>support@safetag.kr</a></p>
            <button type="button" onClick={() => setShowDeleteAccount(true)} disabled={isDeletingAccount} style={{ ...resetButton, marginTop: 14, padding: 4, background: "none", color: C.red, fontSize: 12.5, textDecoration: "underline", textUnderlineOffset: 3, opacity: isDeletingAccount ? .5 : 1 }}>계정 삭제</button>
          </div>
        </section>
      </div>

      <AlertDialog open={showDeleteAccount} onOpenChange={(open) => { if (!isDeletingAccount) { setShowDeleteAccount(open); if (!open) { setDeletePhrase(""); setDeleteAcknowledgement(""); } } }}>
        <AlertDialogContent><AlertDialogHeader><AlertDialogTitle>계정을 삭제하시겠어요?</AlertDialogTitle><AlertDialogDescription>계정을 삭제하면 SafeTag 계정과 연결된 등록 물건, QR 코드, 스캔 기록, 메시지, 알림 및 저장된 이미지가 영구적으로 삭제됩니다. 복구할 수 없습니다.</AlertDialogDescription></AlertDialogHeader>
          <div style={{ display: "flex", flexDirection: "column", gap: 14, padding: "8px 0" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 7 }}><Label htmlFor="delete-phrase">탈퇴 확인</Label><Input id="delete-phrase" value={deletePhrase} onChange={(event) => setDeletePhrase(event.target.value)} placeholder={DELETE_PHRASE} disabled={isDeletingAccount} /></div>
            <div style={{ display: "flex", flexDirection: "column", gap: 7 }}><Label htmlFor="delete-acknowledgement">내용 숙지 확인</Label><Input id="delete-acknowledgement" value={deleteAcknowledgement} onChange={(event) => setDeleteAcknowledgement(event.target.value)} placeholder={DELETE_ACKNOWLEDGEMENT} disabled={isDeletingAccount} /></div>
          </div>
          <AlertDialogFooter><AlertDialogCancel disabled={isDeletingAccount}>취소</AlertDialogCancel><AlertDialogAction className="bg-destructive text-white" disabled={!canDeleteAccount || isDeletingAccount} onClick={(event) => { event.preventDefault(); void handleDeleteAccount(); }}>{isDeletingAccount ? "삭제 중..." : "계정 영구 삭제"}</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
