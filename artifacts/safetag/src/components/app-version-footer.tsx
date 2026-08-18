import { useEffect, useState } from "react"
import { supabase } from "@/lib/supabase"

export function AppVersionFooter() {
  const [version, setVersion] = useState("0.0.0")

  useEffect(() => {
    let mounted = true
    supabase.from("app_settings").select("value").eq("key", "app_version").maybeSingle().then(({ data }) => {
      if (mounted && data?.value) setVersion(data.value)
    })
    return () => { mounted = false }
  }, [])

  return <p className="text-xs text-muted-foreground">SafeTag v{version} · © 2026 SafeTag</p>
}
