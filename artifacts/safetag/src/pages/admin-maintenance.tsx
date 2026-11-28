import { useEffect, useState } from "react"
import { Save, ShieldCheck, Wrench } from "lucide-react"
import AdminLayout from "@/components/admin/admin-layout"
import { useAdminAuth } from "@/hooks/use-admin-auth"
import { supabase } from "@/lib/supabase"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import ServiceFeatureControl from "@/components/admin/service-feature-control"

const DEFAULT_MESSAGE = "SafeTag 서비스 점검 중입니다.\n보다 안정적인 서비스 제공을 위해\n현재 시스템 점검을 진행하고 있습니다.\n잠시 후 다시 이용해 주세요."

type MaintenanceState = { enabled: boolean; message: string; expected_end_at: string | null; allow_qr: boolean; allow_admin_login: boolean }

function toLocalInput(value: string | null) {
  if (!value) return ""
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function toIso(value: string) {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

export default function AdminMaintenancePage() {
  const { isAdmin, isFinalAdmin, isMaintenanceController } = useAdminAuth()
  const [state, setState] = useState<MaintenanceState>({ enabled: false, message: DEFAULT_MESSAGE, expected_end_at: null, allow_qr: true, allow_admin_login: false })
  const [expectedEnd, setExpectedEnd] = useState("")
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [saved, setSaved] = useState(false)
  const [maintenanceAdmins, setMaintenanceAdmins] = useState<Array<{ user_id: string; email: string | null; full_name: string | null; is_final_admin: boolean; allowed: boolean }>>([])
  const [adminAccessLoading, setAdminAccessLoading] = useState(false)

  const applyLoadedState = (next: MaintenanceState) => {
    const normalized = {
      enabled: Boolean(next.enabled),
      message: next.message || DEFAULT_MESSAGE,
      expected_end_at: next.expected_end_at ?? null,
      allow_qr: next.allow_qr !== false,
      allow_admin_login: next.allow_admin_login === true,
    }
    setState(normalized)
    setExpectedEnd(toLocalInput(normalized.expected_end_at))
    return normalized
  }

  const loadAdminAccess = async () => {
    if (!isAdmin) return
    setAdminAccessLoading(true)
    const { data, error: accessError } = await supabase.rpc("admin_get_maintenance_admin_access")
    if (!accessError && data) setMaintenanceAdmins(data as typeof maintenanceAdmins)
    setAdminAccessLoading(false)
  }

  const load = async () => {
    setLoading(true)
    setError("")
    const { data, error: loadError } = await supabase.rpc("get_maintenance_state")
    if (loadError) setError("점검 설정을 불러오지 못했습니다.")
    else if (data) applyLoadedState(data as MaintenanceState)
    else setError("점검 설정을 불러오지 못했습니다.")
    setLoading(false)
  }

  useEffect(() => { void load(); void loadAdminAccess() }, [isAdmin])

  const save = async (nextState: MaintenanceState = state) => {
    if (!isMaintenanceController) {
      setError("점검 모드 관리 권한이 없습니다.")
      return false
    }
    setSaving(true)
    setSaved(false)
    setError("")

    const { data, error: saveError } = await supabase.rpc("admin_update_maintenance_settings", {
      p_enabled: nextState.enabled,
      p_message: nextState.message,
      p_expected_end_at: toIso(expectedEnd),
      p_allow_qr: nextState.allow_qr,
    })

    if (saveError) {
      setError(saveError.message === "Not authorized" ? "점검 모드 관리 권한이 없습니다." : saveError.message)
      setSaving(false)
      return false
    }

    if (!data) {
      setError("점검 설정이 저장되지 않았습니다.")
      setSaving(false)
      return false
    }

    const persisted = applyLoadedState(data as MaintenanceState)
    if (persisted.enabled !== nextState.enabled) {
      setError("점검 모드가 데이터베이스에 저장되지 않았습니다.")
      setSaving(false)
      return false
    }

    setSaved(true)
    setSaving(false)
    return true
  }

  const toggleAdminLogin = async () => {
    if (!isFinalAdmin || !isAdmin) return
    const next = !state.allow_admin_login
    const { data, error: accessError } = await supabase.rpc("admin_set_maintenance_admin_login", { p_enabled: next })
    if (accessError) { setError("점검 중 관리자 로그인 설정을 변경하지 못했습니다."); return }
    setState((current) => ({ ...current, allow_admin_login: data === true }))
  }

  const toggleAdminAccess = async (userId: string, allowed: boolean) => {
    if (!isFinalAdmin || false) return
    setAdminAccessLoading(true)
    const { error: accessError } = await supabase.rpc("admin_set_maintenance_admin_access", { p_user_id: userId, p_allowed: allowed })
    if (accessError) setError("점검 중 관리자 접근 권한을 변경하지 못했습니다.")
    else await loadAdminAccess()
    setAdminAccessLoading(false)
  }

  const toggleMaintenance = () => {
    if (!isMaintenanceController || loading || saving) return
    const nextState = { ...state, enabled: !state.enabled }
    void save(nextState)
  }

  const canEdit = isMaintenanceController && !loading && !saving

  return <AdminLayout><div className="space-y-6" style={{display:"flex",flexDirection:"column",gap:"20px",color:"#191F28"}}>
    <div><h1 className="text-2xl font-bold tracking-tight">서비스 점검</h1><p className="mt-1 text-sm text-muted-foreground">SafeTag 전체 서비스의 점검 모드와 개별 기능 점검을 관리합니다.</p></div>

    {!isAdmin ? <Card><CardContent className="p-6">관리자 권한을 확인할 수 없습니다.</CardContent></Card> : <>
      <Card><CardHeader><div className="flex items-center gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary" style={{borderRadius:"14px",backgroundColor:"#3182F6",color:"#FFFFFF",border:"1px solid #3182F6"}}><Wrench className="h-5 w-5" /></div><div><CardTitle className="text-base">전체 서비스 상태</CardTitle><CardDescription>전체 Maintenance Mode는 개별 기능 점검보다 우선합니다.</CardDescription></div></div></CardHeader><CardContent className="space-y-5">
        <div className="flex flex-col gap-4 rounded-2xl border border-border p-4 sm:flex-row sm:items-center sm:justify-between" style={{borderRadius:"20px",border:"1px solid #E5E8EB",padding:"16px"}}><div><p className="text-sm font-medium">서비스 상태</p><p className="mt-1 flex items-center gap-2 text-sm font-semibold"><span className={`h-2.5 w-2.5 rounded-full ${state.enabled ? "bg-destructive" : "bg-emerald-500"}`} />{state.enabled ? "전체 점검 중" : "정상 운영"}</p></div>{isMaintenanceController ? <Button variant={state.enabled ? "outline" : "default"} disabled={!canEdit} onClick={toggleMaintenance}>{state.enabled ? "점검 모드 해제" : "점검 모드 활성화"}</Button> : <span className="text-sm text-muted-foreground">조회 전용</span>}</div>
      </CardContent></Card>

      <Card><CardHeader><CardTitle className="text-base">전체 점검 안내</CardTitle><CardDescription>현재 저장된 전체 점검 안내와 예상 종료 시간을 확인할 수 있습니다.</CardDescription></CardHeader><CardContent className="space-y-5">
        <div className="space-y-2" style={{display:"flex",flexDirection:"column",gap:"20px",color:"#191F28"}}><label htmlFor="maintenance-message" className="text-sm font-medium">점검 안내 문구</label><Textarea id="maintenance-message" value={state.message} onChange={(event) => setState((current) => ({ ...current, message: event.target.value }))} readOnly={!isMaintenanceController} disabled={loading || saving} className="min-h-40 resize-y" maxLength={5000} /></div>
        <div className="space-y-2" style={{display:"flex",flexDirection:"column",gap:"20px",color:"#191F28"}}><label htmlFor="maintenance-end" className="text-sm font-medium">예상 종료 시간</label><div className="flex flex-col gap-2 sm:flex-row"><Input id="maintenance-end" type="datetime-local" value={expectedEnd} onChange={(event) => setExpectedEnd(event.target.value)} readOnly={!isMaintenanceController} disabled={loading || saving} className="sm:max-w-xs" />{isMaintenanceController ? <Button type="button" variant="outline" onClick={() => setExpectedEnd("")} disabled={!canEdit}>시간 지우기</Button> : null}</div><p className="text-xs text-muted-foreground">입력하지 않으면 사용자에게 예상 종료 시간이 표시되지 않습니다.</p></div>
        <label className={`flex items-center gap-3 rounded-2xl border border-border p-4 ${isMaintenanceController ? "cursor-pointer" : "cursor-default"}`}><input type="checkbox" checked={state.allow_qr} onChange={(event) => setState((current) => ({ ...current, allow_qr: event.target.checked }))} disabled={!canEdit} className="h-4 w-4" /><span><span className="block text-sm font-medium">QR 공개 페이지 허용</span><span className="mt-1 block text-xs text-muted-foreground">전체 점검 중에도 공개 QR 페이지는 기본적으로 이용할 수 있습니다.</span></span></label>
        {!isMaintenanceController ? <div className="flex items-start gap-3 rounded-2xl bg-muted/50 p-4 text-sm" style={{borderRadius:"20px",padding:"16px"}}><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" /><p>현재 계정은 점검 설정 조회만 가능합니다. 전체 점검 설정 변경은 최종 관리자만 할 수 있습니다.</p></div> : null}
        {error ? <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p> : null}
        {saved ? <p className="rounded-xl bg-primary/10 px-3 py-2 text-sm text-primary">전체 점검 설정이 저장되었습니다.</p> : null}
        {isMaintenanceController ? <div className="rounded-2xl border border-border p-4" style={{borderRadius:"20px",border:"1px solid #E5E8EB",padding:"16px"}}>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div><p className="text-sm font-medium">점검 중 관리자 로그인</p><p className="mt-1 text-xs text-muted-foreground">켜면 점검 페이지에 로그인 버튼이 표시됩니다. 로그인 후 아래에서 허용한 관리자만 점검 중에도 전체 기능을 사용할 수 있습니다.</p></div>
            {isFinalAdmin ? <Button type="button" variant={state.allow_admin_login ? "default" : "outline"} onClick={() => void toggleAdminLogin()} disabled={loading || saving}>{state.allow_admin_login ? "켜짐" : "꺼짐"}</Button> : <span className="text-sm text-muted-foreground">조회 전용</span>}
          </div>
          {state.allow_admin_login ? <div className="mt-4 border-t pt-4" style={{border:"1px solid #E5E8EB"}}><p className="text-sm font-medium">점검 중 사용 허용 관리자</p><p className="mt-1 text-xs text-muted-foreground">루트 관리자 계정은 항상 허용됩니다. 아래에서 다른 관리자별로 접근 여부를 선택할 수 있습니다.</p>
            {adminAccessLoading ? <p className="mt-3 text-sm text-muted-foreground">관리자 목록을 불러오는 중...</p> : <div className="mt-3 space-y-2" style={{display:"flex",flexDirection:"column",gap:"20px",color:"#191F28"}}>{maintenanceAdmins.map((admin) => <label key={admin.user_id} className="flex items-center justify-between gap-3 rounded-xl border p-3"><span className="min-w-0"><span className="block truncate text-sm font-medium">{admin.full_name || admin.email || "관리자"}</span><span className="block truncate text-xs text-muted-foreground">{admin.email || admin.user_id}</span></span><input type="checkbox" checked={admin.allowed} disabled={!isFinalAdmin || admin.is_final_admin || adminAccessLoading} onChange={(event) => void toggleAdminAccess(admin.user_id, event.target.checked)} className="h-4 w-4" /></label>)}</div>}
          </div> : null}
        </div> : null}
        {isMaintenanceController ? <div className="flex justify-end"><Button onClick={() => void save()} disabled={!canEdit} className="gap-2"><Save className="h-4 w-4" />{saving ? "저장 중..." : "저장"}</Button></div> : null}
      </CardContent></Card>

      <ServiceFeatureControl />
    </>}
  </div></AdminLayout>
}
