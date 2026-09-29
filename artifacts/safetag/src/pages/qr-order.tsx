import { useEffect, useState } from "react"
import { Link, useLocation } from "wouter"
import { ArrowLeft, CheckCircle2, Package, ShoppingBag } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/hooks/use-auth"

type Order={id:string;order_number:string;quantity:number;status:string;created_at:string;paid_at:string|null;shipped_at:string|null;delivered_at:string|null;recipient_name:string;recipient_phone:string;postal_code:string;address:string;address_detail:string|null}

const statusLabels:Record<string,string>={pending:"주문 접수",paid:"결제 확인",preparing:"상품 준비",shipped:"배송 중",delivered:"배송 완료",cancelled:"주문 취소"}

export default function QrOrderPage(){
  const {user}=useAuth()
  const [,navigate]=useLocation()
  const [quantity,setQuantity]=useState(1)
  const [name,setName]=useState("")
  const [phone,setPhone]=useState("")
  const [postal,setPostal]=useState("")
  const [address,setAddress]=useState("")
  const [detail,setDetail]=useState("")
  const [orders,setOrders]=useState<Order[]>([])
  const [loading,setLoading]=useState(true)
  const [submitting,setSubmitting]=useState(false)
  const [message,setMessage]=useState("")
  const [success,setSuccess]=useState("")

  useEffect(()=>{if(user){void loadOrders()}},[user])

  const loadOrders=async()=>{
    setLoading(true)
    const {data,error}=await supabase.rpc("list_my_qr_orders")
    if(error)setMessage(error.message)
    else setOrders((data??[]) as Order[])
    setLoading(false)
  }

  const submit=async(e:React.FormEvent)=>{
    e.preventDefault()
    setMessage("");setSuccess("")
    if(!name.trim()||!phone.trim()||!postal.trim()||!address.trim()){setMessage("배송 정보를 모두 입력해주세요.");return}
    setSubmitting(true)
    const {data,error}=await supabase.rpc("create_qr_order",{p_quantity:quantity,p_recipient_name:name,p_recipient_phone:phone,p_postal_code:postal,p_address:address,p_address_detail:detail||null})
    setSubmitting(false)
    if(error){
      const map:Record<string,string>={INSUFFICIENT_QR_STOCK:"현재 구매 가능한 QR 스티커 재고가 부족합니다.",DELIVERY_INFO_REQUIRED:"배송 정보를 모두 입력해주세요.",INVALID_QUANTITY:"수량을 확인해주세요."}
      setMessage(map[error.message]??"주문을 생성하지 못했습니다. 잠시 후 다시 시도해주세요.")
      return
    }
    setSuccess(`주문이 접수되었습니다. 주문번호: ${(data as {order_number:string}).order_number}`)
    await loadOrders()
  }

  return <div className="mx-auto max-w-3xl space-y-6 pb-10">
    <Link href="/dashboard" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4"/>대시보드</Link>
    <section className="overflow-hidden rounded-3xl border bg-card shadow-sm">
      <div className="bg-gradient-to-br from-primary/10 via-background to-background p-6 sm:p-8">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary"><ShoppingBag className="h-6 w-6"/></div>
          <div><h1 className="text-2xl font-bold">SafeTag QR 스티커 구매</h1><p className="mt-1 text-sm text-muted-foreground">실물 QR 스티커를 배송받은 뒤 QR을 스캔해 물건을 등록할 수 있습니다.</p></div>
        </div>
        <div className="mt-5 rounded-2xl border bg-background/80 p-4 text-sm">
          <p className="font-semibold">현재 주문 방식</p>
          <p className="mt-1 text-muted-foreground">주문 접수 후 SafeTag 운영자가 결제를 확인하고 배송을 진행합니다. 결제 연동은 준비 중입니다.</p>
        </div>
      </div>
      <form onSubmit={submit} className="space-y-5 p-6 sm:p-8">
        <div><label className="text-sm font-semibold">수량</label><div className="mt-2 flex items-center gap-3"><button type="button" onClick={()=>setQuantity(q=>Math.max(1,q-1))} className="h-10 w-10 rounded-xl border">−</button><span className="w-8 text-center font-semibold">{quantity}</span><button type="button" onClick={()=>setQuantity(q=>Math.min(20,q+1))} className="h-10 w-10 rounded-xl border">+</button><span className="text-xs text-muted-foreground">최대 20개</span></div></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="받는 분" value={name} onChange={setName} placeholder="이름"/>
          <Field label="연락처" value={phone} onChange={setPhone} placeholder="010-0000-0000" inputMode="tel"/>
          <Field label="우편번호" value={postal} onChange={setPostal} placeholder="우편번호"/>
          <Field label="주소" value={address} onChange={setAddress} placeholder="기본 주소" wide/>
          <Field label="상세 주소" value={detail} onChange={setDetail} placeholder="동/호수 등 (선택)" wide/>
        </div>
        {message&&<div className="rounded-xl border border-destructive/20 bg-destructive/5 p-3 text-sm text-destructive">{message}</div>}
        {success&&<div className="flex gap-2 rounded-xl border border-primary/20 bg-primary/5 p-3 text-sm"><CheckCircle2 className="h-5 w-5 shrink-0 text-primary"/><span>{success}</span></div>}
        <button disabled={submitting} className="w-full rounded-xl bg-primary px-4 py-3 font-semibold text-primary-foreground disabled:opacity-50">{submitting?"주문 접수 중...":"QR 스티커 주문하기"}</button>
      </form>
    </section>

    <section className="rounded-3xl border bg-card p-6 sm:p-8">
      <div className="flex items-center gap-3"><Package className="h-5 w-5 text-primary"/><h2 className="text-lg font-bold">내 주문</h2></div>
      {loading?<p className="mt-5 text-sm text-muted-foreground">주문을 불러오는 중...</p>:!orders.length?<p className="mt-5 text-sm text-muted-foreground">아직 주문한 QR 스티커가 없습니다.</p>:<div className="mt-5 space-y-3">{orders.map(o=><div key={o.id} className="rounded-2xl border p-4"><div className="flex flex-wrap items-center justify-between gap-2"><div><p className="font-semibold">{o.order_number}</p><p className="mt-1 text-xs text-muted-foreground">{new Date(o.created_at).toLocaleString("ko-KR")} · QR {o.quantity}개</p></div><span className="rounded-full bg-muted px-3 py-1 text-xs font-medium">{statusLabels[o.status]??o.status}</span></div>{o.status==="delivered"&&<p className="mt-3 text-sm text-primary">배송이 완료되었습니다. 배송받은 QR을 스캔해 물건을 등록하세요.</p>}</div>)}</div>}
    </section>
  </div>
}

function Field({label,value,onChange,placeholder,inputMode,wide=false}:{label:string;value:string;onChange:(v:string)=>void;placeholder:string;inputMode?:"tel";wide?:boolean}){
  return <label className={wide?"sm:col-span-2":""}><span className="text-sm font-semibold">{label}</span><input value={value} onChange={e=>onChange(e.target.value)} placeholder={placeholder} inputMode={inputMode} className="mt-2 h-11 w-full rounded-xl border border-border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-primary/20"/></label>
}
