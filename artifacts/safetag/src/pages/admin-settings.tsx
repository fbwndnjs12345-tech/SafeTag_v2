import { useMemo } from "react"
import { ExternalLink, FileText, HelpCircle, LogOut, Mail, ShieldCheck } from "lucide-react"
import { Link } from "wouter"
import AdminLayout from "@/components/admin/admin-layout"
import { useAdminAuth } from "@/hooks/use-admin-auth"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"

const APP_VERSION = "0.0.0"

function InfoRow({ label, value, breakAll = false }: { label: string; value: string; breakAll?: boolean }) {
  return (
    <div className="flex flex-col gap-1.5 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <span className="shrink-0 text-sm text-muted-foreground">{label}</span>
      <span className={`min-w-0 text-sm font-medium sm:text-right ${breakAll ? "break-all" : "break-words"}`}>{value}</span>
    </div>
  )
}

function LinkRow({ href, icon: Icon, title, description, external = false }: { href: string; icon: typeof FileText; title: string; description: string; external?: boolean }) {
  const content = (
    <>
      <div className="flex min-w-0 items-center gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-muted">
          <Icon className="h-4 w-4 text-muted-foreground" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold">{title}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
        </div>
      </div>
      <ExternalLink className="h-4 w-4 shrink-0 text-muted-foreground" />
    </>
  )

  return external ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className="flex min-w-0 items-center justify-between gap-4 rounded-xl p-3 transition-colors hover:bg-muted/60">
      {content}
    </a>
  ) : (
    <Link href={href} className="flex min-w-0 items-center justify-between gap-4 rounded-xl p-3 transition-colors hover:bg-muted/60">
      {content}
    </Link>
  )
}

export default function AdminSettingsPage() {
  const { user, isAdmin, signOut } = useAdminAuth()

  const displayName = useMemo(() => {
    const metadata = user?.user_metadata as Record<string, unknown> | undefined
    const name = metadata?.full_name ?? metadata?.name
    return typeof name === "string" && name.trim() ? name.trim() : "이름 없음"
  }, [user?.user_metadata])

  const userId = user?.id ?? "확인할 수 없음"
  const email = user?.email ?? "이메일 없음"
  const createdAt = user?.created_at
    ? new Intl.DateTimeFormat("ko-KR", { year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(user.created_at))
    : "확인할 수 없음"

  const logout = async () => {
    await signOut()
    window.location.assign(`${import.meta.env.BASE_URL}admin/login`)
  }

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">설정</h1>
          <p className="mt-1 text-sm text-muted-foreground">관리자 계정과 SafeTag 서비스 정보를 확인할 수 있습니다.</p>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary"><ShieldCheck className="h-5 w-5" /></div>
                <div>
                  <CardTitle className="text-base">관리자 계정</CardTitle>
                  <CardDescription>현재 로그인한 관리자 계정 정보입니다.</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="divide-y divide-border">
                <InfoRow label="이름" value={displayName} />
                <InfoRow label="이메일" value={email} breakAll />
                <InfoRow label="사용자 ID" value={userId} breakAll />
                <InfoRow label="가입일" value={createdAt} />
                <InfoRow label="관리자 권한" value={isAdmin ? "관리자" : "확인되지 않음"} />
              </div>
              <Separator className="my-4" />
              <Button variant="outline" className="w-full justify-center gap-2" onClick={logout}>
                <LogOut className="h-4 w-4" />
                로그아웃
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">SafeTag 서비스 정보</CardTitle>
              <CardDescription>현재 서비스에서 사용하는 기본 정보를 확인합니다.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="divide-y divide-border">
                <InfoRow label="서비스명" value="SafeTag" />
                <div className="py-3"><a href="mailto:support@safetag.kr" className="flex items-center justify-between gap-4 rounded-xl p-2 -mx-2 transition-colors hover:bg-muted/60"><span className="text-sm text-muted-foreground">지원 이메일</span><span className="flex min-w-0 items-center gap-2 text-sm font-medium break-all"><Mail className="h-4 w-4 shrink-0 text-muted-foreground" />support@safetag.kr</span></a></div>
                <div className="py-3"><a href="mailto:report@safetag.kr" className="flex items-center justify-between gap-4 rounded-xl p-2 -mx-2 transition-colors hover:bg-muted/60"><span className="text-sm text-muted-foreground">신고 이메일</span><span className="flex min-w-0 items-center gap-2 text-sm font-medium break-all"><Mail className="h-4 w-4 shrink-0 text-muted-foreground" />report@safetag.kr</span></a></div>
                <InfoRow label="앱 버전" value={APP_VERSION} />
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">법률 문서</CardTitle>
              <CardDescription>SafeTag의 공식 문서를 확인합니다.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-1">
              <LinkRow href="/terms" icon={FileText} title="이용약관" description="SafeTag 서비스 이용약관" external />
              <LinkRow href="/privacy" icon={FileText} title="개인정보 처리방침" description="개인정보 처리 및 보호에 관한 안내" external />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">도움말 및 지원</CardTitle>
              <CardDescription>SafeTag 이용 안내와 문의 방법을 확인합니다.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-1">
              <LinkRow href="/help" icon={HelpCircle} title="도움말 및 지원" description="자주 묻는 질문과 문제 해결 방법" external />
              <LinkRow href="/contact" icon={Mail} title="문의 및 신고" description="SafeTag에 문의하거나 신고하기" external />
              <a href="mailto:support@safetag.kr" className="flex items-center justify-between gap-4 rounded-xl p-3 transition-colors hover:bg-muted/60">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-muted"><Mail className="h-4 w-4 text-muted-foreground" /></div>
                  <div className="min-w-0"><p className="text-sm font-semibold">지원 이메일</p><p className="mt-0.5 break-all text-xs text-muted-foreground">support@safetag.kr</p></div>
                </div>
                <ExternalLink className="h-4 w-4 shrink-0 text-muted-foreground" />
              </a>
              <a href="mailto:report@safetag.kr" className="flex items-center justify-between gap-4 rounded-xl p-3 transition-colors hover:bg-muted/60">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-muted"><Mail className="h-4 w-4 text-muted-foreground" /></div>
                  <div className="min-w-0"><p className="text-sm font-semibold">신고 이메일</p><p className="mt-0.5 break-all text-xs text-muted-foreground">report@safetag.kr</p></div>
                </div>
                <ExternalLink className="h-4 w-4 shrink-0 text-muted-foreground" />
              </a>
            </CardContent>
          </Card>
        </div>
      </div>
    </AdminLayout>
  )
}
