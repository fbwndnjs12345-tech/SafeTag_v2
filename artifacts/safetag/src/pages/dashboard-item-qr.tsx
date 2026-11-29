import { useState,useEffect,useRef,type CSSProperties } from "react"
import { useParams,useSearch,Link } from "wouter"
import { ArrowLeft,Copy,Download,Eye,EyeOff,FileText,ImageDown,Package,Share2 } from "lucide-react"
import { useItem,useSetQrActive } from "@/hooks/use-items"
import { generateQrDataUrl,downloadQrPng,downloadQrPdf,qrTokenToUrl } from "@/lib/qr"
import { ITEM_CATEGORIES } from "@/constants"

const colors={page:"#F2F4F6",white:"#FFFFFF",ink:"#191F28",blue:"#3182F6",muted:"#6B7684",subtle:"#6B7684",line:"#E5E8EB",red:"#F04452",green:"#00B06B"}
const reset:CSSProperties={border:0,cursor:"pointer",fontFamily:"inherit"}
export default function ItemQrPage(){
 const {id:routeId}=useParams<{id:string}>();const search=useSearch();const id=routeId??new URLSearchParams(search).get("item")??undefined
 const {data:item,isLoading,isError}=useItem(id);const setActive=useSetQrActive()
 const [qrDataUrl,setQrDataUrl]=useState<string|null>(null);const [downloading,setDownloading]=useState<string|null>(null);const [revealToken,setRevealToken]=useState(false);const [copied,setCopied]=useState(false);const [shareMessage,setShareMessage]=useState("");const toastTimerRef=useRef<ReturnType<typeof setTimeout>|null>(null)
 useEffect(()=>()=>{if(toastTimerRef.current)clearTimeout(toastTimerRef.current)},[])
 const showToast=(message:string)=>{setShareMessage(message);if(toastTimerRef.current)clearTimeout(toastTimerRef.current);toastTimerRef.current=setTimeout(()=>setShareMessage(""),1800)}
 useEffect(()=>{if(!item)return;let cancelled=false;generateQrDataUrl(item.qrToken,720,item.qrDesign).then(url=>{if(!cancelled)setQrDataUrl(url)}).catch(()=>{if(!cancelled)setQrDataUrl(null)});return()=>{cancelled=true}},[item?.qrToken,item?.qrDesign])
 const backHref="/items"
 const handleDownload=async(kind:"png"|"png-hd"|"pdf")=>{if(!item)return;setDownloading(kind);try{if(kind==="png")await downloadQrPng(item.qrToken,item.name,false,item.qrDesign);else if(kind==="png-hd")await downloadQrPng(item.qrToken,item.name,true,item.qrDesign);else await downloadQrPdf(item.qrToken,item.name,item.qrDesign);showToast("QR 파일을 저장했습니다.")}catch(error){console.error("QR download failed",error);showToast("QR 파일을 저장하지 못했습니다. 다시 시도해주세요.")}finally{setDownloading(null)}}
 const copyLink=async()=>{if(!item)return;const url=qrTokenToUrl(item.qrToken);try{await navigator.clipboard.writeText(url);setCopied(true);showToast("QR 링크를 복사했어요.");window.setTimeout(()=>setCopied(false),1800)}catch{showToast("링크 복사에 실패했습니다. 브라우저 권한을 확인해주세요.")}}
 const shareLink=async()=>{if(!item)return;const url=qrTokenToUrl(item.qrToken);if(navigator.share){try{await navigator.share({title:"SafeTag · "+item.name,text:"이 QR을 스캔하면 SafeTag에서 소유자에게 연락할 수 있습니다.",url})}catch(error){if(error instanceof Error&&error.name!=="AbortError")showToast("공유를 완료하지 못했습니다.")}}else await copyLink()}
 const buttonStyle=(primary:boolean):CSSProperties=>({...reset,flex:1,minWidth:0,height:52,borderRadius:16,backgroundColor:primary?colors.blue:colors.white,color:primary?colors.white:colors.ink,fontSize:13.5,fontWeight:700,display:"flex",alignItems:"center",justifyContent:"center",gap:7,border:primary?0:"1px solid "+colors.line,boxShadow:primary?"none":"0 1px 2px rgba(0,0,0,.025)"})
 if(isLoading)return <main style={{minHeight:"100dvh",backgroundColor:colors.page,padding:20,color:colors.muted,fontFamily:"Pretendard Variable, Pretendard, sans-serif"}}>QR 태그 정보를 불러오는 중...</main>
 if(isError||!item)return <main style={{minHeight:"100dvh",backgroundColor:colors.page,padding:20,fontFamily:"Pretendard Variable, Pretendard, sans-serif"}}><p style={{fontSize:14,color:colors.red}}>물건을 찾을 수 없거나 접근 권한이 없습니다.</p><Link href={backHref} style={{color:colors.blue,fontSize:13}}>내 소지품으로 돌아가기</Link></main>
 const category=ITEM_CATEGORIES.find(entry=>entry.value===item.category)?.label??item.category
 const lost=item.status==="lost"
 return <div style={{minHeight:"100dvh",backgroundColor:colors.page,color:colors.ink,fontFamily:"Pretendard Variable, Pretendard, Inter, sans-serif",WebkitFontSmoothing:"antialiased",paddingBottom:"calc(36px + env(safe-area-inset-bottom))",boxSizing:"border-box"}}>
  <div style={{maxWidth:480,width:"100%",margin:"0 auto",padding:"0 20px",boxSizing:"border-box"}}>
   <header style={{height:56,display:"flex",alignItems:"center",gap:11}}><Link href={backHref} aria-label="뒤로가기" style={{width:36,height:36,borderRadius:12,backgroundColor:colors.white,color:colors.ink,display:"flex",alignItems:"center",justifyContent:"center",textDecoration:"none"}}><ArrowLeft size={19}/></Link><h1 style={{fontSize:18,fontWeight:800,margin:0}}>QR 태그 관리</h1></header>
   {!item.qrActive&&<div role="status" style={{marginTop:8,padding:12,borderRadius:13,backgroundColor:"#FFF6E8",color:"#9A6700",fontSize:12.5,lineHeight:1.5}}>QR 코드가 비활성화되어 있습니다. 다시 활성화해야 스캔으로 연결할 수 있습니다.</div>}
   <main style={{paddingTop:14}}>
    <section style={{backgroundColor:colors.white,borderRadius:24,padding:"22px 20px 20px",boxSizing:"border-box"}}>
     <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:10,marginBottom:18}}>
      <h2 style={{fontSize:22,fontWeight:800,color:colors.ink,letterSpacing:"-.03em",lineHeight:1.25,margin:0,overflowWrap:"anywhere"}}>{item.name}</h2>
      <span style={{display:"inline-flex",alignItems:"center",justifyContent:"center",flexShrink:0,height:28,padding:"0 11px",borderRadius:9999,backgroundColor:lost?"#FFF0F1":"#E8F8F0",color:lost?colors.red:colors.green,fontSize:12,fontWeight:800}}>{lost?"분실 중":"보호 중"}</span>
     </div>
     <div style={{width:"100%",maxWidth:280,aspectRatio:"1 / 1",margin:"0 auto",padding:20,borderRadius:20,border:"1px solid #E5E8EB",backgroundColor:colors.white,display:"flex",alignItems:"center",justifyContent:"center",boxSizing:"border-box",overflow:"hidden",opacity:item.qrActive?1:.32}}>
      {qrDataUrl?<img src={qrDataUrl} alt={item.name+" QR 코드"} style={{width:"100%",height:"100%",objectFit:"contain",display:"block"}}/>:<span style={{fontSize:12,color:colors.subtle}}>QR 생성 중...</span>}
     </div>
     <p style={{fontSize:13,color:colors.muted,lineHeight:1.5,textAlign:"center",margin:"16px 0 0"}}>QR 스캔 시 소유자에게 즉시 알림이 전송됩니다</p>
     <div style={{marginTop:14,padding:"10px 12px",borderRadius:12,backgroundColor:colors.page,display:"flex",alignItems:"center",justifyContent:"center",gap:7,fontSize:11.5,color:colors.subtle}}><Package size={14}/>{category}{item.color?" · "+item.color:""}</div>
    </section>
    <div style={{display:"flex",flexDirection:"row",gap:10,marginTop:16}}>
     <button type="button" disabled={!qrDataUrl||!!downloading} onClick={()=>void handleDownload("png-hd")} style={{...buttonStyle(true),opacity:!qrDataUrl||downloading ? .65 : 1}}><ImageDown size={16}/>{downloading==="png-hd"?"저장 중...":"QR 이미지 저장"}</button>
     <button type="button" onClick={()=>void copyLink()} style={buttonStyle(false)}><Copy size={16}/>{copied?"복사 완료":"링크 복사"}</button>
    </div>
    <div style={{display:"flex",flexDirection:"row",alignItems:"center",justifyContent:"center",flexWrap:"wrap",gap:18,marginTop:14}}>
     <button type="button" onClick={()=>void shareLink()} style={{...reset,backgroundColor:"transparent",color:colors.muted,fontSize:12,fontWeight:650,display:"inline-flex",alignItems:"center",gap:5}}><Share2 size={15}/>공유하기</button>
     <button type="button" disabled={!!downloading} onClick={()=>void handleDownload("png")} style={{...reset,backgroundColor:"transparent",color:colors.muted,fontSize:12,fontWeight:650,display:"inline-flex",alignItems:"center",gap:5}}><Download size={15}/>일반 PNG</button>
     <button type="button" disabled={!!downloading} onClick={()=>void handleDownload("pdf")} style={{...reset,backgroundColor:"transparent",color:colors.muted,fontSize:12,fontWeight:650,display:"inline-flex",alignItems:"center",gap:5}}><FileText size={15}/>인쇄용 PDF</button>
    </div>
    <section style={{backgroundColor:colors.white,borderRadius:20,padding:16,marginTop:12,boxSizing:"border-box"}}>
     <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12}}><div><strong style={{fontSize:14}}>QR 스티커 사용 상태</strong><p style={{fontSize:11.5,color:colors.subtle,margin:"4px 0 0"}}>{item.qrActive?"현재 스캔할 수 있습니다.":"현재 스캔할 수 없습니다."}</p></div><button type="button" role="switch" aria-checked={item.qrActive} disabled={setActive.isPending} onClick={()=>setActive.mutate({id:item.id,active:!item.qrActive})} style={{...reset,width:52,height:30,borderRadius:9999,padding:3,backgroundColor:item.qrActive?colors.blue:"#D8DDE3",display:"flex",alignItems:"center",justifyContent:item.qrActive?"flex-end":"flex-start"}}><span style={{width:24,height:24,borderRadius:9999,backgroundColor:colors.white,boxShadow:"0 1px 3px rgba(0,0,0,.18)"}}/></button></div>
    </section>
    <section style={{backgroundColor:colors.white,borderRadius:20,padding:15,marginTop:12,boxSizing:"border-box"}}>
     <button type="button" onClick={()=>setRevealToken(value=>!value)} style={{...reset,width:"100%",display:"flex",alignItems:"center",justifyContent:"space-between",backgroundColor:"transparent",fontSize:12,fontWeight:700,color:colors.muted}}>{revealToken?"QR 링크 숨기기":"QR 링크 확인"}{revealToken?<EyeOff size={16}/>:<Eye size={16}/>}</button>
     {revealToken&&<p style={{fontSize:11.5,lineHeight:1.5,overflowWrap:"anywhere",color:colors.ink,margin:"10px 0 0"}}>{qrTokenToUrl(item.qrToken)}</p>}
    </section>
    {shareMessage&&<div role="status" aria-live="polite" style={{position:"fixed",bottom:"84px",left:"50%",transform:"translateX(-50%)",zIndex:9999,backgroundColor:"rgba(25, 31, 40, 0.92)",color:"#FFFFFF",padding:"10px 18px",borderRadius:"9999px",fontSize:"13.5px",fontWeight:600,boxShadow:"0 4px 16px rgba(0,0,0,0.18)",whiteSpace:"nowrap"}}>{shareMessage}</div>}
   </main>
  </div>
 </div>
}