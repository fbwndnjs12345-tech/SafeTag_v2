import { useEffect, useMemo, useState } from "react"
import { Wrench } from "lucide-react"
import { supabase } from "@/lib/supabase"

interface MaintenanceState {
  enabled: boolean
  message: string
  expected_end_at: string | null
  allow_qr: boolean
  allow_admin_login: boolean
}

const DEFAULT_MESSAGE_KO = "SafeTag 서비스 점검 중입니다.\n보다 안정적인 서비스 제공을 위해\n현재 시스템 점검을 진행하고 있습니다.\n잠시 후 다시 이용해 주세요."
const DEFAULT_MESSAGE_EN = "We are currently performing maintenance to provide a more stable service.\nPlease try again later."

export default function MaintenancePage() {
  const [state, setState] = useState<MaintenanceState | null>(null)
  const [language, setLanguage] = useState(() => localStorage.getItem("safetag-language") === "en" ? "en" : "ko")

  useEffect(() => {
    let mounted = true
    const load = async () => {
      const { data } = await supabase.rpc("get_maintenance_state")
      if (mounted && data) setState(data as MaintenanceState)
    }
    void load()
    const onStorage = () => setLanguage(localStorage.getItem("safetag-language") === "en" ? "en" : "ko")
    window.addEventListener("storage", onStorage)
    return () => { mounted = false; window.removeEventListener("storage", onStorage) }
  }, [])

  const expectedEnd = useMemo(() => {
    if (!state?.expected_end_at) return ""
    const date = new Date(state.expected_end_at)
    if (Number.isNaN(date.getTime()) || date.getTime() <= Date.now()) return ""
    return new Intl.DateTimeFormat(language === "en" ? "en-US" : "ko-KR", {
      year: "numeric", month: "long", day: "numeric", hour: "numeric", minute: "2-digit"
    }).format(date)
  }, [language, state?.expected_end_at])

  const resumeMessage = language === "en"
    ? "Service will resume immediately once maintenance is complete."
    : "시스템 점검이 완료되는 대로 즉시 정상 서비스를 재개합니다."

  const message = state?.message?.trim() || (language === "en" ? DEFAULT_MESSAGE_EN : DEFAULT_MESSAGE_KO)
  const lines = message.split(/\r?\n/)

  return (
    <main className="min-h-screen w-full bg-background px-5 py-10 text-foreground sm:px-8">
      <div className="mx-auto flex min-h-[calc(100vh-5rem)] w-full max-w-2xl items-center justify-center">
        <section className="w-full rounded-3xl border border-border bg-card p-7 text-center shadow-sm sm:p-10">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Wrench className="h-7 w-7" aria-hidden="true" />
          </div>
          <p className="mt-5 text-sm font-semibold text-primary">SafeTag</p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
            {language === "en" ? "Service Maintenance" : "서비스 점검 중입니다"}
          </h1>
          <div className="mx-auto mt-5 max-w-xl text-sm leading-7 text-muted-foreground sm:text-base">
            {lines.map((line, index) => <p key={`${index}-${line}`}>{line || "\u00a0"}</p>)}
          </div>
          {expectedEnd ? (
            <div className="mx-auto mt-7 max-w-md rounded-2xl bg-muted/50 px-5 py-4">
              <p className="text-xs font-medium text-muted-foreground">{language === "en" ? "Expected completion" : "예상 종료"}</p>
              <p className="mt-1 text-sm font-semibold">{expectedEnd}</p>
            </div>
          ) : <p className="mx-auto mt-7 max-w-md text-sm leading-6 text-muted-foreground">{resumeMessage}</p>}
          <button type="button" onClick={() => window.location.reload()} className="mt-7 inline-flex h-10 items-center justify-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90">{language === "en" ? "Check again" : "다시 확인하기"}</button>
          <p className="mt-4 text-sm text-muted-foreground">
            {language === "en" ? "Contact: " : "문의: "}
            <a href="mailto:support@safetag.kr" className="font-medium text-primary underline-offset-4 hover:underline">
              support@safetag.kr
            </a>
          </p>
        </section>
      </div>
    </main>
  )
}
