import { useEffect, useState } from "react"
import { Link } from "wouter"
import { Check, ChevronRight, Minus, Package, Plus, ShieldCheck, Truck, X } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/hooks/use-auth"
import DashboardLayout from "@/components/layout/dashboard-layout"

declare global { interface Window { daum?: { Postcode: new (options:{oncomplete:(data:{zonecode:string;roadAddress:string;jibunAddress:string})=>void})=>{open:()=>void} } } }

type Order={id:string;order_number:string;quantity:number;status:string;created_at:string;paid_at:string|null;shipped_at:string|null;delivered_at:string|null}
const statusLabels:Record<string,string>={pending:"주문 접수",paid:"결제 확인",preparing:"상품 준비",shipped:"배송 중",delivered:"배송 완료",cancelled:"주문 취소"}
const UNIT_PRICE=5000, SHIPPING=3000

export default function QrOrderPage(){
 const {user}=useAuth()
 const [quantity,setQuantity]=useState(1),[name,setName]=useState(""),[phone,setPhone]=useState(""),[postal,setPostal]=useState(""),[address,setAddress]=useState(""),[detail,setDetail]=useState("")
 const [addressOpen,setAddressOpen]=useState(false),[orders,setOrders]=useState<Order[]>([]),[loading,setLoading]=useState(true),[submitting,setSubmitting]=useState(false),[message,setMessage]=useState("")
 const subtotal=quantity*UNIT_PRICE,total=subtotal+SHIPPING
 useEffect(()=>{if(user)void loadOrders()},[user])
 useEffect(()=>{if(!document.getElementById("daum-postcode-script")){const s=document.createElement("script");s.id="daum-postcode-script";s.src="https://t1.daumcdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js";s.async=true;document.body.appendChild(s)}},[])
 const loadOrders=async()=>{setLoading(true);const {data}=await supabase.rpc("list_my_qr_orders");if(!data){}else setOrders((data??[]) as Order[]);setLoading(false)}
 const submit=async(e:React.FormEvent)=>{e.preventDefault();setMessage("");if(!name.trim()||!phone.trim()||!postal.trim()||!address.trim()){setMessage("받는 분과 배송지를 먼저 입력해주세요.");setAddressOpen(true);return}setSubmitting(true);const {data,error}=await supabase.rpc("create_qr_order",{p_quantity:quantity,p_recipient_name:name,p_recipient_phone:phone,p_postal_code:postal,p_address:address,p_address_detail:detail||null});setSubmitting(false);if(error){const map:Record<string,string>={INSUFFICIENT_QR_STOCK:"현재 구매 가능한 QR 스티커 재고가 부족합니다.",DELIVERY_INFO_REQUIRED:"배송 정보를 모두 입력해주세요.",INVALID_QUANTITY:"수량을 확인해주세요."};setMessage(map[error.message]??"주문을 생성하지 못했습니다. 잠시 후 다시 시도해주세요.");return}const order=data as {id:string};window.location.assign("/qr-order/checkout?orderId="+encodeURIComponent(order.id))}
 return <DashboardLayout>
  <div className="space-y-6">
   <div>
    <div className="flex items-center gap-2 text-xs font-semibold text-primary"><Package className="h-4 w-4"/>SafeTag Store</div>
    <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">QR 스티커 구매</h1>
    <p className="mt-1 text-sm text-muted-foreground">물건에 부착하고, 발견자가 QR을 스캔하면 안전하게 연락할 수 있습니다.</p>
   </div>

   <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
    <div className="space-y-5">
     <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
      <div className="flex flex-col gap-5 sm:flex-row">
       <div className="flex h-32 w-32 shrink-0 items-center justify-center rounded-2xl bg-muted/50 sm:h-36 sm:w-36">
        <div className="rounded-xl border-4 border-foreground bg-background p-3 shadow-sm">
         <div className="grid grid-cols-7 gap-1">{Array.from({length:49}).map((_,i)=><span key={i} className={qrCell(i)?"h-2.5 w-2.5 rounded-[2px] bg-foreground":"h-2.5 w-2.5"}/>)}</div>
        </div>
       </div>
       <div className="min-w-0 flex-1">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
         <div><h2 className="text-lg font-bold">SafeTag QR 스티커 1매</h2><p className="mt-1 text-sm text-muted-foreground">실물 스티커 · 개별 QR 토큰</p></div>
         <p className="text-lg font-bold">{UNIT_PRICE.toLocaleString("ko-KR")}원</p>
        </div>
        <div className="mt-5 flex items-center gap-3">
         <span className="text-sm font-medium text-muted-foreground">수량</span>
         <div className="flex items-center rounded-xl border border-border bg-background">
          <button type="button" aria-label="수량 줄이기" onClick={()=>setQuantity(q=>Math.max(1,q-1))} className="flex h-10 w-10 items-center justify-center hover:bg-muted"><Minus className="h-4 w-4"/></button>
          <span className="w-10 text-center text-sm font-semibold">{quantity}</span>
          <button type="button" aria-label="수량 늘리기" onClick={()=>setQuantity(q=>Math.min(20,q+1))} className="flex h-10 w-10 items-center justify-center hover:bg-muted"><Plus className="h-4 w-4"/></button>
         </div>
         <span className="text-xs text-muted-foreground">최대 20매</span>
        </div>
       </div>
      </div>
      <div className="mt-6 grid gap-3 sm:grid-cols-3">
       <Info title="배송" text="3,000원"/><Info title="등록" text="배송 완료 후 바로 등록"/><Info title="보안" text="개별 QR 토큰 발급"/>
      </div>
     </section>

     <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
      <div className="flex items-center gap-2"><span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">1</span><div><h2 className="font-bold">배송 정보</h2><p className="text-xs text-muted-foreground">스티커를 받을 배송지를 입력해주세요.</p></div></div>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
       <Field label="받는 분" value={name} onChange={setName} placeholder="이름"/>
       <Field label="연락처" value={phone} onChange={setPhone} placeholder="010-0000-0000" inputMode="tel"/>
      </div>
      <button type="button" onClick={()=>setAddressOpen(true)} className="mt-4 flex w-full items-center justify-between rounded-xl border border-border bg-background p-4 text-left hover:bg-muted/40">
       <span><span className="block text-xs text-muted-foreground">{postal?"우편번호 "+postal:"배송지"}</span><span className="mt-1 block truncate text-sm font-semibold">{address||"주소를 검색해주세요"}</span></span><ChevronRight className="h-4 w-4 text-muted-foreground"/>
      </button>
      {address&&<label className="mt-3 block"><span className="text-sm font-semibold">상세 주소</span><input value={detail} onChange={e=>setDetail(e.target.value)} placeholder="동·호수, 건물명 등" className="mt-2 h-11 w-full rounded-xl border border-border bg-background px-4 text-sm outline-none focus:ring-2 focus:ring-primary/20"/></label>}
     </section>

     <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
      <div className="flex items-center gap-2"><span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">2</span><div><h2 className="font-bold">안내</h2><p className="text-xs text-muted-foreground">주문 및 QR 등록 과정을 확인해주세요.</p></div></div>
      <div className="mt-5 grid gap-3 sm:grid-cols-3"><Feature icon={ShieldCheck} title="개별 QR 보안" text="스티커마다 고유 QR 토큰이 발급됩니다."/><Feature icon={Truck} title="배송 추적" text="주문부터 배송 완료까지 상태를 확인합니다."/><Feature icon={Package} title="바로 등록" text="배송받은 QR을 스캔해 물품을 등록합니다."/></div>
     </section>

     {message&&<div className="rounded-xl border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive">{message}</div>}
    </div>

    <aside className="h-fit lg:sticky lg:top-24">
     <form onSubmit={submit} className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
      <div className="flex items-center gap-2"><span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">3</span><h2 className="font-bold">주문 요약</h2></div>
      <div className="mt-5 space-y-3 text-sm"><Row label={`QR 스티커 ${quantity}매`} value={subtotal}/><Row label="배송비" value={SHIPPING}/><div className="border-t border-border pt-4"><Row label="총 결제 금액" value={total} bold/></div></div>
      <button disabled={submitting} className="mt-6 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50">{submitting?"주문 생성 중...":"결제하고 주문하기"}<ChevronRight className="h-4 w-4"/></button>
      <p className="mt-3 text-center text-[11px] leading-5 text-muted-foreground">결제 단계에서 결제수단을 선택할 수 있습니다.</p>
     </form>
    </aside>
   </div>

   <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
    <div className="flex items-end justify-between gap-3"><div><p className="text-xs font-semibold text-primary">MY ORDERS</p><h2 className="mt-1 text-xl font-bold">주문 내역</h2></div><span className="text-xs text-muted-foreground">최근 50건</span></div>
    {loading?<p className="mt-6 text-sm text-muted-foreground">주문을 불러오는 중...</p>:!orders.length?<div className="mt-5 rounded-xl border border-dashed p-10 text-center"><Package className="mx-auto h-8 w-8 text-muted-foreground"/><p className="mt-3 text-sm font-medium">아직 주문 내역이 없습니다.</p></div>:<div className="mt-5 divide-y rounded-xl border border-border">{orders.map(o=><div key={o.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="font-semibold">{o.order_number}</p><p className="mt-1 text-xs text-muted-foreground">{new Date(o.created_at).toLocaleString("ko-KR")} · QR {o.quantity}개</p></div><span className="w-fit rounded-full bg-muted px-3 py-1.5 text-xs font-semibold">{statusLabels[o.status]??o.status}</span></div>)}</div>}
   </section>
  </div>
  {addressOpen&&<AddressModal onClose={()=>setAddressOpen(false)} onSelect={d=>{setPostal(d.zonecode);setAddress(d.roadAddress||d.jibunAddress);setDetail("");setAddressOpen(false)}}/>}
 </DashboardLayout>
}
function qrCell(i:number){const x=i%7,y=Math.floor(i/7);return (x<2&&y<2)||(x>4&&y<2)||(x<2&&y>4)||((x*13+y*7)%5<2)}
function Info({title,text}:{title:string;text:string}){return <div className="rounded-xl border border-border bg-muted/30 p-3"><p className="text-xs font-medium text-muted-foreground">{title}</p><p className="mt-1 text-sm font-semibold">{text}</p></div>}
function Feature({icon:Icon,title,text}:{icon:typeof ShieldCheck;title:string;text:string}){return <div className="rounded-2xl border bg-background p-5"><Icon className="h-5 w-5 text-primary"/><h3 className="mt-4 font-semibold">{title}</h3><p className="mt-1 text-sm leading-6 text-muted-foreground">{text}</p></div>}
function Row({label,value,bold=false}:{label:string;value:number;bold?:boolean}){return <div className={bold?"flex items-center justify-between text-base font-bold":"flex items-center justify-between"}><span className={bold?"":"text-muted-foreground"}>{label}</span><span>{value.toLocaleString("ko-KR")}원</span></div>}
function Field({label,value,onChange,placeholder,inputMode}:{label:string;value:string;onChange:(v:string)=>void;placeholder:string;inputMode?:"tel"}){return <label><span className="text-sm font-semibold">{label}</span><input value={value} onChange={e=>onChange(e.target.value)} placeholder={placeholder} inputMode={inputMode} className="mt-2 h-12 w-full rounded-xl border bg-background px-4 text-sm outline-none focus:ring-2 focus:ring-primary/20"/></label>}
function AddressModal({onClose,onSelect}:{onClose:()=>void;onSelect:(d:{zonecode:string;roadAddress:string;jibunAddress:string})=>void}){const [ready,setReady]=useState(!!window.daum);useEffect(()=>{if(window.daum){setReady(true);return}const timer=window.setInterval(()=>{if(window.daum){setReady(true);window.clearInterval(timer)}},200);return()=>window.clearInterval(timer)},[]);const open=()=>{if(window.daum)new window.daum.Postcode({oncomplete:onSelect}).open()};useEffect(()=>{if(ready)open()},[ready]);return <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-6"><div className="w-full max-w-xl rounded-t-3xl bg-background shadow-2xl sm:rounded-3xl"><div className="flex items-center justify-between border-b px-5 py-4"><div><h2 className="font-bold">배송지 주소 검색</h2><p className="mt-1 text-xs text-muted-foreground">도로명 주소를 검색하고 선택하세요.</p></div><button type="button" onClick={onClose} className="rounded-xl p-2 hover:bg-muted" aria-label="닫기"><X className="h-5 w-5"/></button></div><div className="p-5"><button type="button" onClick={open} disabled={!ready} className="w-full rounded-2xl bg-primary px-4 py-3 font-semibold text-primary-foreground disabled:opacity-50">{ready?"주소 검색 열기":"주소 검색 준비 중..."}</button></div></div></div>}
