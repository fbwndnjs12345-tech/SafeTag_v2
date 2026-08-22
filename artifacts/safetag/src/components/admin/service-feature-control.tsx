import { useEffect, useMemo, useState } from "react"
import { CheckCircle2, Clock3, Save, ShieldCheck, Wrench } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { useAdminAuth } from "@/hooks/use-admin-auth"
import { getServiceFeaturesState, type ServiceFeatureKey, type ServiceFeatureState } from "@/lib/service-features"
import { supabase } from "@/lib/supabase"

const FEATURE_ORDER: ServiceFeatureKey[] = [
  "signup", "login_email", "login_google", "login_kakao", "login_naver",
  "item_create", "item_update", "item_delete", "qr_manage", "qr_scan",
  "messages", "item_transfer", "profile_update", "user_settings", "contact_report", "public_qr",
]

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

export default function ServiceFeatureControl() {
  const { isAdmin, isFinalAdmin } = useAdminAuth()
  const [features, setFeatures] = useState<Record<string, ServiceFeatureState>>({})
  const [editing, setEditing] = useState<Record<string, ServiceFeatureState>>({})
  const [loading, setLoading] = useState(true)
  const [savingKey, setSavingKey] = useState<string | null>(null)
  const [error, setError] = useState("")
  const [savedKey, setSavedKey] = useState<string | null>(null)

  const load = async () => {
    setLoading(true)
    setError("")
    try {
      const state = await getServiceFeaturesState()
      setFeatures(state)
      setEditing(state)
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "서비스 기능 상태를 불러오지 못했습니다.")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void load() }, [])

  const visibleFeatures = useMemo(() => FEATURE_ORDER.map((key) => features[key]).filter(Boolean), [features])

  const updateDraft = (key: string, patch: Partial<ServiceFeatureState>) => {
    setEditing((current) => ({ ...current, [key]: { ...current[key], ...patch } }))
    setSavedKey(null)
  }

  const save = async (key: ServiceFeatureKey) => {
    if (!isFinalAdmin) return
    const draft = editing[key]
    if (!draft) return
    setSavingKey(key)
    setError("")
    setSavedKey(null)
    const { data, error: saveError } = await supabase.rpc("admin_update_service_feature", {
      p_feature_key: key,
      p_enabled: draft.enabled,
      p_maintenance_message: draft.maintenance_message,
      p_expected_recovery_at: toIso(toLocalInput(draft.expected_recovery_at)),
    })
    if (saveError) {
      setError(saveError.message === "Not authorized" ? "서비스 기능 제어 권한이 없습니다." : saveError.message)
      setSavingKey(null)
      return
    }
    const persisted = data as ServiceFeatureState
    setFeatures((current) => ({ ...current, [key]: persisted }))
    setEditing((current) => ({ ...current, [key]: persisted }))
    setSavedKey(key)
    setSavingKey(null)
  }

  if (!isAdmin) return <Card><CardContent className="p-6">관리자 권한을 확인할 수 없습니다.</CardContent></Card>

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Wrench className="h-5 w-5" /></div>
          <div className="min-w-0"><CardTitle className="text-base">서비스 기능 제어</CardTitle><CardDescription>전체 서비스를 끄지 않고 문제가 있는 기능만 일시적으로 점검 상태로 전환합니다.</CardDescription></div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {error ? <p className="break-words rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p> : null}
        {loading ? <div className="rounded-2xl border border-border p-5 text-sm text-muted-foreground">기능 상태를 불러오는 중...</div> : null}
        {!loading && !visibleFeatures.length ? <div className="rounded-2xl border border-border p-5 text-sm text-muted-foreground">등록된 기능이 없습니다.</div> : null}
        {!loading && visibleFeatures.map((feature) => {
          const draft = editing[feature.feature_key] ?? feature
          const saving = savingKey === feature.feature_key
          const saved = savedKey === feature.feature_key
          return (
            <div key={feature.feature_key} className="rounded-2xl border border-border p-4 sm:p-5">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold">{feature.feature_name}</p>
                    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${draft.enabled ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" : "bg-amber-500/10 text-amber-700 dark:text-amber-300"}`}>
                      {draft.enabled ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Wrench className="h-3.5 w-3.5" />}
                      {draft.enabled ? "정상 운영" : "점검 중"}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">키: {feature.feature_key}</p>
                </div>
                <Button type="button" variant={draft.enabled ? "outline" : "default"} disabled={!isFinalAdmin || saving} onClick={() => updateDraft(feature.feature_key, { enabled: !draft.enabled })} className="shrink-0">
                  {draft.enabled ? "비활성화" : "활성화"}
                </Button>
              </div>

              <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_260px]">
                <div className="space-y-2"><label className="text-sm font-medium">점검 메시지</label><Textarea value={draft.maintenance_message} onChange={(event) => updateDraft(feature.feature_key, { maintenance_message: event.target.value })} disabled={!isFinalAdmin || saving} maxLength={5000} className="min-h-28 resize-y" /></div>
                <div className="space-y-2"><label className="flex items-center gap-1.5 text-sm font-medium"><Clock3 className="h-4 w-4" />예상 복구 시간</label><Input type="datetime-local" value={toLocalInput(draft.expected_recovery_at)} onChange={(event) => updateDraft(feature.feature_key, { expected_recovery_at: event.target.value ? new Date(event.target.value).toISOString() : null })} disabled={!isFinalAdmin || saving} /><p className="text-xs text-muted-foreground">비워두면 사용자에게 표시하지 않습니다.</p></div>
              </div>

              {isFinalAdmin ? <div className="mt-4 flex flex-col gap-2 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between"><div className="flex items-start gap-2 text-xs text-muted-foreground"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" /><span>변경은 서버에서 최종 관리자 권한을 다시 확인합니다.</span></div><Button type="button" onClick={() => void save(feature.feature_key)} disabled={saving} className="gap-2"><Save className="h-4 w-4" />{saving ? "저장 중..." : "저장"}</Button></div> : <p className="mt-4 border-t border-border pt-4 text-xs text-muted-foreground">현재 계정은 조회만 가능합니다. 서비스 기능 변경은 최종 관리자만 할 수 있습니다.</p>}
              {saved ? <p className="mt-3 rounded-xl bg-primary/10 px-3 py-2 text-sm text-primary">서비스 기능 설정이 저장되었습니다.</p> : null}
            </div>
          )
        })}
      </CardContent>
    </Card>
  )
}
