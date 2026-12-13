import { useEffect, useState } from "react"
import { Link, useParams } from "wouter"
import { Download, RefreshCw, Copy, Mail, ChevronDown } from "lucide-react"
import AdminLayout from "@/components/admin/admin-layout"
import { supabase } from "@/lib/supabase"
import { useAdminPermissions } from "@/hooks/use-admin-permissions"
import { generateQrDataUrl, qrTokenToUrl, qrTokenToRegistrationUrl } from "@/lib/qr"

type Row={id:string;qr_token:string;serial_code?:string|null;product_variant?:string|null;status:string;product_type:"sticker"|"png";item_id:string|null;user_id:string|null;created_at:string;assigned_at:string|null;registered_at:string|null;asset_email_sent_at:string|null;item_name:string|null;user_email:string|null;user_name:string|null}
const labels:Record<string,string>={available:"미등록 재고",reserved:"예약",delivered:"배송됨",registered:"등록 완료",retired:"폐기"}
const productLabels:Record<string,string>={sticker:"QR 스티커",keyring:"QR 키링",luggage_tag:"러기지 태그",png:"PNG 파일"}
async function copyText(value:string){
 if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(value);return}
 const input=document.createElement("textarea");input.value=value;input.setAttribute("readonly","");input.style.position="fixed";input.style.opacity="0";document.body.appendChild(input);input.select();const copied=document.execCommand("copy");input.remove();if(!copied)throw new Error("클립보드를 사용할 수 없습니다. 링크를 직접 선택해 복사해주세요.")
}

export default function AdminQrStickerDetailPage(){
 const {id}=useParams<{id:string}>()
 const {hasPermission}=useAdminPermissions()
 const canManage=hasPermission("qr.manage")
 const [row,setRow]=useState<Row|null>(null),[qr,setQr]=useState(""),[loading,setLoading]=useState(true),[error,setError]=useState(""),[resetting,setResetting]=useState(false),[email,setEmail]=useState(""),[productType,setProductType]=useState<"sticker"|"png">("sticker"),[assigning,setAssigning]=useState(false),[sending,setSending]=useState(false),[message,setMessage]=useState("")
 const load=async()=>{setLoading(true);setError("");try{const {data,error}=await supabase.rpc("admin_get_qr_sticker",{p_id:id});if(error)throw error;const next=data as Row|null;setRow(next);if(next?.product_type)setProductType(next.product_type);if(!next)setError("QR 스티커를 찾을 수 없습니다.");}catch(loadError){setError(loadError instanceof Error?loadError.message:"QR 상세 정보를 불러오지 못했습니다.");}finally{setLoading(false);}}
 useEffect(()=>{void load()},[id])
 useEffect(()=>{if(!row)return;let live=true;(async()=>{try{const data=await generateQrDataUrl(row.qr_token,640,"basic");if(live)setQr(data)}catch(e){if(live)setError(e instanceof Error?e.message:"QR 생성에 실패했습니다.")}})();return()=>{live=false}},[row?.qr_token])
 const assignQr=async()=>{if(!canManage||!row||assigning||!email.trim())return;setAssigning(true);setError("");setMessage("");try{const {data,error}=await supabase.rpc("admin_assign_qr_sticker_for_sale",{p_id:row.id,p_email:email.trim(),p_product_type:productType});if(error)throw error;if(!data)throw new Error("QR 배정 결과를 확인하지 못했습니다.");setRow(data as Row);setMessage(`${productLabels[productType]}로 수동 배정했습니다.`);}catch(assignError){const message=assignError instanceof Error?assignError.message:"QR을 배정하지 못했습니다.";setError(message.includes("USER_NOT_FOUND")?"가입된 사용자를 찾을 수 없습니다.":message);}finally{setAssigning(false);}}
 const sendAssetEmail=async()=>{if(!canManage||!row||!qr||sending||!row.user_email)return;setSending(true);setError("");setMessage("");try{const {data,error}=await supabase.functions.invoke("send-qr-assets",{body:{stickerId:row.id,qrDataUrl:qr}});if(error)throw error;if(data?.error)throw new Error(String(data.error));if(data?.warning==="EMAIL_SENT_BUT_STATUS_UPDATE_FAILED"){setError("메일은 발송됐지만 발송 기록 저장에 실패했습니다. 중복 발송하지 말고 관리자에게 문의해주세요.");await load();return}setMessage(`${row.user_email}로 QR PNG와 등록 링크를 보냈습니다.`);await load()}catch(sendError){setError(sendError instanceof Error?sendError.message:"QR 자산 이메일을 발송하지 못했습니다.");}finally{setSending(false);}}
 const resetQr=async()=>{if(!canManage||!row||resetting)return;if(!window.confirm("이 QR의 토큰을 새로 발급할까요? 기존 QR은 더 이상 사용할 수 없습니다."))return;setResetting(true);setError("");try{const {data,error}=await supabase.rpc("admin_reset_qr_sticker",{p_id:row.id});if(error)throw error;if(!data)throw new Error("새 QR 토큰을 확인하지 못했습니다.");setRow({...row,...(data as Partial<Row>)});setQr("");setMessage("QR 토큰을 새로 발급했습니다. 기존 인쇄물은 폐기해야 합니다.");}catch(resetError){setError(resetError instanceof Error?resetError.message:"QR 토큰을 재발급하지 못했습니다.");}finally{setResetting(false);}}
 const download=()=>{if(!qr||!row)return;const a=document.createElement("a");a.href=qr;a.download=`safetag-qr-${row.serial_code??row.qr_token}.png`;document.body.appendChild(a);a.click();a.remove()}
 const copyLink=async(kind:"scan"|"register")=>{if(!row)return;try{await copyText(kind==="scan"?qrTokenToUrl(row.qr_token):qrTokenToRegistrationUrl(row.qr_token));setMessage(kind==="scan"?"스캔용 URL을 복사했습니다.":"소유자 등록용 URL을 복사했습니다.")}catch(e){setError(e instanceof Error?e.message:"링크 복사에 실패했습니다.")}}
 if(loading)return <AdminLayout><State text="QR 상세 정보를 불러오는 중..."/></AdminLayout>
 if(error&&!row)return <AdminLayout><div className="space-y-4"><Link href="/admin/qr-stickers" className="text-sm text-primary hover:underline">← QR 스티커 목록</Link><State text={error||"QR 스티커를 찾을 수 없습니다."}/></div></AdminLayout>
 if(!row)return <AdminLayout><State text="QR 스티커를 찾을 수 없습니다."/></AdminLayout>
 const scanUrl=qrTokenToUrl(row.qr_token),registerUrl=qrTokenToRegistrationUrl(row.qr_token)
 const field=(label:string,value:string)=><div className="min-w-0 rounded-xl bg-muted/30 p-3"><dt className="text-[11px] font-medium text-muted-foreground">{label}</dt><dd className="mt-1 break-all text-sm font-semibold">{value}</dd></div>
 return <AdminLayout><div className="space-y-6" style={{color:"#191F28"}}>
  <div className="flex flex-wrap items-end justify-between gap-3"><div><Link href="/admin/qr-stickers" className="text-sm text-primary hover:underline">← QR 스티커 목록</Link><h1 className="mt-3 text-2xl font-bold">QR 자산 상세</h1><p className="mt-1 text-sm text-muted-foreground">구매자 직접 스캔 등록을 기본 흐름으로 관리합니다.</p></div><span className="rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700">{labels[row.status]??row.status}</span></div>
  {error&&<div role="alert" className="rounded-xl border border-destructive/20 bg-destructive/5 p-4 text-sm">{error}</div>}
  {message&&<div role="status" className="rounded-xl border border-primary/20 bg-primary/5 p-4 text-sm">{message}</div>}
  <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(300px,390px)_minmax(0,1fr)]">
   <div className="space-y-4">
    <section className="rounded-2xl border border-border bg-card p-5">
     <div className="flex min-h-[300px] items-center justify-center">{qr?<img src={qr} alt="SafeTag QR 코드" className="h-72 w-72 max-w-full rounded-xl border bg-white p-2" loading="lazy" onError={(event) => { event.currentTarget.style.visibility = "hidden"; }}/>:<div className="text-sm text-muted-foreground">QR 생성 중...</div>}</div>
     <button type="button" onClick={download} disabled={!qr} className="mt-3 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg border px-3 text-sm font-semibold disabled:opacity-40"><Download className="h-4 w-4"/>PNG 저장</button>
     <div className="mt-5 space-y-3 border-t pt-4">
      <h2 className="text-sm font-semibold">공유 링크</h2>
      <LinkField label="스캔용 URL" value={scanUrl} onCopy={()=>void copyLink("scan")}/>
      <LinkField label="소유자 등록용 URL" value={registerUrl} onCopy={()=>void copyLink("register")}/>
     </div>
    </section>
    {canManage&&row.status==="delivered"&&row.user_email&&<button type="button" disabled={sending} onClick={()=>void sendAssetEmail()} className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50"><Mail className="h-4 w-4"/>{sending?"메일 발송 중...":"QR PNG + 등록 링크 이메일 재발송"}</button>}
    {canManage&&<details className="rounded-2xl border border-border bg-card"><summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4"><div><p className="text-sm font-semibold">수동 배정 · 관리자 보조 기능</p><p className="mt-1 text-xs text-muted-foreground">구매자 직접 스캔 등록이 어려운 경우에만 사용</p></div><ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground"/></summary><div className="space-y-3 border-t p-4"><label className="block text-xs font-semibold">상품 유형</label><select value={productType} onChange={e=>setProductType(e.target.value as "sticker"|"png")} className="h-10 w-full rounded-lg border bg-background px-3 text-sm"><option value="sticker">실물 스티커</option><option value="png">PNG 파일</option></select><label className="block text-xs font-semibold">구매자 계정 이메일</label><input value={email} onChange={e=>setEmail(e.target.value)} placeholder="buyer@example.com" type="email" className="h-10 w-full rounded-lg border bg-background px-3 text-sm"/><button type="button" disabled={assigning||!email.trim()} onClick={()=>void assignQr()} className="h-10 w-full rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground disabled:opacity-50">{assigning?"배정 처리 중...":"구매자 계정에 수동 배정"}</button></div></details>}
    {canManage&&<button type="button" disabled={resetting} onClick={()=>void resetQr()} className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-semibold hover:bg-muted disabled:opacity-50"><RefreshCw className={"h-4 w-4"+(resetting?" animate-spin":"")}/>{resetting?"QR 재발급 중...":"QR 코드 리셋"}</button>}
   </div>
   <section className="min-w-0 rounded-2xl border border-border bg-card p-5">
    <h2 className="text-lg font-bold">기본 정보</h2>
    <div className="mt-5 space-y-5">
     <section><div className="mb-3 flex items-center gap-2"><span className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-50 text-xs font-bold text-blue-700">1</span><h3 className="text-sm font-bold">태그 식별 정보</h3></div><dl className="grid gap-2 sm:grid-cols-2">{field("시리얼 코드",row.serial_code??"등록된 시리얼 없음")}{field("토큰",row.qr_token)}{field("상태",labels[row.status]??row.status)}{field("유형",productLabels[row.product_variant??row.product_type]??row.product_type)}</dl></section>
     <section className="border-t pt-5"><div className="mb-3 flex items-center gap-2"><span className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-50 text-xs font-bold text-blue-700">2</span><h3 className="text-sm font-bold">소유자 및 이력</h3></div><dl className="grid gap-2 sm:grid-cols-2">{field("연결 물품",row.item_name??"없음")}{field("소유자 이메일",row.user_email??"없음")}{field("생성일",fmt(row.created_at))}{field("등록일",row.registered_at?fmt(row.registered_at):"미등록")}{field("물품 ID",row.item_id??"없음")}{field("소유자 이름",row.user_name??"없음")}{field("배정일",row.assigned_at?fmt(row.assigned_at):"없음")}{field("자산 메일 발송일",row.asset_email_sent_at?fmt(row.asset_email_sent_at):"미발송")}</dl></section>
    </div>
   </section>
  </div>
 </div></AdminLayout>
}
function LinkField({label,value,onCopy}:{label:string;value:string;onCopy:()=>void}){return <div className="min-w-0"><label className="mb-1.5 block text-[11px] font-semibold text-muted-foreground">{label}</label><div className="flex min-w-0 gap-2"><input readOnly value={value} onFocus={e=>e.currentTarget.select()} className="h-10 min-w-0 flex-1 rounded-lg border bg-muted/20 px-3 font-mono text-[11px]"/><button type="button" onClick={onCopy} className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold hover:bg-muted"><Copy className="h-3.5 w-3.5"/>복사</button></div></div>}
function State({text}:{text:string}){return <div className="flex min-h-40 items-center justify-center rounded-2xl border border-border bg-card p-8 text-sm text-muted-foreground">{text}</div>}
function fmt(v:string){return new Date(v).toLocaleString("ko-KR")}
