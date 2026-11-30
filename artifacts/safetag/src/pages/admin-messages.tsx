import { useEffect, useState } from "react"
import { Link, useLocation, useRoute } from "wouter"
import AdminLayout from "@/components/admin/admin-layout"
import { shortId } from "@/lib/admin-utils"
import { ADMIN_MESSAGE_GROUPS_PAGE_SIZE, useAdminMessageGroups } from "@/hooks/use-admin-message-groups"
import { useAdminMessageDetail } from "@/hooks/use-admin-messages"

type Scanner = { id: string; full_name: string | null; email: string }

type SenderMessage = {
  id: string
  item_id: string
  item_name: string
  content: string
  created_at: string
}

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

  return <AdminLayout><div className="mx-auto max-w-5xl space-y-5" style={{display:"flex",flexDirection:"column",gap:"20px",color:"#191F28"}}>
    <div>
      <h1 className="text-2xl font-bold">습득 메시지</h1>
      <p className="mt-1 text-sm text-muted-foreground">발신자별로 메시지를 묶어 물품과 대화 내용을 한눈에 확인합니다.</p>
    </div>

    <div className="space-y-3 rounded-2xl border border-border bg-card p-4" style={{display:"flex",flexDirection:"column",gap:"20px",color:"#191F28",borderRadius:"20px",backgroundColor:"#FFFFFF",border:"1px solid #E5E8EB",padding:"16px"}}>
      <form onSubmit={submitSearch} className="flex min-w-0 flex-col gap-2 sm:flex-row">
        <input value={searchInput} onChange={e => setSearchInput(e.target.value)} placeholder="발신자, 이메일, 물품명, 메시지 검색" className="min-w-0 flex-1 rounded-xl border border-border bg-background px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/30" />
        <button type="submit" className="rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground" style={{borderRadius:"14px",backgroundColor:"#3182F6",color:"#FFFFFF",border:"1px solid #3182F6"}}>검색</button>
        {search && <button type="button" onClick={() => { setSearchInput(""); setSearch("") }} className="rounded-xl border border-border px-4 py-2.5 text-sm">초기화</button>}
      </form>
      <select value={dateRange} onChange={e => setDateRange(e.target.value)} className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm sm:w-auto">
        <option value="all">전체 기간</option><option value="today">오늘</option><option value="7d">최근 7일</option><option value="30d">최근 30일</option>
      </select>
    </div>

    <div>
      {loading ? <div className="overflow-hidden rounded-2xl border border-border bg-card" style={{borderRadius:"20px",backgroundColor:"#FFFFFF",border:"1px solid #E5E8EB"}}><State text="발신자별 메시지를 불러오는 중..." /></div> : error ? <div className="rounded-2xl border border-border bg-card p-5" style={{borderRadius:"20px",backgroundColor:"#FFFFFF",border:"1px solid #E5E8EB",padding:"20px"}}><State text="메시지를 불러오지 못했습니다. 잠시 후 다시 시도해주세요." /><p className="mt-2 break-words text-xs text-destructive/80">{error.message}</p><button onClick={() => void reload()} className="mt-4 rounded-xl border border-border px-4 py-2 text-sm">다시 시도</button></div> : !data.length ? <div className="rounded-2xl border border-border bg-card" style={{borderRadius:"20px",backgroundColor:"#FFFFFF",border:"1px solid #E5E8EB"}}><State text={search ? "검색 결과가 없습니다." : dateRange !== "all" ? "조건에 맞는 메시지가 없습니다." : "등록된 메시지가 없습니다."} /></div> : <div className="space-y-4" style={{display:"flex",flexDirection:"column",gap:"20px",color:"#191F28"}}>
        {data.map(group => <SenderGroup key={group.sender_id ?? "guest"} senderName={group.sender_name} senderEmail={group.sender_email} messageCount={group.message_count} latestMessageAt={group.latest_message_at} messages={group.messages} />)}
        <Pagination page={page} pageCount={pageCount} total={total} onPageChange={setPage} />
      </div>}
    </div>
  </div></AdminLayout>
}

function SenderGroup({ senderName, senderEmail, messageCount, latestMessageAt, messages }: { senderName: string | null; senderEmail: string | null; messageCount: number; latestMessageAt: string; messages: SenderMessage[] }) {
  const displayName = senderName || senderEmail || "비회원"
  return <section className="overflow-hidden rounded-2xl border border-border bg-card" style={{borderRadius:"20px",backgroundColor:"#FFFFFF",border:"1px solid #E5E8EB"}}>
    <div className="border-b border-border bg-muted/20 px-4 py-4 sm:px-5" style={{border:"1px solid #E5E8EB",paddingLeft:"20px",paddingRight:"20px",paddingTop:"16px",paddingBottom:"16px"}}>
      <div className="flex min-w-0 items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-base font-semibold">{displayName}</p>
          {senderEmail && senderName && <p className="mt-1 break-all text-sm text-muted-foreground">{senderEmail}</p>}
        </div>
        <span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-xs font-medium">메시지 {messageCount.toLocaleString("ko-KR")}개</span>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">최근 메시지 · {formatDate(latestMessageAt)}</p>
    </div>

    <div className="divide-y divide-border" style={{border:"1px solid #E5E8EB"}}>
      {messages.length ? messages.map(message => <MessageRow key={message.id} message={message} />) : <div className="px-4 py-5 text-sm text-muted-foreground">메시지 상세 정보를 사용할 수 없습니다.</div>}
    </div>
  </section>
}

function MessageRow({ message }: { message: SenderMessage }) {
  return <div className="px-4 py-4 sm:px-5" style={{paddingLeft:"20px",paddingRight:"20px",paddingTop:"16px",paddingBottom:"16px"}}>
    <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-5" style={{padding:"20px"}}>
      <div className="min-w-0 flex-1">
        <Link href={`/admin/items/${message.item_id}`} className="inline-block max-w-full truncate text-sm font-semibold hover:underline">{message.item_name}</Link>
        <p className="mt-2 line-clamp-3 whitespace-pre-wrap break-words text-sm leading-6 text-foreground/90">{previewMessage(message.content)}</p>
        <p className="mt-2 text-xs text-muted-foreground">{formatDate(message.created_at)}</p>
      </div>
      <Link href={`/admin/messages/${message.id}`} className="shrink-0 self-start rounded-lg border border-border px-3 py-2 text-xs font-medium hover:bg-muted sm:mt-0">내용 보기 →</Link>
    </div>
  </div>
}

function AdminMessageDetail({ id }: { id: string }) {
  const [, navigate] = useLocation(); const { message, loading, error, reload } = useAdminMessageDetail(id)
  if (loading) return <AdminLayout><State text="메시지를 불러오는 중..." /></AdminLayout>
  if (error || !message) return <AdminLayout><div className="space-y-4" style={{display:"flex",flexDirection:"column",gap:"20px",color:"#191F28"}}><button onClick={() => navigate("/admin/messages")} className="text-sm text-muted-foreground hover:text-foreground">← 메시지 목록</button><State text={error?.message || "메시지를 찾을 수 없습니다."} /><button onClick={() => void reload()} className="rounded-xl border border-border px-4 py-2 text-sm">다시 시도</button></div></AdminLayout>
  const scanner = (message as typeof message & { scanner?: Scanner }).scanner
  return <AdminLayout><div className="mx-auto max-w-5xl space-y-6" style={{display:"flex",flexDirection:"column",gap:"20px",color:"#191F28"}}>
    <div><button onClick={() => navigate("/admin/messages")} className="mb-3 text-sm text-muted-foreground hover:text-foreground">← 메시지 목록</button><h1 className="text-2xl font-bold">메시지 상세</h1><p className="mt-1 text-sm text-muted-foreground">메시지 원문과 연결된 스캔 및 물품 정보를 확인합니다.</p></div>
    <section className="rounded-2xl border border-border bg-card p-5 sm:p-6" style={{borderRadius:"20px",backgroundColor:"#FFFFFF",border:"1px solid #E5E8EB",padding:"20px"}}><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" style={{padding:"16px"}}><Info label="메시지 ID" value={shortId(message.id)} mono /><Info label="생성일" value={formatDate(message.created_at)} /><Info label="scan ID" value={shortId(message.scan_id)} mono /><Info label="발신자 ID" value={shortId(message.sender_id)} mono /></div><div className="mt-6 rounded-2xl border border-border bg-muted/20 p-4 sm:p-5" style={{borderRadius:"20px",border:"1px solid #E5E8EB",padding:"20px"}}><p className="text-xs font-semibold text-muted-foreground">메시지 내용</p><div className="mt-3 max-h-[420px] overflow-y-auto rounded-xl bg-background p-4" style={{borderRadius:"14px",padding:"16px",backgroundColor:"#FFFFFF"}}><p className="whitespace-pre-wrap break-words text-[15px] leading-7">{message.content}</p></div></div></section>
    <section className="rounded-2xl border border-border bg-card p-5" style={{borderRadius:"20px",backgroundColor:"#FFFFFF",border:"1px solid #E5E8EB",padding:"20px"}}><div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between" style={{padding:"16px"}}><div className="min-w-0"><p className="text-xs text-muted-foreground">발신자</p><p className="mt-1 font-semibold">{message.sender?.full_name || (message.sender_id ? "이름 없음" : "비회원")}</p><p className="mt-1 break-all text-sm text-muted-foreground">{message.sender?.email || message.sender_id || "로그인하지 않은 메시지"}</p></div>{message.sender && <Link href={`/admin/users/${message.sender.id}`} className="shrink-0 rounded-xl border border-border px-3 py-2 text-sm hover:bg-muted">사용자 보기</Link>}</div></section>
    <section className="rounded-2xl border border-border bg-card p-5" style={{borderRadius:"20px",backgroundColor:"#FFFFFF",border:"1px solid #E5E8EB",padding:"20px"}}><div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between" style={{padding:"16px"}}><div className="min-w-0"><p className="text-xs text-muted-foreground">관련 스캔</p><p className="mt-1 break-all font-mono text-xs">{shortId(message.scan_id)}</p><div className="mt-3 grid gap-3 sm:grid-cols-2"><Info label="스캔 시간" value={message.scan ? formatDate(message.scan.created_at) : "-"} /><Info label="위치" value={message.scan?.location || "위치 정보 없음"} /><Info label="스캔 사용자" value={scanner?.full_name || (message.scan?.scanned_by ? "이름 없음" : "비회원")} /><Info label="메모" value={message.scan?.note || "-"} /></div></div>{message.scan_id && <Link href={`/admin/scans/${message.scan_id}`} className="shrink-0 rounded-xl border border-border px-3 py-2 text-sm hover:bg-muted">스캔 보기</Link>}</div></section>
    <section className="rounded-2xl border border-border bg-card p-5" style={{borderRadius:"20px",backgroundColor:"#FFFFFF",border:"1px solid #E5E8EB",padding:"20px"}}><div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between" style={{padding:"16px"}}><div className="min-w-0"><p className="text-xs text-muted-foreground">관련 물품</p><p className="mt-1 font-semibold">{message.item?.name || "물품 없음"}</p><div className="mt-3 grid gap-3 sm:grid-cols-2"><Info label="카테고리" value={message.item?.category || "-"} /><Info label="상태" value={message.item?.status || "-"} /><Info label="QR 상태" value={message.item ? (message.item.qr_active ? "활성" : "비활성") : "-"} /><Info label="소유자" value={message.owner?.full_name || message.owner?.email || "소유자 없음"} /></div></div>{message.item && <Link href={`/admin/items/${message.item.id}`} className="shrink-0 rounded-xl border border-border px-3 py-2 text-sm hover:bg-muted">물품 보기</Link>}</div></section>
  </div></AdminLayout>
}

function Pagination({ page, pageCount, total, onPageChange }: { page: number; pageCount: number; total: number; onPageChange: (page: number) => void }) { return <div className="flex flex-col gap-3 border-t border-border p-4 sm:flex-row sm:items-center sm:justify-between" style={{border:"1px solid #E5E8EB",padding:"16px"}}><p className="text-xs text-muted-foreground">총 {total.toLocaleString("ko-KR")}명</p><div className="flex flex-wrap items-center justify-end gap-1"><button disabled={page === 0} onClick={() => onPageChange(page - 1)} className="rounded-lg border border-border px-3 py-1.5 text-xs disabled:cursor-not-allowed disabled:opacity-40">이전</button>{Array.from({ length: Math.min(pageCount, 5) }, (_, i) => { const start = Math.min(Math.max(page - 2, 0), Math.max(pageCount - 5, 0)); return start + i }).map(p => <button key={p} onClick={() => onPageChange(p)} className={`rounded-lg px-3 py-1.5 text-xs ${p === page ? "bg-primary text-primary-foreground" : "border border-border"}`}>{p + 1}</button>)}<button disabled={page >= pageCount - 1} onClick={() => onPageChange(page + 1)} className="rounded-lg border border-border px-3 py-1.5 text-xs disabled:cursor-not-allowed disabled:opacity-40">다음</button></div></div> }
function Info({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) { return <div className="min-w-0"><p className="text-xs text-muted-foreground">{label}</p><p className={`mt-1 break-all text-sm font-medium ${mono ? "font-mono text-xs" : ""}`}>{value}</p></div> }
function State({ text }: { text: string }) { return <div className="flex min-h-32 items-center justify-center p-8 text-center text-sm text-muted-foreground">{text}</div> }
function previewMessage(value: string) { const normalized = value.trim(); return normalized.length > 180 ? `${normalized.slice(0, 180)}…` : normalized }
function formatDate(value: string) { return new Date(value).toLocaleString("ko-KR") }
