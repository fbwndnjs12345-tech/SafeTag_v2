import { useEffect, useMemo, useState } from "react"
import { ExternalLink, FileText, HelpCircle, LogOut, Mail, Save, ShieldCheck } from "lucide-react"
import { Link } from "wouter"
import AdminLayout from "@/components/admin/admin-layout"
import { useAdminAuth } from "@/hooks/use-admin-auth"
import { useAdminPermissions } from "@/hooks/use-admin-permissions"
import { supabase } from "@/lib/supabase"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import { Textarea } from "@/components/ui/textarea"

type LegalDocumentType = "terms" | "privacy"
type LegalDocumentRow = {
  document_type: LegalDocumentType
  title: string
  description: string
  content: string
  version: string
  effective_date: string
  updated_at: string
  updated_by: string | null
}
type AppSettingRow = { key: string; value: string; updated_at: string; updated_by: string | null }
type UserRow = { id: string; full_name: string | null; email: string }

function InfoRow({ label, value, breakAll = false }: { label: string; value: string; breakAll?: boolean }) {
  return <div className="flex min-w-0 flex-col gap-1.5 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4"><span className="shrink-0 text-sm text-muted-foreground">{label}</span><span className={`min-w-0 text-sm font-medium sm:text-right ${breakAll ? "break-all" : "break-words"}`}>{value}</span></div>
}

function LinkRow({ href, icon: Icon, title, description, external = false }: { href: string; icon: typeof FileText; title: string; description: string; external?: boolean }) {
  const content = <><div className="flex min-w-0 items-center gap-3"><div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-muted"><Icon className="h-4 w-4 text-muted-foreground" /></div><div className="min-w-0"><p className="break-words text-sm font-semibold">{title}</p><p className="mt-0.5 break-words text-xs text-muted-foreground">{description}</p></div></div><ExternalLink className="h-4 w-4 shrink-0 text-muted-foreground" /></>
  return external ? <a href={href} target="_blank" rel="noopener noreferrer" className="flex min-w-0 items-center justify-between gap-4 rounded-xl p-3 transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{content}</a> : <Link href={href} className="flex min-w-0 items-center justify-between gap-4 rounded-xl p-3 transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{content}</Link>
}

function formatDate(value: string | null) {
  if (!value) return "확인할 수 없음"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat("ko-KR", { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).format(date)
}

function LegalDocumentEditor({ document: initialDocument, open, onOpenChange, onSaved }: { document: LegalDocumentRow | null; open: boolean; onOpenChange: (open: boolean) => void; onSaved: (document: LegalDocumentRow) => void }) {
  const [title, setTitle] = useState("")
  const [version, setVersion] = useState("")
  const [content, setContent] = useState("")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    if (!initialDocument) return
    setTitle(initialDocument.title)
    setVersion(initialDocument.version)
    setContent(initialDocument.content)
    setError("")
  }, [initialDocument, open])

  const save = async () => {
    if (!initialDocument) return
    if (!title.trim() || !version.trim() || !content.trim()) {
      setError("제목, 버전, 본문은 모두 입력해야 합니다.")
      return
    }
    setSaving(true)
    setError("")
    const { data, error: updateError } = await supabase.from("legal_documents").update({ title: title.trim(), version: version.trim(), content: content.trim() }).eq("document_type", initialDocument.document_type).eq("updated_at", initialDocument.updated_at).select("document_type, title, description, content, version, effective_date, updated_at, updated_by").maybeSingle()
    if (updateError) {
      setError(updateError.message)
      setSaving(false)
      return
    }
    if (!data) {
      setError("다른 관리자가 문서를 먼저 수정했습니다. 최신 내용을 다시 불러온 후 수정해주세요.")
      setSaving(false)
      return
    }
    onSaved(data as LegalDocumentRow)
    setSaving(false)
    onOpenChange(false)
  }

  return <Dialog open={open} onOpenChange={saving ? undefined : onOpenChange}><DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto"><DialogHeader><DialogTitle>{initialDocument?.document_type === "terms" ? "이용약관 수정" : "개인정보 처리방침 수정"}</DialogTitle><DialogDescription>저장하면 일반 사용자에게 공개되는 문서 내용이 즉시 변경됩니다.</DialogDescription></DialogHeader><div className="space-y-5"><div className="grid gap-4 sm:grid-cols-[1fr_180px]"><div className="space-y-2"><label className="text-sm font-medium">제목</label><Input value={title} onChange={(event) => setTitle(event.target.value)} disabled={saving} /></div><div className="space-y-2"><label className="text-sm font-medium">버전</label><Input value={version} onChange={(event) => setVersion(event.target.value)} disabled={saving} placeholder="v1.2" /></div></div><div className="space-y-2"><label className="text-sm font-medium">본문</label><Textarea value={content} onChange={(event) => setContent(event.target.value)} disabled={saving} className="min-h-[420px] whitespace-pre-wrap font-sans leading-7" /></div>{error ? <p className="break-words rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p> : null}</div><DialogFooter className="gap-2"><Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>취소</Button><Button type="button" onClick={() => void save()} disabled={saving} className="gap-2">{saving ? "저장 중..." : <><Save className="h-4 w-4" />저장</>}</Button></DialogFooter></DialogContent></Dialog>
}

export default function AdminSettingsPage() {
  const { user, isAdmin, signOut } = useAdminAuth()
  const { hasPermission } = useAdminPermissions()
  const canManageSettings = hasPermission("settings.manage")
  const [documents, setDocuments] = useState<Record<LegalDocumentType, LegalDocumentRow | null>>({ terms: null, privacy: null })
  const [legalLoading, setLegalLoading] = useState(true)
  const [legalError, setLegalError] = useState("")
  const [editorType, setEditorType] = useState<LegalDocumentType | null>(null)
  const [appSetting, setAppSetting] = useState<AppSettingRow | null>(null)
  const [appVersionInput, setAppVersionInput] = useState("")
  const [appVersionLoading, setAppVersionLoading] = useState(true)
  const [appVersionSaving, setAppVersionSaving] = useState(false)
  const [appVersionError, setAppVersionError] = useState("")
  const [usersById, setUsersById] = useState<Record<string, UserRow>>({})

  const displayName = useMemo(() => {
    const metadata = user?.user_metadata as Record<string, unknown> | undefined
    const name = metadata?.full_name ?? metadata?.name
    return typeof name === "string" && name.trim() ? name.trim() : "이름 없음"
  }, [user?.user_metadata])
  const userId = user?.id ?? "확인할 수 없음"
  const email = user?.email ?? "이메일 없음"
  const createdAt = user?.created_at ? new Intl.DateTimeFormat("ko-KR", { year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(user.created_at)) : "확인할 수 없음"

  const resolveUser = (id: string | null) => {
    if (!id) return "초기 등록"
    const profile = usersById[id]
    if (!profile) return "확인할 수 없음"
    return profile.full_name?.trim() || profile.email || "확인할 수 없음"
  }

  const loadLegalDocuments = async () => {
    setLegalLoading(true)
    setLegalError("")
    const { data, error } = await supabase.from("legal_documents").select("document_type, title, description, content, version, effective_date, updated_at, updated_by").in("document_type", ["terms", "privacy"])
    if (error) {
      setLegalError("법률 문서 정보를 불러오지 못했습니다.")
      setLegalLoading(false)
      return
    }
    const next: Record<LegalDocumentType, LegalDocumentRow | null> = { terms: null, privacy: null }
    for (const row of (data ?? []) as LegalDocumentRow[]) next[row.document_type] = row
    setDocuments(next)
    const ids = Array.from(new Set((data ?? []).map((row) => (row as LegalDocumentRow).updated_by).filter((id): id is string => Boolean(id))))
    if (ids.length) {
      const { data: profiles } = await supabase.from("users").select("id, full_name, email").in("id", ids)
      setUsersById(Object.fromEntries(((profiles ?? []) as UserRow[]).map((profile) => [profile.id, profile])))
    }
    setLegalLoading(false)
  }

  const loadAppVersion = async () => {
    setAppVersionLoading(true)
    setAppVersionError("")
    const { data, error } = await supabase.from("app_settings").select("key, value, updated_at, updated_by").eq("key", "app_version").maybeSingle()
    if (error) {
      setAppVersionError("앱 버전 정보를 불러오지 못했습니다.")
      setAppVersionLoading(false)
      return
    }
    setAppSetting(data as AppSettingRow | null)
    setAppVersionInput((data as AppSettingRow | null)?.value ?? "0.0.0")
    if (data?.updated_by) {
      const { data: profile } = await supabase.from("users").select("id, full_name, email").eq("id", data.updated_by).maybeSingle()
      if (profile) setUsersById((current) => ({ ...current, [(profile as UserRow).id]: profile as UserRow }))
    }
    setAppVersionLoading(false)
  }

  useEffect(() => {
    void loadLegalDocuments()
    void loadAppVersion()
  }, [])

  const saveAppVersion = async () => {
    const normalized = appVersionInput.trim()
    if (!normalized || normalized.length > 32) {
      setAppVersionError("앱 버전은 1~32자 이내로 입력해주세요.")
      return
    }
    setAppVersionSaving(true)
    setAppVersionError("")
    const { data, error } = await supabase.rpc("admin_update_app_version", { p_version: normalized })
    if (error) {
      setAppVersionError(error.message)
      setAppVersionSaving(false)
      return
    }
    setAppSetting(data as AppSettingRow)
    setAppVersionInput((data as AppSettingRow).value)
    if ((data as AppSettingRow).updated_by) {
      const { data: profile } = await supabase.from("users").select("id, full_name, email").eq("id", (data as AppSettingRow).updated_by).maybeSingle()
      if (profile) setUsersById((current) => ({ ...current, [(profile as UserRow).id]: profile as UserRow }))
    }
    setAppVersionSaving(false)
  }

  const logout = async () => {
    await signOut()
    window.location.assign(`${import.meta.env.BASE_URL}admin/login`)
  }

  return <AdminLayout><div className="space-y-6">
    <div><h1 className="text-2xl font-bold tracking-tight">설정</h1><p className="mt-1 break-words text-sm text-muted-foreground">관리자 계정, 서비스 정보와 공개 설정을 관리합니다.</p></div>

    <div className="grid gap-6 lg:grid-cols-2">
      <Card><CardHeader><div className="flex items-center gap-3"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><ShieldCheck className="h-5 w-5" /></div><div className="min-w-0"><CardTitle className="text-base">관리자 계정</CardTitle><CardDescription>현재 로그인한 관리자 계정 정보입니다.</CardDescription></div></div></CardHeader><CardContent><div className="divide-y divide-border"><InfoRow label="이름" value={displayName} /><InfoRow label="이메일" value={email} breakAll /><InfoRow label="사용자 ID" value={userId} breakAll /><InfoRow label="가입일" value={createdAt} /><InfoRow label="관리자 권한" value={isAdmin ? "관리자" : "확인되지 않음"} /></div><Separator className="my-4" /><Button variant="outline" className="w-full justify-center gap-2" onClick={logout}><LogOut className="h-4 w-4" />로그아웃</Button></CardContent></Card>

      <Card><CardHeader><CardTitle className="text-base">앱 버전</CardTitle><CardDescription>사용자 화면에 표시되는 SafeTag 버전을 관리합니다.</CardDescription></CardHeader><CardContent className="space-y-4"><div className="rounded-2xl border border-border bg-muted/30 p-4"><p className="text-xs text-muted-foreground">현재 버전</p><p className="mt-1 break-all text-2xl font-bold tracking-tight">{appVersionLoading ? "—" : appSetting?.value ?? "0.0.0"}</p></div>{canManageSettings ? <div className="space-y-2"><label htmlFor="app-version" className="text-sm font-medium">새 버전</label><div className="flex flex-col gap-2 sm:flex-row"><Input id="app-version" value={appVersionInput} onChange={(event) => setAppVersionInput(event.target.value)} disabled={appVersionLoading || appVersionSaving} placeholder="1.0.0" className="min-w-0" /><Button onClick={() => void saveAppVersion()} disabled={appVersionLoading || appVersionSaving || !appVersionInput.trim()} className="shrink-0 gap-2">{appVersionSaving ? "저장 중..." : <><Save className="h-4 w-4" />저장</>}</Button></div></div> : null}{appSetting ? <div className="space-y-1 border-t border-border pt-3 text-xs text-muted-foreground"><p className="break-words">마지막 수정 {formatDate(appSetting.updated_at)}</p><p className="break-words">마지막 수정자 {resolveUser(appSetting.updated_by)}</p></div> : null}{appVersionError ? <p className="break-words rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">{appVersionError}</p> : null}</CardContent></Card>
    </div>

    <div className="grid gap-6 lg:grid-cols-2">
      <Card><CardHeader><CardTitle className="text-base">서비스 정보</CardTitle><CardDescription>SafeTag에서 사용하는 기본 연락처입니다.</CardDescription></CardHeader><CardContent><div className="divide-y divide-border"><InfoRow label="서비스명" value="SafeTag" /><div className="py-3"><a href="mailto:support@safetag.kr" className="flex min-w-0 items-center justify-between gap-4 rounded-xl p-2 transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><span className="shrink-0 text-sm text-muted-foreground">지원 이메일</span><span className="flex min-w-0 items-center gap-2 break-all text-sm font-medium"><Mail className="h-4 w-4 shrink-0 text-muted-foreground" />support@safetag.kr</span></a></div><div className="py-3"><a href="mailto:report@safetag.kr" className="flex min-w-0 items-center justify-between gap-4 rounded-xl p-2 transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><span className="shrink-0 text-sm text-muted-foreground">신고 이메일</span><span className="flex min-w-0 items-center gap-2 break-all text-sm font-medium"><Mail className="h-4 w-4 shrink-0 text-muted-foreground" />report@safetag.kr</span></a></div></div></CardContent></Card>

      <Card><CardHeader><CardTitle className="text-base">도움말 및 지원</CardTitle><CardDescription>SafeTag 이용 안내와 문의 방법을 확인합니다.</CardDescription></CardHeader><CardContent className="space-y-1"><LinkRow href="/help" icon={HelpCircle} title="도움말 및 지원" description="자주 묻는 질문과 문제 해결 방법" external /><LinkRow href="/contact" icon={Mail} title="문의 및 신고" description="SafeTag에 문의하거나 신고하기" external /><LinkRow href="mailto:support@safetag.kr" icon={Mail} title="지원 이메일" description="support@safetag.kr" external /><LinkRow href="mailto:report@safetag.kr" icon={Mail} title="신고 이메일" description="report@safetag.kr" external /></CardContent></Card>
    </div>

    <Card><CardHeader><CardTitle className="text-base">법률 문서 관리</CardTitle><CardDescription>SafeTag의 공식 문서를 확인하고 관리자 권한으로 수정합니다.</CardDescription></CardHeader><CardContent className="space-y-4">{(["terms", "privacy"] as LegalDocumentType[]).map((type) => { const document = documents[type]; const label = type === "terms" ? "이용약관" : "개인정보 처리방침"; return <div key={type} className="rounded-2xl border border-border p-4"><div className="flex min-w-0 flex-col gap-4 lg:flex-row lg:items-center lg:justify-between"><div className="min-w-0"><p className="text-sm font-semibold">{label}</p>{legalLoading ? <p className="mt-1 text-xs text-muted-foreground">불러오는 중...</p> : document ? <div className="mt-1 space-y-1 text-xs text-muted-foreground"><p className="break-words">버전 {document.version} · 마지막 수정 {formatDate(document.updated_at)}</p><p className="break-words">마지막 수정자 <span className="font-medium text-foreground">{resolveUser(document.updated_by)}</span></p></div> : <p className="mt-1 text-xs text-destructive">문서를 불러올 수 없습니다.</p>}</div><div className="flex shrink-0 flex-wrap gap-2"><Button variant="outline" size="sm" asChild><a href={type === "terms" ? "/terms" : "/privacy"} target="_blank" rel="noopener noreferrer">보기</a></Button>{canManageSettings && <Button size="sm" onClick={() => setEditorType(type)} disabled={!document || legalLoading}>수정</Button>}</div></div></div> })}{legalError ? <div className="flex flex-col gap-2 rounded-xl bg-destructive/10 p-3 sm:flex-row sm:items-center sm:justify-between"><p className="break-words text-sm text-destructive">{legalError}</p><Button variant="outline" size="sm" onClick={() => void loadLegalDocuments()}>다시 시도</Button></div> : null}</CardContent></Card>

    <Card><CardHeader><CardTitle className="text-base">법률 문서 바로가기</CardTitle><CardDescription>사용자에게 공개되는 현재 문서를 확인합니다.</CardDescription></CardHeader><CardContent className="space-y-1"><LinkRow href="/terms" icon={FileText} title="이용약관" description="SafeTag 서비스 이용약관" external /><LinkRow href="/privacy" icon={FileText} title="개인정보 처리방침" description="개인정보 처리 및 보호에 관한 안내" external /></CardContent></Card>
  </div><LegalDocumentEditor document={editorType ? documents[editorType] : null} open={editorType !== null} onOpenChange={(open) => { if (!open) setEditorType(null) }} onSaved={(saved) => { setDocuments((current) => ({ ...current, [saved.document_type]: saved })); setEditorType(null); void loadLegalDocuments() }} /></AdminLayout>
}
