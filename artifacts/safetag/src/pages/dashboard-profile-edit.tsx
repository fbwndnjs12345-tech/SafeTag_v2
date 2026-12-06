import { useState } from "react"
import { Link, useLocation } from "wouter"
import { ArrowLeft, CheckCircle2 } from "lucide-react"
import { useAuth } from "@/hooks/use-auth"
import { updateCurrentProfile } from "@/lib/profile"
import { useToast } from "@/hooks/use-toast"
import { getUserDisplayName } from "@/lib/user-display"
import { deleteCurrentAccount } from "@/lib/account"

export default function ProfileEditPage() {
  const { user } = useAuth()
  const [, navigate] = useLocation()
  const { toast } = useToast()
  const [name, setName] = useState(() => getUserDisplayName(user) || "")
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const email = user?.email ?? ""
  const provider = user?.app_metadata?.provider ?? "google"
  const save = async () => {
    if (!name.trim()) { toast({ title: "닉네임을 입력해 주세요.", variant: "destructive" }); return }
    setSaving(true)
    try {
      await updateCurrentProfile(name, null)
      toast({ title: "프로필이 변경되었습니다." })
      navigate("/settings")
    } catch (error) {
      toast({ title: "프로필을 저장하지 못했습니다.", description: error instanceof Error ? error.message : "잠시 후 다시 시도해 주세요.", variant: "destructive" })
    } finally { setSaving(false) }
  }
  const withdraw = async () => {
    if (!window.confirm("회원 탈퇴를 진행할까요? 등록한 소지품, QR 코드, 스캔 기록, 메시지와 저장된 이미지가 영구 삭제되며 복구할 수 없습니다.")) return
    setDeleting(true)
    try {
      await deleteCurrentAccount()
      navigate("/")
    } catch (error) {
      toast({ title: "회원 탈퇴를 완료하지 못했습니다.", description: error instanceof Error ? error.message : "잠시 후 다시 시도해 주세요.", variant: "destructive" })
    } finally { setDeleting(false) }
  }
  return <main style={{ minHeight: "100dvh", background: "#F2F4F6", color: "#191F28", fontFamily: "Pretendard, -apple-system, BlinkMacSystemFont, sans-serif", paddingBottom: "calc(100px + env(safe-area-inset-bottom))" }}>
    <header style={{ height: 60, display: "flex", alignItems: "center", gap: 12, padding: "0 20px" }}>
      <Link href="/settings" aria-label="설정으로 돌아가기" style={{ color: "inherit", display: "flex" }}><ArrowLeft size={21}/></Link>
      <h1 style={{ margin: 0, fontSize: 19, fontWeight: 800 }}>프로필 수정</h1>
    </header>
    <section style={{ margin: "12px 20px", padding: 20, borderRadius: 20, background: "#FFFFFF" }}>
      <label htmlFor="profile-nickname" style={{ display: "block", marginBottom: 8, fontSize: 13, fontWeight: 700 }}>닉네임</label>
      <input id="profile-nickname" value={name} onChange={event => setName(event.target.value)} maxLength={50} autoComplete="nickname" style={{ width: "100%", height: 48, boxSizing: "border-box", border: "1px solid #E5E8EB", borderRadius: 12, padding: "0 14px", fontSize: 16, outlineColor: "#3182F6" }}/>
      <label htmlFor="profile-email" style={{ display: "block", margin: "22px 0 8px", fontSize: 13, fontWeight: 700 }}>연동 계정 이메일</label>
      <input id="profile-email" value={email} disabled readOnly style={{ width: "100%", height: 48, boxSizing: "border-box", border: "1px solid #E5E8EB", borderRadius: 12, padding: "0 14px", fontSize: 14, color: "#8B95A1", background: "#F2F4F6" }}/>
      <span style={{ display: "inline-flex", alignItems: "center", gap: 5, marginTop: 10, padding: "5px 8px", borderRadius: 7, background: "#E8F8F0", color: "#00A854", fontSize: 11, fontWeight: 700 }}><CheckCircle2 size={13}/>{provider === "google" ? "Google 연동됨" : provider + " 연동됨"}</span>
      <p style={{ margin: "10px 0 0", color: "#8B95A1", fontSize: 12, lineHeight: 1.55 }}>연동 계정 이메일은 보안을 위해 이 화면에서 변경할 수 없습니다.</p>
    </section>
    <div style={{ position: "fixed", left: 0, right: 0, bottom: 0, padding: "12px 20px calc(16px + env(safe-area-inset-bottom))", background: "#FFFFFF", borderTop: "1px solid #E5E8EB" }}>
      <button type="button" onClick={() => void save()} disabled={saving || !name.trim()} style={{ width: "100%", maxWidth: 440, height: 52, display: "block", margin: "0 auto", border: 0, borderRadius: 14, background: "#3182F6", color: "#FFFFFF", fontSize: 15, fontWeight: 750, opacity: saving || !name.trim() ? .55 : 1 }}>{saving ? "저장 중..." : "변경사항 저장하기"}</button>
    </div>
    <div style={{ padding: "48px 20px 28px", textAlign: "center" }}>
      <button type="button" onClick={() => void withdraw()} disabled={deleting} style={{ border: 0, background: "transparent", color: "#8B95A1", fontSize: 12, cursor: deleting ? "wait" : "pointer" }}>{deleting ? "탈퇴 처리 중..." : "회원 탈퇴"}</button>
    </div>
  </main>
}
