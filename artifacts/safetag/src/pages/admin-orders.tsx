import { useEffect, useMemo, useState } from "react"
import { Clipboard, PackageCheck, RefreshCw, Truck, X } from "lucide-react"
import AdminLayout from "@/components/admin/admin-layout"
import { createQrOrder, updateQrOrderStatus, useAdminQrOrders } from "@/hooks/use-admin-operations"
import { supabase } from "@/lib/supabase"
type QrOrderDetail = { id:string; order_number:string; buyer_email:string; buyer_name:string|null; quantity:number; status:string; note:string|null; created_at:string; updated_at:string; paid_at:string|null; shipped_at:string|null; delivered_at:string|null; cancelled_at:string|null; recipient_name:string; recipient_phone:string; postal_code:string; address:string; address_detail:string|null; payment_method:string|null; payment_amount:number|null; stickers:{id:string;qr_token:string;status:string}[] }

const labels:Record<string,string>={pending:"주문 대기",paid:"결제 확인",preparing:"상품 준비",shipped:"배송 중",delivered:"배송 완료",cancelled:"취소"}
const nextStatuses:Record<string,string[]>={pending:["paid","cancelled"],paid:["preparing","cancelled"],preparing:["shipped","cancelled"],shipped:["delivered"],delivered:["delivered"],cancelled:["cancelled"]}

export default function AdminOrdersPage(){
 const [search,setSearch]=useState(""),[status,setStatus]=useState(""),[showCreate,setShowCreate]=useState(false),[selected,setSelected]=useState<string|null>(null)
 const q=useAdminQrOrders(search,status)
 const detail=useOrderDetail(selected)
 const stats=useMemo(()=>({all:q.data.length,pending:q.data.filter(x=>x.status==="pending").length,shipping:q.data.filter(x=>["paid","preparing","shipped"].includes(x.status)).length,done:q.data.filter(x=>x.status==="delivered").length}),[q.data])
 const refresh=()=>void q.reload()
 return <AdminLayout>
  <div className="space-y-6">
   <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
    <div><p className="text-xs font-bold uppercase tracking-[.16em] text-primary">OPERATIONS</p><h1 className="mt-1 text-2xl font-bold tracking-tight">주문 / 배송</h1><p className="mt-1 text-sm text-muted-foreground">결제부터 QR 배송 완료까지 한 곳에서 처리합니다.</p></div>
    <div className="flex gap-2"><button onClick={()=>setShowCreate(v=>!v)} className="h-10 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground">{showCreate?"닫기":"수동 주문 생성"}</button><button onClick={refresh} className="inline-flex h-10 items-center gap-2 rounded-xl border bg-card px-4 text-sm font-medium"><RefreshCw className="h-4 w-4"/>새로고침</button></div>
   </div>
   <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{[
    ["전체 주문",stats.all,"최근 조회 결과"],["결제 대기",stats.pending,"처리 필요"],["배송 진행",stats.shipping,"결제·준비·배송"],["배송 완료",stats.done,"QR 등록 가능"]
   ].map(([label,value,sub])=><div key={label as string} className="rounded-2xl border bg-card p-5 shadow-sm"><p className="text-sm text-muted-foreground">{label}</p><p className="mt-2 text-3xl font-bold">{value as number}</p><p className="mt-1 text-xs text-muted-foreground">{sub}</p></div>)}</div>
   {showCreate&&<CreateOrder onDone={()=>{setShowCreate(false);refresh()}}/>}
   <div className="rounded-2xl border bg-card p-4 shadow-sm"><div className="flex flex-col gap-3 md:flex-row"><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="주문번호, 이메일, 구매자명 검색" className="h-11 min-w-0 flex-1 rounded-xl border bg-background px-4 text-sm outline-none focus:ring-2 focus:ring-primary/20"/><select value={status} onChange={e=>setStatus(e.target.value)} className="h-11 rounded-xl border bg-background px-3 text-sm"><option value="">전체 상태</option>{Object.entries(labels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></div></div>
   <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
    {q.error?<p className="p-6 text-sm text-destructive">주문을 불러오지 못했습니다: {q.error.message}</p>:q.loading?<p className="p-8 text-sm text-muted-foreground">주문을 불러오는 중...</p>:!q.data.length?<div className="p-12 text-center"><PackageCheck className="mx-auto h-9 w-9 text-muted-foreground"/><p className="mt-3 text-sm font-medium">조건에 맞는 주문이 없습니다.</p></div>:
    <div className="divide-y">{q.data.map(o=><div key={o.id} className="p-5 transition-colors hover:bg-muted/20"><div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
      <button type="button" onClick={()=>setSelected(o.id)} className="min-w-0 text-left"><div className="flex flex-wrap items-center gap-2"><span className="font-mono text-sm font-semibold">{o.order_number}</span><span className="rounded-full bg-muted px-2.5 py-1 text-[11px] font-semibold">{labels[o.status]??o.status}</span></div><p className="mt-2 text-sm">{o.buyer_name||"이름 없음"} <span className="text-muted-foreground">· {o.buyer_email}</span></p><p className="mt-1 text-xs text-muted-foreground">QR {o.quantity}개 · {new Date(o.created_at).toLocaleString("ko-KR")}</p></button>
      <div className="flex items-center gap-2"><select value={o.status} onChange={async e=>{try{await updateQrOrderStatus(o.id,e.target.value);refresh()}catch(err){alert((err as Error).message)}}} className="h-10 rounded-xl border bg-background px-3 text-sm">{[o.status,...(nextStatuses[o.status]??[])].filter((v,i,a)=>a.indexOf(v)===i).map(k=><option key={k} value={k}>{labels[k]??k}</option>)}</select><button type="button" onClick={()=>setSelected(o.id)} className="h-10 rounded-xl border px-3 text-sm font-medium hover:bg-muted">상세</button></div>
    </div></div>)}</div>}
   </div>
  </div>
  {selected&&<OrderDrawer detail={detail} onClose={()=>setSelected(null)} onRefresh={refresh}/>}
 </AdminLayout>
}

function useOrderDetail(id:string|null){const [data,setData]=useState<QrOrderDetail|null>(null),[loading,setLoading]=useState(false),[error,setError]=useState("");useEffect(()=>{if(!id){setData(null);return}setLoading(true);setError("");supabase.rpc("admin_get_qr_order",{p_order_id:id}).then(({data,error})=>{if(error)throw new Error(error.message);setData(data as QrOrderDetail)}).catch(e=>setError(e instanceof Error?e.message:"주문 상세를 불러오지 못했습니다.")).finally(()=>setLoading(false))},[id]);return{data,loading,error}}

function OrderDrawer({detail,onClose,onRefresh}:{detail:{data:QrOrderDetail|null;loading:boolean;error:string};onClose:()=>void;onRefresh:()=>void}){
 const d=detail.data
 return <div className="fixed inset-0 z-50 bg-black/35" onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}><aside className="absolute inset-y-0 right-0 w-full max-w-xl overflow-y-auto bg-background shadow-2xl">
  <div className="sticky top-0 z-10 flex items-center justify-between border-b bg-background/95 px-5 py-4 backdrop-blur"><div><p className="text-xs text-muted-foreground">주문 상세</p><h2 className="font-bold">{d?.order_number??"불러오는 중..."}</h2></div><button onClick={onClose} className="rounded-xl p-2 hover:bg-muted" aria-label="닫기"><X className="h-5 w-5"/></button></div>
  {detail.loading?<div className="p-8 text-sm text-muted-foreground">주문 상세를 불러오는 중...</div>:detail.error?<div className="p-8 text-sm text-destructive">{detail.error}</div>:d&&<div className="space-y-4 p-5">
   <section className="rounded-2xl border bg-card p-5"><div className="flex items-center justify-between"><div><p className="text-xs text-muted-foreground">현재 상태</p><p className="mt-1 text-lg font-bold">{labels[d.status]??d.status}</p></div><Truck className="h-6 w-6 text-primary"/></div><div className="mt-5 grid grid-cols-2 gap-3 text-xs">{[["주문",d.created_at],["결제",d.paid_at],["출고",d.shipped_at],["배송 완료",d.delivered_at]].map(([k,v])=><div key={k} className="rounded-xl bg-muted/40 p-3"><p className="text-muted-foreground">{k}</p><p className="mt-1 font-medium">{v?new Date(v).toLocaleString("ko-KR"):"—"}</p></div>)}</div></section>
   <section className="rounded-2xl border bg-card p-5"><h3 className="font-semibold">구매자 / 배송지</h3><div className="mt-4 space-y-3 text-sm"><Info label="구매자" value={d.buyer_name||"이름 없음"}/><Info label="이메일" value={d.buyer_email}/><Info label="받는 분" value={d.recipient_name}/><Info label="연락처" value={d.recipient_phone}/><Info label="주소" value={[d.postal_code,d.address,d.address_detail].filter(Boolean).join(" ")||"배송지 없음"}/></div></section>
   <section className="rounded-2xl border bg-card p-5"><h3 className="font-semibold">결제 / 상품</h3><div className="mt-4 space-y-3 text-sm"><Info label="상품" value={`SafeTag QR 스티커 ${d.quantity}매`}/><Info label="결제수단" value={d.payment_method||"미확인"}/><Info label="결제금액" value={d.payment_amount!=null?`${d.payment_amount.toLocaleString("ko-KR")}원`:"미확인"}/></div></section>
   <section className="rounded-2xl border bg-card p-5"><div className="flex items-center justify-between"><h3 className="font-semibold">배정 QR</h3><span className="text-xs text-muted-foreground">{d.stickers.length}개</span></div><div className="mt-4 space-y-2">{d.stickers.map(s=><div key={s.id} className="flex items-center justify-between rounded-xl bg-muted/40 p-3"><span className="break-all font-mono text-[11px]">{s.qr_token}</span><span className="ml-3 shrink-0 text-xs font-semibold">{s.status}</span></div>)}</div></section>
   {d.note&&<section className="rounded-2xl border bg-card p-5"><h3 className="font-semibold">관리자 메모</h3><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{d.note}</p></section>}
   <button type="button" onClick={()=>{navigator.clipboard?.writeText(d.order_number);onRefresh()}} className="inline-flex h-10 items-center gap-2 rounded-xl border px-4 text-sm font-medium"><Clipboard className="h-4 w-4"/>주문번호 복사</button>
  </div>}
 </aside></div>
}
function Info({label,value}:{label:string;value:string}){return <div><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 break-words font-medium">{value}</p></div>}
function CreateOrder({onDone}:{onDone:()=>void}){const[email,setEmail]=useState("");const[quantity,setQuantity]=useState(1);const[note,setNote]=useState("");const[busy,setBusy]=useState(false);return <div className="rounded-2xl border bg-card p-5 shadow-sm"><h2 className="font-semibold">수동 주문 생성</h2><p className="mt-1 text-sm text-muted-foreground">결제 연동 전 테스트·CS용으로 사용할 수 있습니다.</p><div className="mt-4 grid gap-3 md:grid-cols-3"><input value={email} onChange={e=>setEmail(e.target.value)} placeholder="구매자 SafeTag 이메일" className="h-11 rounded-xl border bg-background px-3 text-sm"/><input type="number" min={1} max={500} value={quantity} onChange={e=>setQuantity(Number(e.target.value))} className="h-11 rounded-xl border bg-background px-3 text-sm"/><input value={note} onChange={e=>setNote(e.target.value)} placeholder="메모(선택)" className="h-11 rounded-xl border bg-background px-3 text-sm"/></div><div className="mt-3 flex justify-end gap-2"><button onClick={onDone} className="h-10 rounded-xl border px-4 text-sm">취소</button><button disabled={busy||!email} onClick={async()=>{setBusy(true);try{await createQrOrder(email,quantity,note);onDone()}catch(e){alert((e as Error).message)}finally{setBusy(false)}}} className="h-10 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50">{busy?"생성 중...":"주문 생성"}</button></div></div>}
