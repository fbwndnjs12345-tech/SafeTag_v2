import { useEffect, useState } from "react"
import { Link, useParams } from "wouter"
import { Download, RefreshCw, Copy, Mail } from "lucide-react"
import AdminLayout from "@/components/admin/admin-layout"
import { supabase } from "@/lib/supabase"
import { useAdminPermissions } from "@/hooks/use-admin-permissions"
import { generateQrDataUrl, qrTokenToUrl, qrTokenToRegistrationUrl } from "@/lib/qr"

type Row={id:string;qr_token:string;serial_code:string;status:string;product_type:"sticker"|"png"|"keyring"|"luggage"|"b2b";item_id:string|null;user_id:string|null;organization_id:string|null;organization_item_id:string|null;organization_name:string|null;created_at:string;assigned_at:string|null;registered_at:string|null;asset_email_sent_at:string|null;item_name:string|null;user_email:string|null;user_name:string|null}
const labels:Record<string,string>={available:"미판매",reserved:"예약",delivered:"배송됨",registered:"등록됨",retired:"폐기"}
const productLabels:Record<string,string>={sticker:"방수 스티커",png:"PNG 파일",keyring:"QR 키링",luggage:"러기지 태그",b2b:"기업·학교 B2B"}
async function copyText(value:string){
 if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(value);return}
 const input=document.createElement("textarea");input.value=value;input.setAttribute("readonly","");input.style.position="fixed";input.style.opacity="0";document.body.appendChild(input);input.select();const copied=document.execCommand("copy");input.remove();if(!copied)throw new Error("클립보드를 사용할 수 없습니다. 링크를 직접 선택해 복사해주세요.")
}

export default function AdminQrStickerDetailPage(){
 const {id}=useParams<{id:string}>()
 const {hasPermission}=useAdminPermissions()
 const canManage=hasPermission("qr.manage")
 const [row,setRow]=useState<Row|null>(null),[qr,setQr]=useState(""),[loading,setLoading]=useState(true),[error,setError]=useState(""),[resetting,setResetting]=useState(false),[email,setEmail]=useState(""),[productType,setProductType]=useState<"sticker"|"png">("sticker"),[assigning,setAssigning]=useState(false),[sending,setSending]=useState(false),[message,setMessage]=useState("")
 const load=async()=>{setLoading(true);setError("");const {data,error}=await supabase.rpc("admin_get_qr_sticker",{p_id:id});if(error)setError(error.message);else{const next=data as Row|null;setRow(next);if(next?.product_type==="sticker"||next?.product_type==="png")setProductType(next.product_type)}setLoading(false)}
 useEffect(()=>{void load()},[id])
 useEffect(()=>{if(!row)return;let live=true;(async()=>{try{const data=await generateQrDataUrl(row.qr_token,640,"basic");if(live)setQr(data)}catch(e){if(live)setError(e instanceof Error?e.message:"QR 생성에 실패했습니다.")}})();return()=>{live=false}},[row?.qr_token])
 const assignQr=async()=>{if(!canManage||!row||assigning||!email.trim())return;setAssigning(true);setError("");setMessage("");const {data,error}=await supabase.rpc("admin_assign_qr_sticker_for_sale",{p_id:row.id,p_email:email.trim(),p_product_type:productType});setAssigning(false);if(error){setError(error.message.includes("USER_NOT_FOUND")?"가입된 사용자를 찾을 수 없습니다.":error.message);return}setRow(data as Row);setMessage(`${productLabels[productType]}로 판매 처리되었습니다.`)}
 const sendAssetEmail=async()=>{if(!canManage||!row||!qr||sending||!row.user_email)return;setSending(true);setError("");setMessage("");const {data,error}=await supabase.functions.invoke("send-qr-assets",{body:{stickerId:row.id,qrDataUrl:qr}});setSending(false);if(error){setError(error.message);return}if(data?.error){setError(String(data.error));return}if(data?.warning==="EMAIL_SENT_BUT_STATUS_UPDATE_FAILED"){setError("메일은 발송됐지만 발송 기록 저장에 실패했습니다. 중복 발송하지 말고 관리자에게 문의해주세요.");await load();return}setMessage(`${row.user_email}로 QR PNG와 등록 링크를 보냈습니다.`);await load()}
 const resetQr=async()=>{if(!canManage||!row||resetting)return;if(!window.confirm("이 QR의 토큰을 새로 발급할까요? 기존 QR은 더 이상 사용할 수 없습니다."))return;setResetting(true);setError("");const {data,error}=await supabase.rpc("admin_reset_qr_sticker",{p_id:row.id});setResetting(false);if(error){setError(error.message);return}setRow({...row,...(data as Partial<Row>)});setQr("");setMessage("QR 토큰을 새로 발급했습니다. 기존 인쇄물은 폐기해야 합니다.")}
 const download=()=>{if(!qr||!row)return;const a=document.createElement("a");a.href=qr;a.download=`safetag-qr-${row.qr_token}.png`;document.body.appendChild(a);a.click();a.remove()}
 const copyTokenLink=async()=>{if(!row)return;try{await copyText(qrTokenToUrl(row.qr_token));setMessage("QR 스캔 링크를 복사했습니다.")}catch(e){setError(e instanceof Error?e.message:"QR 링크 복사에 실패했습니다.")}}
 const copyRegistrationLink=async()=>{if(!row)return;try{await copyText(qrTokenToRegistrationUrl(row.qr_token));setMessage("물건 등록 링크를 복사했습니다.")}catch(e){setError(e instanceof Error?e.message:"등록 링크 복사에 실패했습니다.")}}
 if(loading)return <AdminLayout><State text="QR 상세 정보를 불러오는 중..."/></AdminLayout>
 if(error||!row)return <AdminLayout><div className="space-y-4" style={{display:"flex",flexDirection:"column",gap:"20px",color:"#191F28"}}><Link href="/admin/qr-stickers" className="text-sm text-primary hover:underline">← QR 스티커 목록</Link><State text={error||"QR 스티커를 찾을 수 없습니다."}/></div></AdminLayout>
 return <AdminLayout><div className="space-y-6" style={{display:"flex",flexDirection:"column",gap:"20px",color:"#191F28"}}>
  <div><Link href="/admin/qr-stickers" className="text-sm text-primary hover:underline">← QR 스티커 목록</Link><h1 className="mt-3 text-2xl font-bold">QR 자산 상세</h1><p className="mt-1 text-sm text-muted-foreground">판매된 QR을 구매자 계정에 배정하고 PNG 파일과 등록 링크를 발송합니다.</p></div>
  {error&&<div className="rounded-xl border border-destructive/20 bg-destructive/5 p-4 text-sm" style={{borderRadius:"14px",border:"1px solid #E5E8EB",padding:"16px"}}>{error}</div>}
  {message&&<div className="rounded-xl border border-primary/20 bg-primary/5 p-4 text-sm" style={{borderRadius:"14px",border:"1px solid #3182F6",padding:"16px",backgroundColor:"#3182F6",color:"#FFFFFF"}}>{message}</div>}
  <div className="grid gap-5 lg:grid-cols-[380px_1fr]" style={{padding:"20px"}}>
   <section className="rounded-2xl border border-border bg-card p-6" style={{borderRadius:"20px",backgroundColor:"#FFFFFF",border:"1px solid #E5E8EB"}}>
    <div className="flex min-h-[340px] items-center justify-center">{qr?<img src={qr} alt="SafeTag QR 코드" className="h-80 w-80 max-w-full rounded-xl border bg-white p-2"/>:<div className="text-sm text-muted-foreground">QR 생성 중...</div>}</div>
    <div className="mt-4 grid grid-cols-2 gap-2"><button type="button" onClick={download} disabled={!qr} className="inline-flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium disabled:opacity-40" style={{borderRadius:"14px",border:"1px solid #E5E8EB",backgroundColor:"#FFFFFF",color:"#191F28"}}><Download className="h-4 w-4"/>PNG 저장</button><button type="button" onClick={()=>void copyTokenLink()} className="inline-flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium"><Copy className="h-4 w-4"/>QR 스캔 링크 복사</button></div>
    <div className="mt-3 rounded-xl border border-border p-3" style={{borderRadius:"14px",border:"1px solid #E5E8EB"}}><p className="text-[11px] text-muted-foreground">QR 토큰 링크 · 스캔용</p><p className="mt-1 break-all font-mono text-xs">{qrTokenToUrl(row.qr_token)}</p><button type="button" onClick={()=>void copyTokenLink()} className="mt-2 inline-flex min-h-9 items-center gap-2 rounded-lg border px-3 text-xs font-medium"><Copy className="h-3.5 w-3.5"/>QR 링크 복사</button></div>
    <p className="mt-4 break-all text-center font-mono text-xs text-muted-foreground">토큰: {row.qr_token}</p>
    <div className="mt-5 rounded-xl border border-border p-4 space-y-3" style={{display:"flex",flexDirection:"column",gap:"20px",color:"#191F28",borderRadius:"14px",border:"1px solid #E5E8EB",padding:"16px"}}>
      <p className="text-sm font-semibold">판매 처리</p>{!canManage&&<p className="text-xs text-muted-foreground">QR 관리 권한이 없어 조회만 가능합니다.</p>}
      <select value={productType} disabled={!canManage} onChange={e=>setProductType(e.target.value as "sticker"|"png")} className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"><option value="sticker">실물 스티커</option><option value="png">PNG 파일</option></select>
      <input value={email} disabled={!canManage} onChange={e=>setEmail(e.target.value)} placeholder="구매자 SafeTag 계정 이메일" type="email" className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"/>
      <button type="button" disabled={!canManage||assigning||!email.trim()} onClick={()=>void assignQr()} className="w-full rounded-lg bg-primary px-3 py-2.5 text-sm font-medium text-primary-foreground disabled:opacity-50">{assigning?"처리 중...":"구매자에게 QR 배정"}</button>
      <p className="text-[11px] leading-5 text-muted-foreground">스마트스토어 주문 확인 후 이 화면에서 구매자 계정 이메일과 상품 유형을 지정합니다. PNG는 이메일로 발송하고, 실물 스티커는 별도로 배송합니다.</p>
    </div>
    {canManage&&row.status==="delivered"&&row.user_email&&<button type="button" disabled={sending} onClick={()=>void sendAssetEmail()} className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground disabled:opacity-50"><Mail className="h-4 w-4"/>{sending?"메일 발송 중...":"QR PNG + 등록 링크 이메일 재발송"}</button>}
    {canManage&&<button type="button" disabled={resetting} onClick={()=>void resetQr()} className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-medium hover:bg-muted disabled:opacity-50"><RefreshCw className={"h-4 w-4"+(resetting?" animate-spin":"")}/>{resetting?"QR 재발급 중...":"QR 코드 리셋"}</button>}
   </section>
   <section className="rounded-2xl border border-border bg-card p-6" style={{borderRadius:"20px",backgroundColor:"#FFFFFF",border:"1px solid #E5E8EB"}}><h2 className="text-lg font-semibold">기본 정보</h2><dl className="mt-5 divide-y divide-border">{[["시리얼 번호",row.serial_code],["QR 토큰",row.qr_token],["상태",labels[row.status]??row.status],["상품 유형",productLabels[row.product_type]??row.product_type],["배정 조직",row.organization_name??"미배정"],["연결된 물품",row.item_name??"없음"],["물품 ID",row.item_id??"없음"],["사용자",row.user_email??"없음"],["사용자 이름",row.user_name??"없음"],["QR 생성일",fmt(row.created_at)],["할당일",row.assigned_at?fmt(row.assigned_at):"없음"],["등록일",row.registered_at?fmt(row.registered_at):"없음"],["자산 메일",row.asset_email_sent_at?fmt(row.asset_email_sent_at):"미발송"]].map(([k,v])=><div key={k} className="grid grid-cols-[110px_1fr] gap-4 py-3 text-sm" style={{padding:"16px"}}><dt className="text-muted-foreground">{k}</dt><dd className="break-all font-medium">{v}</dd></div>)}</dl><div className="mt-5 rounded-xl bg-muted/40 p-4" style={{borderRadius:"14px",padding:"16px"}}><div className="flex items-center justify-between gap-3"><p className="text-xs font-semibold">물건 등록 링크 · 소유자 등록용</p><button type="button" onClick={()=>void copyRegistrationLink()} className="inline-flex min-h-9 shrink-0 items-center gap-2 rounded-lg border bg-background px-3 text-xs font-medium"><Copy className="h-3.5 w-3.5"/>복사</button></div><p className="mt-2 break-all font-mono text-xs">{qrTokenToRegistrationUrl(row.qr_token)}</p></div></section>
  </div>
 </div></AdminLayout>
}
function State({text}:{text:string}){return <div className="flex min-h-40 items-center justify-center rounded-2xl border border-border bg-card p-8 text-sm text-muted-foreground" style={{borderRadius:"20px",backgroundColor:"#FFFFFF",border:"1px solid #E5E8EB"}}>{text}</div>}
function fmt(v:string){return new Date(v).toLocaleString("ko-KR")}
