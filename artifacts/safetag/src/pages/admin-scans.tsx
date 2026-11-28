import { useEffect, useState } from "react"
import { Link, useLocation, useRoute } from "wouter"
import AdminLayout from "@/components/admin/admin-layout"
import { ADMIN_SCANS_PAGE_SIZE, useAdminScanDetail, useAdminScansPage } from "@/hooks/use-admin-scans"

export default function AdminScansPage() {
  const [, params] = useRoute("/admin/scans/:id")
  if (params?.id) return <AdminScanDetail id={params.id} />
  return <AdminScansList />
}

function AdminScansList() {
  const [searchInput, setSearchInput] = useState("")
  const [search, setSearch] = useState("")
  const [dateRange, setDateRange] = useState("all")
  const [sort, setSort] = useState<"desc" | "asc">("desc")
  const [page, setPage] = useState(0)
  const [, navigate] = useLocation()
  const { data, total, loading, error, reload } = useAdminScansPage(page, search, dateRange, sort)
  const pageCount = Math.max(1, Math.ceil(total / ADMIN_SCANS_PAGE_SIZE))

  useEffect(() => { setPage(0) }, [search, dateRange, sort])
  const submitSearch = (event: React.FormEvent) => { event.preventDefault(); setSearch(searchInput.trim()) }

  return <AdminLayout><div className="space-y-5" style={{display:"flex",flexDirection:"column",gap:"20px",color:"#191F28"}}>
    <div><h1 className="text-2xl font-bold">스캔 기록</h1><p className="mt-1 text-sm text-muted-foreground">SafeTag QR 스캔 기록을 조회합니다.</p></div>
    <div className="space-y-3 rounded-2xl border border-border bg-card p-4" style={{display:"flex",flexDirection:"column",gap:"20px",color:"#191F28",borderRadius:"20px",backgroundColor:"#FFFFFF",border:"1px solid #E5E8EB",padding:"16px"}}>
      <form onSubmit={submitSearch} className="flex flex-col gap-2 sm:flex-row">
        <input value={searchInput} onChange={e => setSearchInput(e.target.value)} placeholder="스캔 ID, 물품명·ID, 사용자 이름·이메일 검색" className="min-w-0 flex-1 rounded-xl border border-border bg-background px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/30" />
        <button type="submit" className="rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground" style={{borderRadius:"14px",backgroundColor:"#3182F6",color:"#FFFFFF",border:"1px solid #3182F6"}}>검색</button>
        {search && <button type="button" onClick={() => { setSearchInput(""); setSearch("") }} className="rounded-xl border border-border px-4 py-2.5 text-sm">초기화</button>}
      </form>
      <div className="flex flex-col gap-2 sm:flex-row">
        <select value={dateRange} onChange={e => setDateRange(e.target.value)} className="rounded-xl border border-border bg-background px-3 py-2.5 text-sm"><option value="all">전체 기간</option><option value="today">오늘</option><option value="7d">최근 7일</option><option value="30d">최근 30일</option></select>
        <select value={sort} onChange={e => setSort(e.target.value as "desc" | "asc")} className="rounded-xl border border-border bg-background px-3 py-2.5 text-sm"><option value="desc">최신순</option><option value="asc">오래된순</option></select>
      </div>
    </div>

    <div className="overflow-hidden rounded-2xl border border-border bg-card" style={{borderRadius:"20px",backgroundColor:"#FFFFFF",border:"1px solid #E5E8EB"}}>
      {loading ? <State text="스캔 기록을 불러오는 중..." /> : error ? <div><State text="스캔 기록을 불러오지 못했습니다. 잠시 후 다시 시도해주세요." /><div className="px-5 pb-5" style={{paddingLeft:"20px",paddingRight:"20px"}}><button onClick={reload} className="rounded-xl border border-border px-4 py-2 text-sm" style={{borderRadius:"14px",border:"1px solid #E5E8EB",backgroundColor:"#FFFFFF",color:"#191F28"}}>다시 시도</button></div></div> : !data.length ? <State text={search ? "검색 결과가 없습니다." : dateRange !== "all" ? "조건에 맞는 스캔 기록이 없습니다." : "등록된 스캔 기록이 없습니다."} /> : <>
        <div className="hidden md:block"><table className="w-full text-sm"><thead><tr className="border-b bg-muted/40 text-left text-muted-foreground"><th className="px-5 py-3">스캔 시간</th><th className="px-5 py-3">물품</th><th className="px-5 py-3">소유자</th><th className="px-5 py-3">스캔 사용자</th><th className="px-5 py-3">위치</th></tr></thead><tbody>{data.map(scan => <tr key={scan.id} onClick={() => navigate(`/admin/scans/${scan.id}`)} className="cursor-pointer border-b transition-colors last:border-0 hover:bg-muted/40"><td className="px-5 py-3 whitespace-nowrap">{formatDate(scan.created_at)}</td><td className="max-w-[240px] px-5 py-3"><p className="truncate font-medium">{scan.item?.name || "물품 없음"}</p><p className="truncate font-mono text-[11px] text-muted-foreground">{scan.item_id}</p></td><td className="max-w-[200px] px-5 py-3"><p className="truncate">{scan.owner?.full_name || "이름 없음"}</p><p className="truncate text-xs text-muted-foreground">{scan.owner?.email || "-"}</p></td><td className="max-w-[200px] px-5 py-3"><p className="truncate">{scan.scanner?.full_name || (scan.scanned_by ? "이름 없음" : "비회원")}</p><p className="truncate text-xs text-muted-foreground">{scan.scanner?.email || scan.scanned_by || "-"}</p></td><td className="max-w-[180px] px-5 py-3 truncate">{scan.location || "위치 정보 없음"}</td></tr>)}</tbody></table></div>
        <div className="divide-y md:hidden">{data.map(scan => <Link key={scan.id} href={`/admin/scans/${scan.id}`} className="block p-4 hover:bg-muted/40"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="truncate font-medium">{scan.item?.name || "물품 없음"}</p><p className="mt-1 truncate text-sm text-muted-foreground">소유자 · {scan.owner?.full_name || scan.owner?.email || "알 수 없음"}</p></div><span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-xs">{scan.scanned_by ? "회원" : "비회원"}</span></div><div className="mt-3 space-y-1 text-xs text-muted-foreground" style={{display:"flex",flexDirection:"column",gap:"20px",color:"#191F28"}}><p>{formatDate(scan.created_at)}</p><p className="truncate">위치 · {scan.location || "위치 정보 없음"}</p><p className="truncate font-mono">scan · {scan.id}</p></div></Link>)}</div>
        <div className="flex flex-col gap-3 border-t border-border p-4 sm:flex-row sm:items-center sm:justify-between" style={{border:"1px solid #E5E8EB",padding:"16px"}}><p className="text-xs text-muted-foreground">총 {total.toLocaleString("ko-KR")}건</p><div className="flex items-center justify-end gap-1"><button disabled={page === 0} onClick={() => setPage(p => p - 1)} className="rounded-lg border border-border px-3 py-1.5 text-xs disabled:cursor-not-allowed disabled:opacity-40">이전</button>{Array.from({ length: Math.min(pageCount, 5) }, (_, i) => { const start = Math.min(Math.max(page - 2, 0), Math.max(pageCount - 5, 0)); return start + i }).map(p => <button key={p} onClick={() => setPage(p)} className={`rounded-lg px-3 py-1.5 text-xs ${p === page ? "bg-primary text-primary-foreground" : "border border-border"}`}>{p + 1}</button>)}<button disabled={page >= pageCount - 1} onClick={() => setPage(p => p + 1)} className="rounded-lg border border-border px-3 py-1.5 text-xs disabled:cursor-not-allowed disabled:opacity-40">다음</button></div></div>
      </>}
    </div>
  </div></AdminLayout>
}

function AdminScanDetail({ id }: { id: string }) {
  const [, navigate] = useLocation()
  const { scan, messages, loading, error, reload } = useAdminScanDetail(id)
  if (loading) return <AdminLayout><State text="스캔 기록을 불러오는 중..." /></AdminLayout>
  if (error || !scan) return <AdminLayout><div className="space-y-4" style={{display:"flex",flexDirection:"column",gap:"20px",color:"#191F28"}}><button onClick={() => navigate("/admin/scans")} className="text-sm text-muted-foreground hover:text-foreground">← 스캔 목록</button><State text={error?.message || "스캔 기록을 찾을 수 없습니다."} /><button onClick={reload} className="rounded-xl border border-border px-4 py-2 text-sm" style={{borderRadius:"14px",border:"1px solid #E5E8EB",backgroundColor:"#FFFFFF",color:"#191F28"}}>다시 시도</button></div></AdminLayout>
  const item = scan.item
  return <AdminLayout><div className="space-y-6" style={{display:"flex",flexDirection:"column",gap:"20px",color:"#191F28"}}>
    <div><button onClick={() => navigate("/admin/scans")} className="mb-3 text-sm text-muted-foreground hover:text-foreground">← 스캔 목록</button><h1 className="text-2xl font-bold">스캔 상세</h1><p className="mt-1 text-sm text-muted-foreground">QR 스캔의 상세 정보를 조회합니다.</p></div>
    <section className="rounded-2xl border border-border bg-card p-5" style={{borderRadius:"20px",backgroundColor:"#FFFFFF",border:"1px solid #E5E8EB",padding:"20px"}}><div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" style={{padding:"20px"}}><Info label="스캔 ID" value={scan.id} mono /><Info label="스캔 시간" value={formatDate(scan.created_at)} /><Info label="위치" value={scan.location || "위치 정보 없음"} />{scan.latitude != null && <Info label="위도" value={String(scan.latitude)} mono />}{scan.longitude != null && <Info label="경도" value={String(scan.longitude)} mono />}{scan.accuracy != null && <Info label="정확도" value={`${scan.accuracy}m`} />}</div>{scan.note && <div className="mt-5 border-t border-border pt-5" style={{border:"1px solid #E5E8EB"}}><p className="text-xs text-muted-foreground">메모</p><p className="mt-2 whitespace-pre-wrap break-words text-sm">{scan.note}</p></div>}</section>
    <section className="rounded-2xl border border-border bg-card p-5" style={{borderRadius:"20px",backgroundColor:"#FFFFFF",border:"1px solid #E5E8EB",padding:"20px"}}><div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between" style={{padding:"16px"}}><div className="min-w-0"><p className="text-xs text-muted-foreground">연결된 물품</p><p className="mt-1 truncate font-semibold">{item?.name || "물품 없음"}</p><p className="mt-1 break-all font-mono text-[11px] text-muted-foreground">{scan.item_id}</p></div>{item && <Link href={`/admin/items/${item.id}`} className="shrink-0 rounded-xl border border-border px-3 py-2 text-sm hover:bg-muted">물품 보기</Link>}</div></section>
    <section className="rounded-2xl border border-border bg-card p-5" style={{borderRadius:"20px",backgroundColor:"#FFFFFF",border:"1px solid #E5E8EB",padding:"20px"}}><div className="grid gap-5 sm:grid-cols-2" style={{padding:"20px"}}><div><p className="text-xs text-muted-foreground">물품 소유자</p><p className="mt-1 font-semibold">{scan.owner?.full_name || "이름 없음"}</p><p className="mt-1 break-all text-sm text-muted-foreground">{scan.owner?.email || "이메일 없음"}</p></div><div><p className="text-xs text-muted-foreground">스캔 사용자</p><p className="mt-1 font-semibold">{scan.scanner?.full_name || (scan.scanned_by ? "이름 없음" : "비회원")}</p><p className="mt-1 break-all text-sm text-muted-foreground">{scan.scanner?.email || scan.scanned_by || "로그인하지 않은 스캔"}</p></div></div><div className="mt-5 flex flex-wrap gap-2">{scan.owner && <Link href={`/admin/users/${scan.owner.id}`} className="rounded-xl border border-border px-3 py-2 text-sm hover:bg-muted">소유자 보기</Link>}{scan.scanner && <Link href={`/admin/users/${scan.scanner.id}`} className="rounded-xl border border-border px-3 py-2 text-sm hover:bg-muted">스캔 사용자 보기</Link>}</div></section>
    <section className="rounded-2xl border border-border bg-card" style={{borderRadius:"20px",backgroundColor:"#FFFFFF",border:"1px solid #E5E8EB"}}><SectionTitle title={`관련 메시지 ${messages.length}건`} />{messages.length ? <div className="divide-y">{messages.map(message => <div key={message.id} className="p-5" style={{padding:"20px"}}><div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between"><p className="text-sm font-medium">{message.sender_id ? `발신자 ${message.sender_id}` : "비로그인 발신"}</p><p className="text-xs text-muted-foreground">{formatDate(message.created_at)}</p></div><p className="mt-2 whitespace-pre-wrap break-words text-sm">{message.content}</p><p className="mt-2 break-all font-mono text-[11px] text-muted-foreground">메시지 ID · {message.id}</p></div>)}</div> : <State text="관련 메시지가 없습니다." />}</section>
  </div></AdminLayout>
}

function Info({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) { return <div className="min-w-0"><p className="text-xs text-muted-foreground">{label}</p><p className={`mt-1 break-all text-sm font-medium ${mono ? "font-mono text-xs" : ""}`}>{value}</p></div> }
function SectionTitle({ title }: { title: string }) { return <div className="border-b border-border px-5 py-4" style={{border:"1px solid #E5E8EB",paddingLeft:"20px",paddingRight:"20px",paddingTop:"16px",paddingBottom:"16px"}}><h2 className="font-semibold">{title}</h2></div> }
function State({ text }: { text: string }) { return <div className="flex min-h-32 items-center justify-center p-8 text-center text-sm text-muted-foreground">{text}</div> }
function formatDate(value: string) { return new Date(value).toLocaleString("ko-KR") }
