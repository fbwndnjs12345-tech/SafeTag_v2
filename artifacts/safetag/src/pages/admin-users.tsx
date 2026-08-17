import { useEffect, useState } from "react"
import { Link, useLocation } from "wouter"
import AdminLayout from "@/components/admin/admin-layout"
import { ADMIN_USERS_PAGE_SIZE, useAdminUsersPage } from "@/hooks/use-admin-data"

export default function AdminUsersPage() {
  const [, navigate] = useLocation()
  const [searchInput, setSearchInput] = useState("")
  const [search, setSearch] = useState("")
  const [page, setPage] = useState(0)
  const { data, total, loading, error } = useAdminUsersPage(page, search)
  const pageCount = Math.max(1, Math.ceil(total / ADMIN_USERS_PAGE_SIZE))

  useEffect(() => { setPage(0) }, [search])

  const submitSearch = (event: React.FormEvent) => { event.preventDefault(); setSearch(searchInput.trim()) }

  return <AdminLayout><div className="space-y-5">
    <div><h1 className="text-2xl font-bold">사용자</h1><p className="mt-1 text-sm text-muted-foreground">등록된 SafeTag 사용자 정보를 조회합니다.</p></div>
    <form onSubmit={submitSearch} className="flex gap-2">
      <input value={searchInput} onChange={e => setSearchInput(e.target.value)} placeholder="이름, 이메일, 사용자 ID 검색" className="min-w-0 flex-1 rounded-xl border border-border bg-background px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/30" />
      <button type="submit" className="rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground">검색</button>
      {search && <button type="button" onClick={() => { setSearchInput(""); setSearch("") }} className="rounded-xl border border-border px-4 py-2.5 text-sm">초기화</button>}
    </form>
    <div className="overflow-hidden rounded-2xl border border-border bg-card">
      {loading ? <State text="사용자 정보를 불러오는 중..." /> : error ? <State text="사용자 정보를 불러오지 못했습니다. 다시 시도해주세요." /> : !data.length ? <State text={search ? "검색 결과가 없습니다." : "등록된 사용자가 없습니다."} /> : <>
        <div className="hidden overflow-x-auto md:block"><table className="w-full text-sm"><thead><tr className="border-b bg-muted/40 text-left text-muted-foreground"><th className="px-5 py-3">사용자</th><th className="px-5 py-3">이메일</th><th className="px-5 py-3">물품</th><th className="px-5 py-3">가입일</th></tr></thead><tbody>{data.map(user => <tr key={user.id} onClick={() => navigate(`/admin/users/${user.id}`)} className="cursor-pointer border-b transition-colors last:border-0 hover:bg-muted/40"><td className="px-5 py-3 font-medium">{user.full_name || "이름 없음"}</td><td className="px-5 py-3">{user.email}</td><td className="px-5 py-3">{user.item_count ?? 0}</td><td className="px-5 py-3 text-muted-foreground">{formatDate(user.created_at)}</td></tr>)}</tbody></table></div>
        <div className="divide-y md:hidden">{data.map(user => <Link key={user.id} href={`/admin/users/${user.id}`} className="block p-4 hover:bg-muted/40"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="truncate font-medium">{user.full_name || "이름 없음"}</p><p className="mt-1 truncate text-sm text-muted-foreground">{user.email}</p></div><span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-xs">물품 {user.item_count ?? 0}</span></div><p className="mt-2 truncate font-mono text-[11px] text-muted-foreground">{user.id}</p><p className="mt-1 text-xs text-muted-foreground">가입 {formatDate(user.created_at)}</p></Link>)}</div>
        <div className="flex flex-col gap-3 border-t border-border p-4 sm:flex-row sm:items-center sm:justify-between"><p className="text-xs text-muted-foreground">총 {total.toLocaleString("ko-KR")}명</p><div className="flex items-center justify-end gap-1"><button disabled={page === 0} onClick={() => setPage(p => p - 1)} className="rounded-lg border border-border px-3 py-1.5 text-xs disabled:cursor-not-allowed disabled:opacity-40">이전</button>{Array.from({ length: Math.min(pageCount, 5) }, (_, i) => { const start = Math.min(Math.max(page - 2, 0), Math.max(pageCount - 5, 0)); return start + i }).map(p => <button key={p} onClick={() => setPage(p)} className={`rounded-lg px-3 py-1.5 text-xs ${p === page ? "bg-primary text-primary-foreground" : "border border-border"}`}>{p + 1}</button>)}<button disabled={page >= pageCount - 1} onClick={() => setPage(p => p + 1)} className="rounded-lg border border-border px-3 py-1.5 text-xs disabled:cursor-not-allowed disabled:opacity-40">다음</button></div></div>
      </>}
    </div>
  </div></AdminLayout>
}

function formatDate(value: string) { return new Date(value).toLocaleString("ko-KR", { year: "numeric", month: "2-digit", day: "2-digit" }) }
function State({ text }: { text: string }) { return <p className="p-8 text-sm text-muted-foreground">{text}</p> }
