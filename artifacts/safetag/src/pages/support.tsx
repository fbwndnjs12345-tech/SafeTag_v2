import { useEffect, useState } from "react"
import { Link, useLocation } from "wouter"
import { ArrowLeft, ChevronDown, MessageCircle } from "lucide-react"
import { useAuth } from "@/hooks/use-auth"
import { supabase } from "@/lib/supabase"

const categories = [
  ["account","계정 · 로그인"],["qr","QR · 물품"],["purchase","QR 스티커 구매"],["lost_found","분실물 · 습득"],
  ["technical","오류 · 기술 문제"],["privacy","개인정보 · 보안"],["report","신고 · 부적절한 콘텐츠"],["other","기타"],
] as const
const fallbackFaqs = [
  ["QR 코드는 어떻게 사용하나요?","물건을 등록하고 QR을 연결한 뒤 스티커를 부착하면 됩니다.","qr"],
  ["QR을 스캔한 사람은 회원가입해야 하나요?","아니요. 습득자는 회원가입 없이 QR을 스캔하고 소유자에게 연락할 수 있습니다.","lost_found"],
  ["QR 스티커는 어디서 구매하나요?","QR 스티커는 네이버 스마트스토어에서 구매할 수 있습니다.","purchase"],
  ["물건을 분실했을 때 어떻게 하나요?","SafeTag에서 물건 상태를 분실로 변경하고 QR 스캔 알림과 메시지를 확인하세요.","lost_found"],
  ["개인정보를 안전하게 보호할 수 있나요?","필요한 정보만 공개하고 연락은 SafeTag 메시지로 처리할 수 있습니다.","privacy"],
] as const
type Ticket={id:string;category:string;subject:string;message:string;status:string;created_at:string;lastMessageAt?:string;summary?:string}
type Faq={id:string;category:string;question:string;answer:string;sort_order:number}
const categoryLabel=(v:string)=>categories.find(([k])=>k===v)?.[1]??"기타"
const statusLabel=(v:string)=>({open:"답변 대기",in_progress:"답변 대기",resolved:"답변 완료",closed:"답변 완료"}[v]??"답변 대기")

export default function SupportPage(){
  const {user,loading}=useAuth()
  const [,setLocation]=useLocation()
  const [tickets,setTickets]=useState<Ticket[]>([])
  const [faqs,setFaqs]=useState<Faq[]>([])
  const [error,setError]=useState("")

  const loadTickets=async()=>{
    if(!user)return
    const {data,error}=await supabase.from("support_tickets").select("id,user_id,category,subject,message,status,created_at").eq("user_id",user.id).order("created_at",{ascending:false})
    if(error){setError("문의 내역을 불러오지 못했습니다.");return}
    const rows=(data??[]) as Ticket[]
    if(!rows.length){setTickets([]);return}
    const {data:replyRows}=await supabase.from("support_replies").select("ticket_id,message,created_at").in("ticket_id",rows.map(t=>t.id)).order("created_at",{ascending:false})
    const latest=new Map<string,{message:string;created_at:string}>()
    for(const row of replyRows??[])if(!latest.has(row.ticket_id))latest.set(row.ticket_id,{message:row.message,created_at:row.created_at})
    setTickets(rows.map(t=>({...t,lastMessageAt:latest.get(t.id)?.created_at??t.created_at,summary:t.message})))
  }
  const loadFaqs=async()=>{
    const {data}=await supabase.from("support_faqs").select("id,category,question,answer,sort_order").eq("is_published",true).order("sort_order")
    setFaqs(data??[])
  }
    useEffect(()=>{void loadFaqs();if(user)void loadTickets()},[user?.id])

  if(loading)return <div className="min-h-screen grid place-items-center">SafeTag를 준비하는 중...</div>
  if(!user)return <div className="min-h-screen grid place-items-center px-6 text-center"><div><p className="font-semibold">로그인이 필요합니다.</p><Link href="/login" className="mt-4 inline-block text-primary">로그인하기</Link></div></div>

  const faqItems=(faqs.length?faqs.filter(f=>!f.question.includes("비밀번호를 잊어버렸어요")).map(f=>[f.question,f.answer,f.category] as const):fallbackFaqs).slice(0,5)

  return <div className="min-h-screen bg-background">
    <header style={{height:"56px",padding:"0 20px",display:"flex",alignItems:"center",gap:12,borderBottom:"1px solid #E5E8EB",backgroundColor:"var(--background)",boxSizing:"border-box"}}>
      <button type="button" onClick={()=>setLocation("/settings")} aria-label="설정으로 돌아가기" style={{width:36,height:36,display:"flex",alignItems:"center",justifyContent:"center",border:0,borderRadius:10,background:"transparent",color:"inherit",cursor:"pointer"}}><ArrowLeft size={20}/></button>
      <strong style={{fontSize:20,fontWeight:700}}>고객센터</strong>
    </header>
    <main style={{width:"100%",maxWidth:560,margin:"0 auto",padding:"20px 20px 40px",boxSizing:"border-box",display:"flex",flexDirection:"column",gap:20}}>
      <section style={{borderRadius:20,padding:20,backgroundColor:"var(--card)",border:"1px solid var(--border)"}}>
        <h1 style={{margin:0,fontSize:20,fontWeight:800}}>무엇을 도와드릴까요?</h1>
        <p style={{margin:"8px 0 18px",fontSize:13,lineHeight:1.6,color:"var(--muted-foreground)"}}>궁금한 점이나 문제가 있다면 1:1 채팅으로 문의해 주세요. 담당자가 확인 후 답변해 드립니다.</p>
        <button type="button" onClick={()=>setLocation("/support/chat")} style={{width:"100%",minHeight:48,display:"flex",alignItems:"center",justifyContent:"center",gap:8,border:0,borderRadius:14,background:"#3182F6",color:"#FFFFFF",fontSize:14,fontWeight:750,cursor:"pointer"}}><MessageCircle size={17}/>새 1:1 채팅 문의하기</button>
      </section>
      <section style={{borderRadius:20,overflow:"hidden",backgroundColor:"var(--card)",border:"1px solid var(--border)"}}>
        <div style={{padding:"18px 18px 12px"}}><h2 style={{margin:0,fontSize:16,fontWeight:800}}>내 1:1 문의 내역</h2><p style={{margin:"5px 0 0",fontSize:12.5,color:"var(--muted-foreground)"}}>이전 문의를 선택하면 해당 채팅방으로 이동합니다.</p></div>
        {tickets.length===0?<p style={{margin:0,padding:"22px 18px",textAlign:"center",fontSize:13,color:"var(--muted-foreground)"}}>아직 문의 내역이 없습니다.</p>:tickets.map(t=><button key={t.id} type="button" onClick={()=>setLocation("/support/chat?threadId="+encodeURIComponent(t.id))} style={{width:"100%",display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,padding:"14px 18px",border:0,borderTop:"1px solid var(--border)",background:"transparent",color:"inherit",textAlign:"left",cursor:"pointer",boxSizing:"border-box"}}>
          <span style={{minWidth:0,flex:1}}><strong style={{display:"block",fontSize:14,fontWeight:750,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{t.subject||categoryLabel(t.category)}</strong><span style={{display:"block",marginTop:4,fontSize:12,color:"var(--muted-foreground)",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{(t.summary||t.message).slice(0,80)}</span><span style={{display:"block",marginTop:5,fontSize:11,color:"#8B95A1"}}>{new Date(t.lastMessageAt||t.created_at).toLocaleString("ko-KR",{month:"short",day:"numeric",hour:"2-digit",minute:"2-digit"})}</span></span>
          <span style={{flexShrink:0,padding:"5px 9px",borderRadius:9999,backgroundColor:t.status==="resolved"||t.status==="closed"?"#E6F9F0":"#F2F4F6",color:t.status==="resolved"||t.status==="closed"?"#00B06B":"#8B95A1",fontSize:11.5,fontWeight:750}}>{statusLabel(t.status)}</span>
        </button>)}
      </section>
      <section style={{borderRadius:20,overflow:"hidden",backgroundColor:"var(--card)",border:"1px solid var(--border)"}}>
        <div style={{padding:"18px 18px 10px"}}><h2 style={{margin:0,fontSize:16,fontWeight:800}}>자주 묻는 질문 (FAQ)</h2><p style={{margin:"5px 0 0",fontSize:12.5,color:"var(--muted-foreground)"}}>자주 확인하는 핵심 내용을 모았습니다.</p></div>
        <div style={{padding:"0 18px 8px"}}>{faqItems.map(([q,a])=><details key={q} style={{borderTop:"1px solid var(--border)"}}><summary style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,padding:"15px 0",cursor:"pointer",fontSize:13.5,fontWeight:700,listStyle:"none"}}>{q}<ChevronDown size={16} style={{flexShrink:0,color:"var(--muted-foreground)"}}/></summary><p style={{margin:"-2px 0 15px",fontSize:13,lineHeight:1.7,color:"var(--muted-foreground)"}}>{a}</p></details>)}</div>
      </section>
      {error&&<p role="alert" style={{margin:0,fontSize:12,color:"#E34B59"}}>{error}</p>}
    </main>
  </div>
}
