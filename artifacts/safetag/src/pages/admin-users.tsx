import { useEffect, useState } from "react"
import { Link, useLocation, useRoute } from "wouter"
import AdminLayout from "@/components/admin/admin-layout"
import { ADMIN_USERS_PAGE_SIZE, useAdminUserDetail, useAdminUsersPage } from "@/hooks/use-admin-data"

export default function AdminUsersPage() {
  const [, params] = useRoute("/admin/users/:id")
  if (params?.id) return <AdminUserDetail id={params.id} />
  return <AdminUsersList />
}

function AdminUsersList() {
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
    <form onSubmit={submitSearch} className="flex gap-2"><input value={searchInput} onChange={e => setSearchInput(e.target.value)} placeholder="이름, 이메일, 사용자 ID 검색" className="min-w-0 flex-1 rounded-xl border border-border bg-background px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/30" /><button type="submit" className="rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground">검색</button>{search && <button type="button" onClick={() => { setSearchInput(""); setSearch("") }} className="rounded-xl border border-border px-4 py-2.5 text-sm">초기화</button>}</form>
    <div className="overflow-hidden rounded-2xl border border-border bg-card">
      {loading ? <State text="사용자 정보를 불러오는 중..." /> : error ? <State text="사용자 정보를 불러오지 못했습니다. 다시 시도해주세요." /> : !data.length ? <State text={search ? "검색 결과가 없습니다." : "등록된 사용자가 없습니다."} /> : <>
        <div className="hidden overflow-x-auto md:block"><table className="w-full text-sm"><thead><tr className="border-b bg-muted/40 text-left text-muted-foreground"><th className="px-5 py-3">사용자</th><th className="px-5 py-3">이메일</th><th className="px-5 py-3">물품</th><th className="px-5 py-3">가입일</th></tr></thead><tbody>{data.map(user => <tr key={user.id} onClick={() => navigate(`/admin/users/${user.id}`)} className="cursor-pointer border-b transition-colors last:border-0 hover:bg-muted/40"><td className="px-5 py-3 font-medium">{user.full_name || "이름 없음"}</td><td className="px-5 py-3">{user.email}</td><td className="px-5 py-3">{user.item_count ?? 0}</td><td className="px-5 py-3 text-muted-foreground">{formatDate(user.created_at)}</td></tr>)}</tbody></table></div>
        <div className="divide-y md:hidden">{data.map(user => <Link key={user.id} href={`/admin/users/${user.id}`} className="block p-4 hover:bg-muted/40"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="truncate font-medium">{user.full_name || "이름 없음"}</p><p className="mt-1 truncate text-sm text-muted-foreground">{user.email}</p></div><span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-xs">물품 {user.item_count ?? 0}</span></div><p className="mt-2 truncate font-mono text-[11px] text-muted-foreground">{user.id}</p><p className="mt-1 text-xs text-muted-foreground">가입 {formatDate(user.created_at)}</p></Link>)}</div>
        <div className="flex flex-col gap-3 border-t border-border p-4 sm:flex-row sm:items-center sm:justify-between"><p className="text-xs text-muted-foreground">총 {total.toLocaleString("ko-KR")}명</p><div className="flex items-center justify-end gap-1"><button disabled={page === 0} onClick={() => setPage(p => p - 1)} className="rounded-lg border border-border px-3 py-1.5 text-xs disabled:cursor-not-allowed disabled:opacity-40">이전</button>{Array.from({ length: Math.min(pageCount, 5) }, (_, i) => { const start = Math.min(Math.max(page - 2, 0), Math.max(pageCount - 5, 0)); return start + i }).map(p => <button key={p} onClick={() => setPage(p)} className={`rounded-lg px-3 py-1.5 text-xs ${p === page ? "bg-primary text-primary-foreground" : "border border-border"}`}>{p + 1}</button>)}<button disabled={page >= pageCount - 1} onClick={() => setPage(p => p + 1)} className="rounded-lg border border-border px-3 py-1.5 text-xs disabled:cursor-not-allowed disabled:opacity-40">다음</button></div></div>
      </>}
    </div>
  </div></AdminLayout>
}

function AdminUserDetail({ id }: { id: string }) {
  const [, navigate] = useLocation(); const { user, items, scans, messages, loading, error } = useAdminUserDetail(id)
  if (loading) return <AdminLayout><State text="사용자 정보를 불러오는 중..." /></AdminLayout>
  if (error || !user) return <AdminLayout><div className="space-y-4"><Link href="/admin/users" className="text-sm text-muted-foreground hover:text-foreground">← 사용자 목록</Link><State text={error?.message || "사용자를 찾을 수 없습니다."} /></div></AdminLayout>
  return <AdminLayout><div className="space-y-6">
    <div><button onClick={() => navigate("/admin/users")} className="mb-3 text-sm text-muted-foreground hover:text-foreground">← 사용자 목록</button><h1 className="text-2xl font-bold">사용자 정보</h1><p className="mt-1 text-sm text-muted-foreground">{user.full_name || "이름 없음"}의 SafeTag 활동을 조회합니다.</p></div>
    <section className="rounded-2xl border border-border bg-card p-5"><div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4"><Info label="이름" value={user.full_name || "이름 없음"} /><Info label="이메일" value={user.email} /><Info label="사용자 ID" value={user.id} mono /><Info label="가입일" value={new Date(user.created_at).toLocaleString("ko-KR")} /></div></section>
    <section className="rounded-2xl border border-border bg-card"><SectionTitle title={`보유 물품 ${items.length}개`} /><div className="overflow-x-auto"><table className="w-full min-w-[640px] text-sm"><thead><tr className="border-b bg-muted/40 text-left text-muted-foreground"><th className="px-5 py-3">물품명</th><th className="px-5 py-3">카테고리</th><th className="px-5 py-3">상태</th><th className="px-5 py-3">QR</th><th className="px-5 py-3">등록일</th></tr></thead><tbody>{items.length ? items.map(item => <tr key={item.id} className="border-b last:border-0"><td className="px-5 py-3 font-medium">{item.name}</td><td className="px-5 py-3">{item.category || "-"}</td><td className="px-5 py-3">{item.status}</td><td className="px-5 py-3">{item.qr_active ? "활성" : "비활성"}</td><td className="px-5 py-3 text-muted-foreground">{formatDate(item.created_at)}</td></tr>) : <tr><td colSpan={5}><State text="등록된 물품이 없습니다." /></td></tr>}</tbody></table></div></section>
    <section className="rounded-2xl border border-border bg-card"><SectionTitle title={`관련 스캔 ${scans.length}건`} /><div className="overflow-x-auto"><table className="w-full min-w-[560px] text-sm"><thead><tr className="border-b bg-muted/40 text-left text-muted-foreground"><th className="px-5 py-3">스캔 시간</th><th className="px-5 py-3">물품 ID</th><th className="px-5 py-3">스캔 사용자</th><th className="px-5 py-3">위치</th></tr></thead><tbody>{scans.length ? scans.map(scan => <tr key={scan.id} className="border-b last:border-0"><td className="px-5 py-3">{formatDate(scan.created_at)}</td><td className="px-5 py-3 font-mono text-xs">{scan.item_id}</td><td className="px-5 py-3 font-mono text-xs">{scan.scanned_by || "비로그인"}</td><td className="px-5 py-3">{scan.location || "-"}</td></tr>) : <tr><td colSpan={4}><State text="관련 스캔 기록이 없습니다." /></td></tr>}</tbody></table></div></section>
    <section className="rounded-2xl border border-border bg-card"><SectionTitle title={`관련 메시지 ${messages.length}건`} /><div className="divide-y">{messages.length ? messages.map(message => <div key={message.id} className="p-5"><div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between"><p className="text-sm font-medium">{message.sender_id === user.id ? "사용자 발신" : "관련 스캔 메시지"}</p><p className="text-xs text-muted-foreground">{formatDate(message.created_at)}</p></div><p className="mt-2 whitespace-pre-wrap break-words text-sm text-muted-foreground">{message.content}</p><p className="mt-2 font-mono text-[11px] text-muted-foreground">scan: {message.scan_id}</p></div>) : <State text="관련 메시지가 없습니다." />}</div></section>
  </div></AdminLayout>
}

function Info({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) { return <div><p className="text-xs text-muted-foreground">{label}</p><p className={`mt-1 break-all text-sm font-medium ${mono ? "font-mono text-xs" : ""}`}>{value}</p></div> }
function SectionTitle({ title }: { title: string }) { return <div className="border-b border-border px-5 py-4"><h2 className="font-semibold">{title}</h2></div> }
function formatDate(value: string) { return new Date(value).toLocaleString("ko-KR") }
function State({ text }: { text: string }) { return <p className="p-8 text-sm text-muted-foreground">{text}</p> }
