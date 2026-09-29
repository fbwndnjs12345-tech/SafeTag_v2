import { useEffect, useState } from "react"
import { Link, useLocation } from "wouter"
import { CheckCircle2, Loader2 } from "lucide-react"
import { supabase } from "@/lib/supabase"

export default function QrOrderSuccessPage(){
  const [,navigate]=useLocation()
  const [state,setState]=useState<"loading"|"success"|"error">("loading")
  const [message,setMessage]=useState("")
  useEffect(()=>{
    const run=async()=>{
      const p=new URLSearchParams(window.location.search)
      const paymentKey=p.get("paymentKey")??""
      const orderId=p.get("orderId")??""
      const amount=Number(p.get("amount")??"0")
      if(!paymentKey||!orderId||!Number.isInteger(amount)||amount<=0){setState("error");setMessage("결제 결과가 올바르지 않습니다.");return}
      const {data:{session}}=await supabase.auth.getSession()
      if(!session){navigate("/login?redirect=/qr-order/success"+window.location.search);return}
      const {data,error}=await supabase.functions.invoke("confirm-qr-payment",{body:{orderId,paymentKey,amount}})
      if(error){setState("error");setMessage("결제 승인에 실패했습니다. 결제 상태를 확인해주세요.");return}
      if((data as {ok?:boolean})?.ok){setState("success");return}
      setState("error");setMessage("결제 승인 결과를 확인하지 못했습니다.")
    }
    void run()
  },[navigate])
  if(state==="loading") return <Page><Loader2 className="h-8 w-8 animate-spin text-primary"/><h1 className="mt-4 text-xl font-bold">결제를 확인하고 있습니다</h1><p className="mt-2 text-sm text-muted-foreground">잠시만 기다려주세요.</p></Page>
  if(state==="error") return <Page><div className="flex h-14 w-14 items-center justify-center rounded-full bg-destructive/10 text-destructive"><span className="text-2xl">!</span></div><h1 className="mt-4 text-xl font-bold">결제를 확인하지 못했습니다</h1><p className="mt-2 max-w-md text-center text-sm text-muted-foreground">{message}</p><Link href="/qr-order" className="mt-6 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground">주문으로 돌아가기</Link></Page>
  return <Page><div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary"><CheckCircle2 className="h-8 w-8"/></div><h1 className="mt-4 text-xl font-bold">결제가 완료되었습니다</h1><p className="mt-2 text-sm text-muted-foreground">결제 확인 후 SafeTag QR 스티커 배송을 준비합니다.</p><Link href="/qr-order" className="mt-6 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground">내 주문 보기</Link></Page>
}
function Page({children}:{children:React.ReactNode}){return <div className="min-h-[70vh] flex flex-col items-center justify-center px-6 text-center">{children}</div>}
