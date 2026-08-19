import { useEffect, useState } from "react"
import { Link, useLocation, useRoute } from "wouter"
import AdminLayout from "@/components/admin/admin-layout"
import { ADMIN_MESSAGE_GROUPS_PAGE_SIZE, useAdminMessageGroups } from "@/hooks/use-admin-message-groups"
import { useAdminMessageDetail } from "@/hooks/use-admin-messages"

type Scanner = { id: string; full_name: string | null; email: string }

export default function AdminMessagesPage() {
  const [, params] = useRoute("/admin/messages/:id")
  if (params?.id) return <AdminMessageDetail id={params.id} />
  return <AdminMessagesList />
}

function AdminMessagesList() {
  const [searchInput, setSearchInput] = useState("")
  const [search, setSearch] = useState("")
  const [dateRange, setDateRange] = useState("all")
  const [page, setPage] = useState(0)
  const { data, total, loading, error, reload } = useAdminMessageGroups(page, search, dateRange)
  const pageCount = Math.max(1, Math.ceil(total / ADMIN_MESSAGE_GROUPS_PAGE_SIZE))

  useEffect(() => { setPage(0) }, [search, dateRange])

  const submitSearch = (event: React.FormEvent) => {
    event.preventDefault()
    setSearch(searchInput.trim())
  }

  return <AdminLayout><div className="space-y-5">
    <div>
      <h1 className="text-2xl font-bold">메시지</h1>
      <p className="mt-1 text-sm text-muted-foreground">물품별 대화를 한눈에 확인하고 메시지 내용을 열어볼 수 있습니다.</p>
    </div>

    <div className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <form onSubmit={submitSearch} className="flex min-w-0 flex-col gap-2 sm:flex-row">
        <input value={searchInput} onChange={e => setSearchInput(e.target.value)} placeholder="물품명, 메시지, 메시지 ID, 사용자 검색" className="min-w-0 flex-1 rounded-xl border border-border bg-background px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/30" />
        <button type="submit" className="rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground">검색</button>
        {search && <button type="button" onClick={() => { setSearchInput(""); setSearch("") }} className="rounded-xl border border-border px-4 py-2.5 text-sm">초기화</button>}
      </form>
      <select value={dateRange} onChange={e => setDateRange(e.target.value)} className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm sm:w-auto">
        <option value="all">전체 기간</option><option value="today">오늘</option><option value="7d">최근 7일</option><option value="30d">최근 30일</option>
      </select>
    </div>

    <div className="overflow-hidden rounded-2xl border border-border bg-card">
      {loading ? <State text="물품별 메시지를 불러오는 중..." /> : error ? <div className="p-5"><State text="메시지를 불러오지 못했습니다. 잠시 후 다시 시도해주세요." /><p className="mt-2 break-words text-xs text-destructive/80">{error.message}</p><button onClick={() => void reload()} className="mt-4 rounded-xl border border-border px-4 py-2 text-sm">다시 시도</button></div> : !data.length ? <State text={search ? "검색 결과가 없습니다." : dateRange !== "all" ? "조건에 맞는 메시지가 없습니다." : "등록된 메시지가 없습니다."} /> : <>
        <div className="hidden md:block">
          <table className="w-full text-sm">
            <thead><tr className="border-b bg-muted/40 text-left text-muted-foreground"><th className="px-5 py-3">물품</th><th className="px-5 py-3">최근 메시지</th><th className="px-5 py-3">관련 사용자</th><th className="px-5 py-3">메시지 수</th><th className="px-5 py-3">최근 시각</th></tr></thead>
            <tbody>{data.map(group => <tr key={group.item_id} className="border-b last:border-0 hover:bg-muted/40">
              <td className="max-w-[230px] px-5 py-4"><Link href={`/admin/items/${group.item_id}`} className="block min-w-0"><p className="truncate font-semibold hover:underline">{group.item_name}</p><p className="mt-1 break-all font-mono text-[11px] text-muted-foreground">{group.item_id}</p></Link></td>
              <td className="max-w-[430px] px-5 py-4">{group.latest_message_id ? <Link href={`/admin/messages/${group.latest_message_id}`} className="group block rounded-xl p-2 -m-2 hover:bg-muted/60"><p className="line-clamp-3 whitespace-pre-wrap break-words font-medium leading-6">{group.latest_message}</p><p className="mt-2 text-xs font-medium text-primary opacity-80 group-hover:opacity-100">내용 보기 →</p></Link> : <div className="rounded-xl p-2 -m-2"><p className="line-clamp-3 whitespace-pre-wrap break-words font-medium leading-6">{group.latest_message}</p><p className="mt-2 text-xs text-muted-foreground">메시지 상세 정보를 사용할 수 없습니다.</p></div>}</td>
              <td className="max-w-[230px] px-5 py-4"><p className="truncate">소유자 · {group.owner_name || "이름 없음"}</p><p className="truncate text-xs text-muted-foreground">{group.owner_email}</p><p className="mt-1 truncate text-xs text-muted-foreground">최근 발신 · {group.latest_sender_name || group.latest_sender_email || "비회원"}</p></td>
              <td className="whitespace-nowrap px-5 py-4 font-medium">{group.message_count.toLocaleString("ko-KR")}건</td>
              <td className="whitespace-nowrap px-5 py-4 text-muted-foreground">{formatDate(group.latest_message_at)}</td>
            </tr>)}</tbody>
          </table>
        </div>
        <div className="divide-y md:hidden">{data.map(group => <div key={group.item_id} className="p-4">
          <div className="flex items-start justify-between gap-3"><Link href={`/admin/items/${group.item_id}`} className="min-w-0"><p className="break-words font-semibold">{group.item_name}</p><p className="mt-1 break-all font-mono text-[11px] text-muted-foreground">{group.item_id}</p></Link><span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-xs font-medium">{group.message_count.toLocaleString("ko-KR")}건</span></div>
          {group.latest_message_id ? <Link href={`/admin/messages/${group.latest_message_id}`} className="mt-3 block rounded-xl border border-border/70 bg-muted/20 p-3 hover:bg-muted/40"><p className="line-clamp-4 whitespace-pre-wrap break-words text-sm leading-6">{group.latest_message}</p><p className="mt-2 text-xs font-medium text-primary">전체 내용 보기 →</p></Link> : <div className="mt-3 rounded-xl border border-border/70 bg-muted/20 p-3"><p className="line-clamp-4 whitespace-pre-wrap break-words text-sm leading-6">{group.latest_message}</p><p className="mt-2 text-xs text-muted-foreground">메시지 상세 정보를 사용할 수 없습니다.</p></div>}
          <div className="mt-3 space-y-1 text-xs text-muted-foreground"><p className="break-words">소유자 · {group.owner_name || group.owner_email}</p><p className="break-words">최근 발신 · {group.latest_sender_name || group.latest_sender_email || "비회원"}</p><p>{formatDate(group.latest_message_at)}</p></div>
        </div>)}</div>
        <Pagination page={page} pageCount={pageCount} total={total} onPageChange={setPage} />
      </>}
    </div>
  </div></AdminLayout>
}

function AdminMessageDetail({ id }: { id: string }) {
  const [, navigate] = useLocation(); const { message, loading, error, reload } = useAdminMessageDetail(id)
  if (loading) return <AdminLayout><State text="메시지를 불러오는 중..." /></AdminLayout>
  if (error || !message) return <AdminLayout><div className="space-y-4"><button onClick={() => navigate("/admin/messages")} className="text-sm text-muted-foreground hover:text-foreground">← 메시지 목록</button><State text={error?.message || "메시지를 찾을 수 없습니다."} /><button onClick={() => void reload()} className="rounded-xl border border-border px-4 py-2 text-sm">다시 시도</button></div></AdminLayout>
  const scanner = (message as typeof message & { scanner?: Scanner }).scanner
  return <AdminLayout><div className="space-y-6">
    <div><button onClick={() => navigate("/admin/messages")} className="mb-3 text-sm text-muted-foreground hover:text-foreground">← 메시지 목록</button><h1 className="text-2xl font-bold">메시지 상세</h1><p className="mt-1 text-sm text-muted-foreground">메시지 원문과 연결된 스캔 및 물품 정보를 확인합니다.</p></div>
    <section className="rounded-2xl border border-border bg-card p-5 sm:p-6"><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"><Info label="메시지 ID" value={message.id} mono /><Info label="생성일" value={formatDate(message.created_at)} /><Info label="scan ID" value={message.scan_id} mono /><Info label="발신자 ID" value={message.sender_id || "비회원"} mono /></div><div className="mt-6 rounded-2xl border border-border bg-muted/20 p-4 sm:p-5"><p className="text-xs font-semibold text-muted-foreground">메시지 내용</p><div className="mt-3 max-h-[420px] overflow-y-auto rounded-xl bg-background p-4"><p className="whitespace-pre-wrap break-words text-[15px] leading-7">{message.content}</p></div></div></section>
    <section className="rounded-2xl border border-border bg-card p-5"><div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between"><div className="min-w-0"><p className="text-xs text-muted-foreground">발신자</p><p className="mt-1 font-semibold">{message.sender?.full_name || (message.sender_id ? "이름 없음" : "비회원")}</p><p className="mt-1 break-all text-sm text-muted-foreground">{message.sender?.email || message.sender_id || "로그인하지 않은 메시지"}</p></div>{message.sender && <Link href={`/admin/users/${message.sender.id}`} className="shrink-0 rounded-xl border border-border px-3 py-2 text-sm hover:bg-muted">사용자 보기</Link>}</div></section>
    <section className="rounded-2xl border border-border bg-card p-5"><div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between"><div className="min-w-0"><p className="text-xs text-muted-foreground">관련 스캔</p><p className="mt-1 break-all font-mono text-xs">{message.scan_id}</p><div className="mt-3 grid gap-3 sm:grid-cols-2"><Info label="스캔 시간" value={message.scan ? formatDate(message.scan.created_at) : "-"} /><Info label="위치" value={message.scan?.location || "위치 정보 없음"} /><Info label="스캔 사용자" value={scanner?.full_name || (message.scan?.scanned_by ? "이름 없음" : "비회원")} /><Info label="메모" value={message.scan?.note || "-"} /></div></div>{message.scan_id && <Link href={`/admin/scans/${message.scan_id}`} className="shrink-0 rounded-xl border border-border px-3 py-2 text-sm hover:bg-muted">스캔 보기</Link>}</div></section>
    <section className="rounded-2xl border border-border bg-card p-5"><div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between"><div className="min-w-0"><p className="text-xs text-muted-foreground">관련 물품</p><p className="mt-1 font-semibold">{message.item?.name || "물품 없음"}</p><div className="mt-3 grid gap-3 sm:grid-cols-2"><Info label="카테고리" value={message.item?.category || "-"} /><Info label="상태" value={message.item?.status || "-"} /><Info label="QR 상태" value={message.item ? (message.item.qr_active ? "활성" : "비활성") : "-"} /><Info label="소유자" value={message.owner?.full_name || message.owner?.email || "소유자 없음"} /></div></div>{message.item && <Link href={`/admin/items/${message.item.id}`} className="shrink-0 rounded-xl border border-border px-3 py-2 text-sm hover:bg-muted">물품 보기</Link>}</div></section>
  </div></AdminLayout>
}

function Pagination({ page, pageCount, total, onPageChange }: { page: number; pageCount: number; total: number; onPageChange: (page: number) => void }) { return <div className="flex flex-col gap-3 border-t border-border p-4 sm:flex-row sm:items-center sm:justify-between"><p className="text-xs text-muted-foreground">총 {total.toLocaleString("ko-KR")}개 물품</p><div className="flex flex-wrap items-center justify-end gap-1"><button disabled={page === 0} onClick={() => onPageChange(page - 1)} className="rounded-lg border border-border px-3 py-1.5 text-xs disabled:cursor-not-allowed disabled:opacity-40">이전</button>{Array.from({ length: Math.min(pageCount, 5) }, (_, i) => { const start = Math.min(Math.max(page - 2, 0), Math.max(pageCount - 5, 0)); return start + i }).map(p => <button key={p} onClick={() => onPageChange(p)} className={`rounded-lg px-3 py-1.5 text-xs ${p === page ? "bg-primary text-primary-foreground" : "border border-border"}`}>{p + 1}</button>)}<button disabled={page >= pageCount - 1} onClick={() => onPageChange(page + 1)} className="rounded-lg border border-border px-3 py-1.5 text-xs disabled:cursor-not-allowed disabled:opacity-40">다음</button></div></div> }
function Info({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) { return <div className="min-w-0"><p className="text-xs text-muted-foreground">{label}</p><p className={`mt-1 break-all text-sm font-medium ${mono ? "font-mono text-xs" : ""}`}>{value}</p></div> }
function State({ text }: { text: string }) { return <p className="p-8 text-sm text-muted-foreground">{text}</p> }
function formatDate(value: string) { return new Date(value).toLocaleString("ko-KR") }
