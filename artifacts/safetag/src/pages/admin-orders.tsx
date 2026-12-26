import { useCallback, useEffect, useState, type FormEvent } from "react"
import { RefreshCw, ShoppingCart } from "lucide-react"
import AdminLayout from "@/components/admin/admin-layout"
import { supabase } from "@/lib/supabase"
import { useAdminPermissions } from "@/hooks/use-admin-permissions"

const INTERNAL_ORDER_ADMIN_ENABLED = false

type Order = {
  id: string
  order_number: string
  buyer_email: string
  buyer_name: string | null
  quantity: number
  status: string
  note: string | null
  created_at: string
  paid_at: string | null
  shipped_at: string | null
  delivered_at: string | null
}

const labels: Record<string, string> = {
  pending: "결제 대기",
  paid: "결제 확인",
  preparing: "상품 준비",
  shipped: "배송 중",
  delivered: "배송 완료",
  cancelled: "취소",
}

const nextStatuses: Record<string, string[]> = {
  pending: ["pending", "paid", "cancelled"],
  paid: ["paid", "preparing", "cancelled"],
  preparing: ["preparing", "shipped", "cancelled"],
  shipped: ["shipped", "delivered", "cancelled"],
  delivered: ["delivered"],
  cancelled: ["cancelled"],
}

export default function AdminOrdersPage() {
  const { hasPermission } = useAdminPermissions()
  const canManage = hasPermission("orders.manage")
  const [orders, setOrders] = useState<Order[]>([])
  const [searchInput, setSearchInput] = useState("")
  const [search, setSearch] = useState("")
  const [status, setStatus] = useState("")
  const [loading, setLoading] = useState(true)
  const [savingId, setSavingId] = useState("")
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [createOpen, setCreateOpen] = useState(false)
  const [buyerEmail, setBuyerEmail] = useState("")
  const [quantity, setQuantity] = useState("1")
  const [note, setNote] = useState("")
  const [creating, setCreating] = useState(false)

  const load = useCallback(async () => {
    if (!INTERNAL_ORDER_ADMIN_ENABLED) { setLoading(false); return }
    setLoading(true);setError("");
    try {
      const { data, error } = await supabase.rpc("admin_list_qr_orders", {
        p_search: search, p_status: status, p_limit: 100, p_offset: 0,
      });
      if (error) throw error;
      setOrders((data ?? []) as Order[]);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "QR 주문을 불러오지 못했습니다.");
      setOrders([]);
    } finally { setLoading(false); }
  }, [search, status])

  useEffect(() => { void load() }, [load])

  const createOrder = async (event: FormEvent) => {
    event.preventDefault();
    if (!canManage || creating) return;
    const count = Number(quantity);
    if (!buyerEmail.trim() || !Number.isInteger(count) || count < 1 || count > 500) {
      setError("구매자 이메일과 1~500개 사이의 수량을 확인해주세요."); return;
    }
    setCreating(true);setError("");setNotice("");
    try {
      const { data, error } = await supabase.rpc("admin_create_qr_order", {
        p_buyer_email: buyerEmail.trim(), p_quantity: count, p_note: note.trim() || null,
      });
      if (error) throw error;
      const result = data as { order_number?: string } | null;
      setNotice(`주문 ${result?.order_number ?? ""}을 생성하고 QR 재고를 예약했습니다.`);
      setBuyerEmail("");setQuantity("1");setNote("");setCreateOpen(false);
      await load();
    } catch (createError) {
      const message = createError instanceof Error ? createError.message : "QR 주문을 생성하지 못했습니다.";
      setError(message.includes("USER_NOT_FOUND") ? "해당 이메일로 가입한 사용자를 찾을 수 없습니다." : message.includes("INSUFFICIENT_QR_STOCK") ? "주문 수량보다 QR 재고가 부족합니다. QR 재고를 먼저 생성해주세요." : message);
    } finally { setCreating(false); }
  };

  if (!INTERNAL_ORDER_ADMIN_ENABLED) {
    return (
      <AdminLayout>
        <section className="mx-auto max-w-3xl rounded-2xl border border-[#E5E8EB] bg-white p-6">
          <h1 className="text-xl font-bold">QR 주문 관리</h1>
          <p className="mt-3 text-sm leading-6 text-[#596579]">스마트스토어 전환으로 내부 주문 기능은 사용되지 않습니다. 기존 주문 이력 데이터는 보존되며, 이 화면에서는 신규 주문 생성이나 상태 변경을 수행하지 않습니다.</p>
          <a href="/qr-order" className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-[#1769E8] px-4 text-sm font-semibold text-white">스마트스토어 안내 보기</a>
        </section>
      </AdminLayout>
    )
  }

  return (
    <AdminLayout>
      <div className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">QR 주문 관리</h1>
            <p className="mt-1 text-sm text-muted-foreground">QR 재고를 주문에 예약하고 결제·준비·배송 상태를 추적합니다.</p>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => void load()} className="inline-flex h-10 items-center gap-2 rounded-xl border px-4 text-sm"><RefreshCw className="h-4 w-4" />새로고침</button>
            {canManage && <button type="button" onClick={() => { setError(""); setCreateOpen(value => !value) }} className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground"><ShoppingCart className="h-4 w-4" />주문 생성</button>}
          </div>
        </div>

        {error && <div role="alert" className="rounded-xl border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive">{error}</div>}
        {notice && <div role="status" className="rounded-xl border border-primary/20 bg-primary/5 p-4 text-sm">{notice}</div>}

        {createOpen && canManage && (
          <form onSubmit={createOrder} className="grid gap-3 rounded-2xl border border-border bg-card p-4 sm:grid-cols-2">
            <div className="sm:col-span-2"><h2 className="font-semibold">수동 주문 생성</h2><p className="mt-1 text-xs text-muted-foreground">스마트스토어 등 외부 주문을 확인한 뒤 SafeTag 재고와 연결합니다. 생성 즉시 QR 재고가 예약됩니다.</p></div>
            <label className="space-y-1.5 text-sm"><span className="font-medium">구매자 계정 이메일</span><input required type="email" value={buyerEmail} onChange={e => setBuyerEmail(e.target.value)} placeholder="buyer@example.com" className="h-10 w-full rounded-lg border border-border bg-background px-3" /></label>
            <label className="space-y-1.5 text-sm"><span className="font-medium">수량</span><input required type="number" min="1" max="500" value={quantity} onChange={e => setQuantity(e.target.value)} className="h-10 w-full rounded-lg border border-border bg-background px-3" /></label>
            <label className="space-y-1.5 text-sm sm:col-span-2"><span className="font-medium">운영 메모 (선택)</span><input value={note} onChange={e => setNote(e.target.value)} maxLength={500} placeholder="외부 주문번호, 결제 확인 내용 등" className="h-10 w-full rounded-lg border border-border bg-background px-3" /></label>
            <div className="flex justify-end gap-2 sm:col-span-2"><button type="button" onClick={() => setCreateOpen(false)} className="h-10 rounded-lg border px-4 text-sm">취소</button><button type="submit" disabled={creating} className="h-10 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50">{creating ? "주문 생성 중..." : "재고 예약 및 주문 생성"}</button></div>
          </form>
        )}

        <div className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-4 sm:flex-row">
          <form onSubmit={e => { e.preventDefault(); setSearch(searchInput.trim()) }} className="flex min-w-0 flex-1 gap-2">
            <input value={searchInput} onChange={e => setSearchInput(e.target.value)} placeholder="주문번호, 구매자 이메일, 이름 검색" className="h-10 min-w-0 flex-1 rounded-lg border border-border bg-background px-3 text-sm" />
            <button className="h-10 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground">검색</button>
          </form>
          <select value={status} onChange={e => setStatus(e.target.value)} className="h-10 rounded-lg border border-border bg-background px-3 text-sm"><option value="">전체 상태</option>{Object.entries(labels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>
        </div>

        <section className="overflow-hidden rounded-2xl border border-border bg-card">
          {loading ? <p className="p-8 text-center text-sm text-muted-foreground">주문을 불러오는 중...</p>
            : !orders.length ? <p className="p-8 text-center text-sm text-muted-foreground">조건에 맞는 QR 주문이 없습니다.</p>
            : <div className="divide-y divide-border">{orders.map(order => <OrderRow key={order.id} order={order} canManage={canManage} saving={savingId === order.id} onSave={async (nextStatus, nextNote) => {
              setSavingId(order.id); setError(""); setNotice("")
              const { error } = await supabase.rpc("admin_update_qr_order_status", { p_order_id: order.id, p_status: nextStatus, p_note: nextNote || null })
              setSavingId("")
              if (error) setError(error.message)
              else { setNotice(`${order.order_number} 주문을 '${labels[nextStatus]}' 상태로 변경했습니다.`); await load() }
            }} />)}</div>}
          <div className="border-t border-border px-4 py-3 text-xs text-muted-foreground">최근 주문 최대 100건 표시 · 총 주문량이 100건을 초과하면 검색 또는 상태 필터를 이용해주세요.</div>
        </section>
      </div>
    </AdminLayout>
  )
}

function OrderRow({ order, canManage, saving, onSave }: { order: Order; canManage: boolean; saving: boolean; onSave: (status: string, note: string) => Promise<void> }) {
  const [status, setStatus] = useState(order.status)
  const [note, setNote] = useState(order.note ?? "")
  useEffect(() => { setStatus(order.status); setNote(order.note ?? "") }, [order.id, order.status, order.note])
  const options = nextStatuses[order.status] ?? [order.status]
  return (
    <article className="grid gap-4 p-4 lg:grid-cols-[1fr_300px] lg:items-start">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2"><h2 className="font-semibold">{order.order_number}</h2><span className="rounded-full bg-muted px-2.5 py-1 text-xs">{labels[order.status] ?? order.status}</span></div>
        <p className="mt-2 break-all text-sm">{order.buyer_name || "이름 없음"} · {order.buyer_email}</p>
        <p className="mt-1 text-sm text-muted-foreground">수량 {order.quantity}개 · 생성 {new Date(order.created_at).toLocaleString("ko-KR")}</p>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">{order.paid_at && <span>결제 {new Date(order.paid_at).toLocaleString("ko-KR")}</span>}{order.shipped_at && <span>발송 {new Date(order.shipped_at).toLocaleString("ko-KR")}</span>}{order.delivered_at && <span>배송 완료 {new Date(order.delivered_at).toLocaleString("ko-KR")}</span>}</div>
        {order.note && <p className="mt-3 whitespace-pre-wrap break-words rounded-lg bg-muted/40 p-3 text-xs text-muted-foreground">{order.note}</p>}
      </div>
      {canManage && <div className="space-y-2 rounded-xl border border-border p-3">
        <label className="block space-y-1 text-xs"><span className="font-medium">다음 처리 상태</span><select value={status} onChange={e => setStatus(e.target.value)} disabled={saving} className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm">{options.map(key => <option key={key} value={key}>{labels[key]}</option>)}</select></label>
        <label className="block space-y-1 text-xs"><span className="font-medium">운영 메모</span><textarea value={note} onChange={e => setNote(e.target.value)} disabled={saving} rows={2} maxLength={500} className="w-full rounded-lg border border-border bg-background p-2 text-sm" /></label>
        <button type="button" disabled={saving || (status === order.status && note === (order.note ?? ""))} onClick={() => void onSave(status, note.trim())} className="h-10 w-full rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground disabled:opacity-40">{saving ? "저장 중..." : "주문 상태 저장"}</button>
      </div>}
    </article>
  )
}
