import { useState } from "react"
import { Redirect } from "wouter"
import { Loader2, LogOut, ShieldCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { SafeTagLogo } from "@/components/ui/safetag-logo"
import { useAdminAuth } from "@/hooks/use-admin-auth"

export default function AdminHomePage() {
  const { user, loading, isAdmin, signOut } = useAdminAuth()
  const [isSigningOut, setIsSigningOut] = useState(false)

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center bg-background"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
  }

  if (!user || !isAdmin) return <Redirect to="/admin/login?error=not_admin" />

  const handleSignOut = async () => {
    setIsSigningOut(true)
    const result = await signOut()
    if (!result.error) window.location.assign(`${import.meta.env.BASE_URL}admin/login`)
    setIsSigningOut(false)
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-background/95 backdrop-blur">
        <div className="max-w-5xl mx-auto h-16 px-4 md:px-6 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <SafeTagLogo className="h-9 w-9 rounded-2xl bg-background p-1 shadow-sm" />
            <div>
              <p className="text-base font-bold leading-tight">SafeTag</p>
              <p className="text-xs text-muted-foreground">Admin</p>
            </div>
          </div>
          <Button variant="ghost" className="gap-2" onClick={handleSignOut} disabled={isSigningOut}>
            {isSigningOut ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogOut className="h-4 w-4" />}
            로그아웃
          </Button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 md:px-6 py-12">
        <div className="rounded-3xl border border-border bg-card p-8 md:p-10 shadow-sm">
          <div className="flex items-start gap-4">
            <div className="h-12 w-12 rounded-2xl bg-primary/10 flex items-center justify-center shrink-0">
              <ShieldCheck className="h-6 w-6 text-primary" />
            </div>
            <div className="space-y-2">
              <h1 className="text-2xl font-bold">SafeTag Admin</h1>
              <p className="text-muted-foreground">관리자 인증이 완료되었습니다.</p>
              <p className="text-sm text-muted-foreground break-all">{user.email}</p>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
