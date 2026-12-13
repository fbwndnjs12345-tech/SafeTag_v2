import { useEffect, useState } from "react"
import { Search, ShieldCheck, UserPlus, Trash2, X, Crown, SlidersHorizontal } from "lucide-react"
import AdminLayout from "@/components/admin/admin-layout"
import { useAdminAuth } from "@/hooks/use-admin-auth"
import { ADMIN_ADMINS_PAGE_SIZE, useAdminAdminsPage, useAdminUserCandidates, type AdminRow } from "@/hooks/use-admin-admins"
import { ADMIN_PERMISSION_KEYS, ADMIN_PERMISSION_LABELS, getAdminPermissions, setAdminPermissions, getAdminPermissionDependency, type AdminPermission, useAdminPermissions } from "@/hooks/use-admin-permissions"

type RemoveTarget = { user_id: string; name: string; email: string }

function formatDate(value: string) { return new Date(value).toLocaleString("ko-KR") }
function StatusBadge({ active }: { active: boolean }) { return <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-medium ${active ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-border bg-muted text-muted-foreground"}`}>{active ? "활성" : "비활성"}</span> }
function FinalAdminBadge() { return <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary"><Crown className="h-3 w-3" />최종 관리자</span> }

export default function AdminAdminsPage() {
  const { user: currentUser, isFinalAdmin } = useAdminAuth()
  const { hasPermission } = useAdminPermissions()
  const [searchInput, setSearchInput] = useState("")
  const [search, setSearch] = useState("")
  const [page, setPage] = useState(0)
  const [addOpen, setAddOpen] = useState(false)
  const [removeTarget, setRemoveTarget] = useState<RemoveTarget | null>(null)
  const [permissionTarget, setPermissionTarget] = useState<AdminRow | null>(null)
  const [actionError, setActionError] = useState("")
  const [actionLoading, setActionLoading] = useState(false)
  const { data, total, loading, error, reload } = useAdminAdminsPage(page, search)
  const pageCount = Math.max(1, Math.ceil(total / ADMIN_ADMINS_PAGE_SIZE))
  const isRootAdmin = isFinalAdmin

  useEffect(() => { setPage(0) }, [search])

  const submitSearch = (event: React.FormEvent) => {
    event.preventDefault()
    setSearch(searchInput.trim())
  }

  const setFinalAdmin = async (userId: string, enabled: boolean, email: string) => {
    if (!isRootAdmin || actionLoading) return
    const action = enabled ? "최종 관리자" : "일반 관리자"
    if (!window.confirm(`${email} 계정을 ${action}(으)로 변경하시겠습니까?`)) return
    setActionLoading(true)
    setActionError("")
    try {
      const { supabase } = await import("@/lib/supabase")
      const { error } = await supabase.rpc("admin_set_final_admin", { p_user_id: userId, p_is_final_admin: enabled })
      if (error) throw error
      await reload()
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "최종 관리자 권한을 변경하지 못했습니다.")
    } finally {
      setActionLoading(false)
    }
  }

  const removeAdmin = async () => {
    if (!removeTarget || !isRootAdmin) return
    if (!window.confirm(`${removeTarget.email}의 관리자 권한을 제거하시겠습니까?`)) return
    setActionLoading(true)
    setActionError("")
    try {
      const { supabase } = await import("@/lib/supabase")
      const { error } = await supabase.rpc("admin_remove_admin", { p_user_id: removeTarget.user_id })
      if (error) throw error
      setRemoveTarget(null)
      await reload()
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "관리자 권한을 제거하지 못했습니다.")
    } finally {
      setActionLoading(false)
    }
  }

  return <AdminLayout><div className="space-y-5">
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div><h1 className="text-2xl font-bold">관리자 계정</h1><p className="mt-1 text-sm text-muted-foreground">SafeTag Admin에 접근할 수 있는 관리자 membership을 관리합니다.</p></div>
      {hasPermission("admins.add") && <button type="button" onClick={() => { setActionError(""); setAddOpen(true) }} className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground"><UserPlus className="h-4 w-4" />관리자 추가</button>}
    </div>

    <form onSubmit={submitSearch} className="flex min-w-0 flex-col gap-2 sm:flex-row">
      <div className="relative min-w-0 flex-1"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><input value={searchInput} onChange={e => setSearchInput(e.target.value)} placeholder="이름, 이메일, 사용자 ID 검색" className="w-full min-w-0 rounded-xl border border-border bg-background py-2.5 pl-9 pr-4 text-sm outline-none focus:ring-2 focus:ring-primary/30" /></div>
      <button type="submit" className="rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground">검색</button>
      {search && <button type="button" onClick={() => { setSearchInput(""); setSearch("") }} className="rounded-xl border border-border px-4 py-2.5 text-sm">초기화</button>}
    </form>

    {!isRootAdmin && <div className="rounded-xl border border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">관리자 계정의 최종 관리자 지정 및 해제는 최종 관리자 지정 권한을 가진 계정에서만 가능합니다. 현재 계정에서는 다른 관리자 기능을 그대로 사용할 수 있습니다.</div>}

    <div className="overflow-hidden rounded-2xl border border-border bg-card">
      {loading ? <State text="관리자 정보를 불러오는 중..." /> : error ? <div className="p-6 text-center"><State text="관리자 정보를 불러오지 못했습니다." /><button onClick={() => void reload()} className="mt-3 rounded-xl border border-border px-4 py-2 text-sm">다시 시도</button></div> : !data.length ? <State text={search ? "검색 결과가 없습니다." : "등록된 관리자가 없습니다."} /> : <>
        <div className="hidden md:block">
          <table className="w-full table-fixed text-sm">
            <colgroup><col className="w-[34%]" /><col className="w-[16%]" /><col className="w-[12%]" /><col className="w-[15%]" /><col className="w-[23%]" /></colgroup>
            <thead><tr className="border-b bg-muted/40 text-left text-muted-foreground"><th className="px-4 py-3">관리자</th><th className="px-4 py-3">권한</th><th className="px-4 py-3">계정 상태</th><th className="px-4 py-3">관리자 등록일</th><th className="px-4 py-3 text-right">관리</th></tr></thead>
            <tbody>{data.map(admin => {
              const isSelf = currentUser?.id === admin.user_id
              const isRoot = admin.is_final_admin
              return <tr key={admin.user_id} className="border-b last:border-0">
                <td className="px-4 py-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    {admin.avatar_url ? <img src={admin.avatar_url} alt="" className="h-8 w-8 shrink-0 rounded-full object-cover"  loading="lazy" onError={(event) => { event.currentTarget.style.visibility = "hidden"; }}/> : <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted"><ShieldCheck className="h-4 w-4" /></div>}
                    <div className="min-w-0">
                      <div className="flex min-w-0 items-center gap-2"><p className="truncate font-medium">{admin.full_name || "이름 없음"}</p>{isSelf && <span className="shrink-0 text-[11px] text-primary">현재 로그인</span>}</div>
                      <p className="truncate text-xs text-muted-foreground" title={admin.email}>{admin.email}</p>{isSelf&&<span style={{display:"inline-block",marginTop:4,background:"#EAF2FF",color:"#2167D5",borderRadius:99,padding:"2px 8px",fontSize:10,fontWeight:750}}>현재 계정</span>}
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3">{admin.is_final_admin ? <FinalAdminBadge /> : <span className="text-xs text-muted-foreground">일반 관리자</span>}</td>
                <td className="px-4 py-3"><StatusBadge active={admin.is_active} /></td>
                <td className="px-4 py-3 text-xs text-muted-foreground">{formatDate(admin.admin_created_at)}</td>
                <td className="px-4 py-3"><div className="flex flex-wrap justify-end gap-1.5">
                  {isRootAdmin && !isRoot && hasPermission("admins.permissions") && <button type="button" onClick={() => setPermissionTarget(admin)} className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium hover:bg-muted"><SlidersHorizontal className="h-3.5 w-3.5" />권한</button>}{isRootAdmin && !isRoot && hasPermission("admins.final") && <button type="button" disabled={actionLoading} onClick={() => void setFinalAdmin(admin.user_id, !admin.is_final_admin, admin.email)} className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium hover:bg-muted disabled:opacity-50"><Crown className="h-3.5 w-3.5" />{admin.is_final_admin ? "해제" : "최종 관리자"}</button>}
                  {isRootAdmin && !isSelf && !isRoot && hasPermission("admins.remove") && <button type="button" onClick={() => setRemoveTarget({ user_id: admin.user_id, name: admin.full_name || "이름 없음", email: admin.email })} className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium hover:bg-muted"><Trash2 className="h-3.5 w-3.5" />권한 제거</button>}
                </div></td>
              </tr>
            })}</tbody>
          </table>
        </div>

        <div className="divide-y md:hidden">{data.map(admin => { const isSelf = currentUser?.id === admin.user_id; const isRoot = admin.is_final_admin; return <div key={admin.user_id} className="p-4"><div className="flex items-start gap-3">{admin.avatar_url ? <img src={admin.avatar_url} alt="" className="h-10 w-10 shrink-0 rounded-full object-cover"  loading="lazy" onError={(event) => { event.currentTarget.style.visibility = "hidden"; }}/> : <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted"><ShieldCheck className="h-4 w-4" /></div>}<div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><p className="break-words font-medium">{admin.full_name || "이름 없음"}</p>{admin.is_final_admin && <FinalAdminBadge />}{isSelf && <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs text-primary">현재 계정</span>}</div><p className="mt-1 break-all text-sm text-muted-foreground">{admin.email}</p><p className="mt-2 break-all font-mono text-[11px] text-muted-foreground">{admin.user_id}</p></div></div><div className="mt-3 flex flex-wrap items-center justify-between gap-2"><div className="flex items-center gap-2"><StatusBadge active={admin.is_active} /><span className="text-xs text-muted-foreground">등록 {formatDate(admin.admin_created_at)}</span></div><div className="flex flex-wrap justify-end gap-2">{isRootAdmin && !isRoot && hasPermission("admins.permissions") && <button type="button" onClick={() => setPermissionTarget(admin)} className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-xs font-medium"><SlidersHorizontal className="h-3.5 w-3.5" />권한 설정</button>}{isRootAdmin && !isRoot && hasPermission("admins.final") && <button type="button" disabled={actionLoading} onClick={() => void setFinalAdmin(admin.user_id, !admin.is_final_admin, admin.email)} className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-xs font-medium disabled:opacity-50">{admin.is_final_admin ? "최종 관리자 해제" : "최종 관리자 지정"}</button>}{isRootAdmin && !isSelf && !isRoot && hasPermission("admins.remove") && <button type="button" onClick={() => setRemoveTarget({ user_id: admin.user_id, name: admin.full_name || "이름 없음", email: admin.email })} className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-xs font-medium"><Trash2 className="h-3.5 w-3.5" />권한 제거</button>}</div></div></div>})}</div>

        <div className="flex flex-col gap-3 border-t border-border p-4 sm:flex-row sm:items-center sm:justify-between"><p className="text-xs text-muted-foreground">총 {total.toLocaleString("ko-KR")}명</p><div className="flex flex-wrap items-center justify-end gap-1"><button disabled={page === 0} onClick={() => setPage(p => p - 1)} className="rounded-lg border border-border px-3 py-1.5 text-xs disabled:opacity-40">이전</button>{Array.from({ length: Math.min(pageCount, 5) }, (_, i) => { const start = Math.min(Math.max(page - 2, 0), Math.max(pageCount - 5, 0)); return start + i }).map(p => <button key={p} onClick={() => setPage(p)} className={`rounded-lg px-3 py-1.5 text-xs ${p === page ? "bg-primary text-primary-foreground" : "border border-border"}`}>{p + 1}</button>)}<button disabled={page >= pageCount - 1} onClick={() => setPage(p => p + 1)} className="rounded-lg border border-border px-3 py-1.5 text-xs disabled:opacity-40">다음</button></div></div>
      </>}
    </div>

    {actionError && <p className="break-words text-sm text-destructive">관리자 권한 작업에 실패했습니다: {actionError}</p>}
    {permissionTarget && <PermissionDialog admin={permissionTarget} onClose={() => setPermissionTarget(null)} onSaved={async () => { setPermissionTarget(null); await reload() }} />}
    {addOpen && <AddAdminDialog onClose={() => setAddOpen(false)} onSuccess={async () => { setAddOpen(false); await reload() }} />}
    {removeTarget && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"><div className="w-full max-w-md rounded-2xl border border-border bg-background p-5 shadow-xl"><div className="flex shrink-0 items-start justify-between gap-4 border-b border-border px-5 py-4"><div><h2 className="font-semibold">관리자 권한을 제거하시겠습니까?</h2><p className="mt-2 text-sm text-muted-foreground">이 작업을 수행하면 해당 사용자는 더 이상 SafeTag Admin에 접근할 수 없습니다. 일반 SafeTag 사용자 계정과 데이터는 삭제되지 않습니다.</p></div><button onClick={() => setRemoveTarget(null)} disabled={actionLoading} className="rounded-lg p-1 hover:bg-muted"><X className="h-5 w-5" /></button></div><div className="mt-4 rounded-xl bg-muted/50 p-3 text-sm"><p className="font-medium break-words">{removeTarget.name}</p><p className="mt-1 break-all text-muted-foreground">{removeTarget.email}</p></div><div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><button disabled={actionLoading} onClick={() => setRemoveTarget(null)} className="rounded-xl border border-border px-4 py-2.5 text-sm">취소</button><button disabled={actionLoading} onClick={() => void removeAdmin()} className="rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground disabled:opacity-50">{actionLoading ? "처리 중..." : "관리자 권한 제거"}</button></div></div></div>}
  </div></AdminLayout>
}

function AddAdminDialog({ onClose, onSuccess }: { onClose: () => void; onSuccess: () => Promise<void> }) {
  const [search, setSearch] = useState("")
  const [selected, setSelected] = useState<{ user_id: string; email: string; full_name: string | null } | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const candidates = useAdminUserCandidates(search)

  const addAdmin = async () => {
    if (!selected) return; if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(selected.email)) { setError("유효한 이메일 주소를 확인할 수 없습니다."); return }
    setSaving(true); setError("")
    try {
      const { supabase } = await import("@/lib/supabase")
      const { error } = await supabase.rpc("admin_add_admin", { p_user_id: selected.user_id })
      if (error) throw error
      await onSuccess()
    } catch (error) {
      setError(error instanceof Error ? error.message : "관리자 권한을 부여하지 못했습니다.")
    } finally { setSaving(false) }
  }

  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"><div className="w-full max-w-lg rounded-2xl border border-border bg-background p-5 shadow-xl"><div className="flex items-start justify-between gap-4"><div><h2 className="font-semibold">관리자 추가</h2><p className="mt-1 text-sm text-muted-foreground">이미 SafeTag에 가입한 사용자만 관리자 후보로 선택할 수 있습니다.</p></div><button onClick={onClose} disabled={saving} className="rounded-lg p-1 hover:bg-muted"><X className="h-5 w-5" /></button></div><div className="mt-4"><input autoFocus value={search} onChange={e => setSearch(e.target.value)} placeholder="이름, 이메일, 사용자 ID 검색" className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/30" /></div><div className="mt-3 max-h-64 overflow-y-auto rounded-xl border border-border">{candidates.loading ? <State text="사용자를 검색하는 중..." /> : !search.trim() ? <State text="검색어를 입력해주세요." /> : !candidates.data.length ? <State text="관리자로 추가할 사용자를 찾을 수 없습니다." /> : candidates.data.map(candidate => <button key={candidate.user_id} type="button" onClick={() => setSelected(candidate)} className={`block w-full p-3 text-left hover:bg-muted/50 ${selected?.user_id === candidate.user_id ? "bg-primary/5" : ""}`}><div className="flex items-center gap-3">{candidate.avatar_url ? <img src={candidate.avatar_url} alt="" className="h-9 w-9 rounded-full object-cover"  loading="lazy" onError={(event) => { event.currentTarget.style.visibility = "hidden"; }}/> : <div className="h-9 w-9 rounded-full bg-muted" />}<div className="min-w-0"><p className="break-words text-sm font-medium">{candidate.full_name || "이름 없음"}</p><p className="break-all text-xs text-muted-foreground">{candidate.email}</p></div></div></button>)}</div>{selected && <div className="mt-4 rounded-xl border border-border bg-muted/30 p-4"><p className="text-sm font-medium">관리자 권한을 부여하시겠습니까?</p><p className="mt-2 break-words text-sm">{selected.full_name || "이름 없음"}</p><p className="break-all text-sm text-muted-foreground">{selected.email}</p><p className="mt-2 text-xs text-muted-foreground">일반 관리자: 부여된 메뉴·작업 권한만 사용합니다. 최고 관리자: 관리자 권한과 운영상 핵심 설정을 관리할 수 있습니다. 최고 관리자 지정은 별도 권한으로 승인해야 합니다.</p></div>}{error && <p className="mt-3 rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}<div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><button disabled={saving} onClick={onClose} className="rounded-xl border border-border px-4 py-2.5 text-sm">취소</button><button disabled={!selected || saving} onClick={() => void addAdmin()} className="rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground disabled:opacity-50">{saving ? "추가 중..." : "관리자 추가"}</button></div></div></div>
}

function State({ text }: { text: string }) { return <div className="flex min-h-32 items-center justify-center p-6 text-sm text-muted-foreground">{text}</div> }


function PermissionDialog({ admin, onClose, onSaved }: { admin: AdminRow; onClose: () => void; onSaved: () => Promise<void> }) {
  const [selected, setSelected] = useState<AdminPermission[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  useEffect(() => {
    void getAdminPermissions(admin.user_id).then(setSelected).catch((e) => setError(e instanceof Error ? e.message : "권한을 불러오지 못했습니다.")).finally(() => setLoading(false))
  }, [admin.user_id])
  const toggle = (permission: AdminPermission) => setSelected((current) => {
    const dependency = getAdminPermissionDependency(permission)
    if (current.includes(permission)) return current.filter((key) => key !== permission)
    if (dependency && !current.includes(dependency)) return current
    return [...current, permission]
  })
  const save = async () => {
    setSaving(true); setError("")
    try { await setAdminPermissions(admin.user_id, selected); await onSaved() }
    catch (e) { setError(e instanceof Error ? e.message : "권한을 저장하지 못했습니다.") }
    finally { setSaving(false) }
  }
  return <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-3 sm:p-4">
    <div className="my-auto flex max-h-[calc(100dvh-1.5rem)] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-border bg-background shadow-xl sm:max-h-[calc(100dvh-2rem)]">
      <div className="flex shrink-0 items-start justify-between gap-4 border-b border-border px-5 py-4">
        <div><h2 className="font-semibold">관리자 접근 권한</h2><p className="mt-1 break-all text-sm text-muted-foreground">{admin.full_name || "이름 없음"} · {admin.email}</p></div>
        <button type="button" onClick={onClose} disabled={saving} className="rounded-lg p-1 hover:bg-muted"><X className="h-5 w-5" /></button>
      </div>
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-5 py-4">
        {loading ? <State text="권한을 불러오는 중..." /> : ADMIN_PERMISSION_KEYS.map((permission) => {
          const dependency = getAdminPermissionDependency(permission)
          const dependencyEnabled = !dependency || selected.includes(dependency)
          return <label key={permission} className={`flex items-center justify-between gap-4 rounded-xl border border-border p-3 ${dependencyEnabled ? "cursor-pointer hover:bg-muted/40" : "cursor-not-allowed opacity-50"}`}>
            <span><span className="block text-sm font-medium">{ADMIN_PERMISSION_LABELS[permission]}</span><span className="block text-xs text-muted-foreground">{permission.endsWith(".view") ? "해당 관리 영역을 조회할 수 있습니다." : dependency ? `먼저 ${ADMIN_PERMISSION_LABELS[dependency]} 권한이 필요합니다.` : "해당 영역의 변경 작업을 사용할 수 있습니다."}</span></span>
            <input type="checkbox" checked={selected.includes(permission)} disabled={!dependencyEnabled} onChange={() => toggle(permission)} className="h-4 w-4 accent-[hsl(var(--primary))]" />
          </label>
        })}
      </div>
      {error && <p className="mx-5 mb-3 rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
      <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-border px-5 py-4 sm:flex-row sm:justify-end"><button type="button" disabled={saving} onClick={onClose} className="rounded-xl border border-border px-4 py-2.5 text-sm">취소</button><button type="button" disabled={loading || saving} onClick={() => void save()} className="rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground disabled:opacity-50">{saving ? "저장 중..." : "권한 저장"}</button></div>
    </div>
  </div>
}
