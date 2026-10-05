import { FormEvent, useEffect, useState } from "react"
import { Link } from "wouter"
import { ArrowRight, ChevronDown, HelpCircle, MessageCircle, Search, Send, ShieldCheck } from "lucide-react"
import { useAuth } from "@/hooks/use-auth"
import { supabase } from "@/lib/supabase"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { SafeTagLogo } from "@/components/ui/safetag-logo"

const categories = [
  ["account","계정 · 로그인"],["qr","QR · 물품"],["purchase","QR 스티커 구매"],["lost_found","분실물 · 습득"],
  ["technical","오류 · 기술 문제"],["privacy","개인정보 · 보안"],["report","신고 · 부적절한 콘텐츠"],["other","기타"],
] as const
const fallbackFaqs = [
  ["QR 코드는 어떻게 사용하나요?","물건을 등록하고 QR을 연결한 뒤 스티커를 부착하면 됩니다.","qr"],
  ["QR을 스캔한 사람은 회원가입해야 하나요?","아니요. 습득자는 회원가입 없이 QR을 스캔하고 소유자에게 연락할 수 있습니다.","lost_found"],
  ["QR 스티커는 어디서 구매하나요?","QR 스티커는 네이버 스마트스토어에서 구매할 수 있습니다.","purchase"],
  ["비밀번호를 잊어버렸어요.","로그인 화면의 비밀번호 재설정 기능을 이용하세요.","account"],
  ["회원탈퇴는 어떻게 하나요?","설정에서 계정 삭제를 진행할 수 있습니다.","account"],
  ["개인정보를 안전하게 보호할 수 있나요?","필요한 정보만 공개하고 연락은 SafeTag 메시지로 처리할 수 있습니다.","privacy"],
] as const
type Ticket={id:string;category:string;subject:string;message:string;status:string;created_at:string}
type Reply={id:string;admin_user_id:string|null;message:string;created_at:string}
type Faq={id:string;category:string;question:string;answer:string;sort_order:number}
const categoryLabel=(v:string)=>categories.find(([k])=>k===v)?.[1]??"기타"
const statusLabel=(v:string)=>({open:"접수됨",in_progress:"처리 중",resolved:"해결됨",closed:"종료"}[v]??v)

export default function SupportPage(){
  const {user,loading}=useAuth()
  const [tickets,setTickets]=useState<Ticket[]>([])
  const [faqs,setFaqs]=useState<Faq[]>([])
  const [selected,setSelected]=useState<Ticket|null>(null)
  const [replies,setReplies]=useState<Reply[]>([])
  const [tab,setTab]=useState<"home"|"faq"|"contact"|"history">("home")
  const [search,setSearch]=useState("")
  const [faqCategory,setFaqCategory]=useState("all")
  const [category,setCategory]=useState("account")
  const [subject,setSubject]=useState("")
  const [message,setMessage]=useState("")
  const [reply,setReply]=useState("")
  const [busy,setBusy]=useState(false)
  const [replyBusy,setReplyBusy]=useState(false)
  const [error,setError]=useState("")

  const loadTickets=async()=>{
    if(!user)return
    const {data,error}=await supabase.from("support_tickets").select("*").eq("user_id",user.id).order("created_at",{ascending:false})
    if(error)setError("문의 내역을 불러오지 못했습니다."); else setTickets(data??[])
  }
  const loadFaqs=async()=>{
    const {data}=await supabase.from("support_faqs").select("id,category,question,answer,sort_order").eq("is_published",true).order("sort_order")
    setFaqs(data??[])
  }
  const loadReplies=async(ticket:Ticket)=>{
    setSelected(ticket)
    const {data,error}=await supabase.from("support_replies").select("id,admin_user_id,message,created_at").eq("ticket_id",ticket.id).order("created_at")
    if(error)setError("대화를 불러오지 못했습니다."); else setReplies(data??[])
  }
  useEffect(()=>{void loadFaqs();if(user)void loadTickets()},[user?.id])

  if(loading)return <div className="min-h-screen grid place-items-center">SafeTag를 준비하는 중...</div>
  if(!user)return <div className="min-h-screen grid place-items-center px-6 text-center"><div><p className="font-semibold">로그인이 필요합니다.</p><Link href="/login" className="mt-4 inline-block text-primary">로그인하기</Link></div></div>

  const faqItems=faqs.length?faqs.map(f=>[f.question,f.answer,f.category] as const):fallbackFaqs
  const filteredFaqs=faqItems.filter(([q,a,c])=>(faqCategory==="all"||c===faqCategory)&&(`${q} ${a}`).toLowerCase().includes(search.trim().toLowerCase()))
  const nav=(next:typeof tab)=>{setError("");setSelected(null);setReplies([]);setTab(next)}

  const submit=async(e:FormEvent)=>{
    e.preventDefault()
    if(subject.trim().length<2||message.trim().length<10){setError("제목은 2자 이상, 문의 내용은 10자 이상 입력해주세요.");return}
    setBusy(true);setError("")
    const result=await supabase.from("support_tickets").insert({user_id:user.id,email:user.email??"",category,subject:subject.trim(),message:message.trim()}).select().single()
    if(result.error){setBusy(false);setError("문의 접수에 실패했습니다. 잠시 후 다시 시도해주세요.");return}
    setSubject("");setMessage("");await loadTickets();await loadReplies(result.data);setBusy(false);setTab("history")
  }

  const sendReply=async(e:FormEvent)=>{
    e.preventDefault()
    if(!selected||!reply.trim()||replyBusy)return
    setReplyBusy(true);setError("")
    const {error}=await supabase.from("support_replies").insert({ticket_id:selected.id,admin_user_id:null,message:reply.trim()})
    if(error){setError("메시지를 보내지 못했습니다.");setReplyBusy(false);return}
    setReply("");await loadReplies(selected);await loadTickets();setReplyBusy(false)
  }

  return <div className="min-h-screen bg-background">
    <header className="border-b bg-background/95 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Link href="/dashboard" className="flex items-center gap-2.5"><SafeTagLogo className="h-9 w-9 rounded-2xl p-1 shadow-sm"/><span className="text-xl font-bold">SafeTag</span></Link>
        <Link href="/dashboard" className="text-sm font-medium text-muted-foreground hover:text-foreground">대시보드</Link>
      </div>
    </header>
    <main className="mx-auto max-w-6xl px-4 pb-16 pt-8">
      <div className="mx-auto max-w-4xl">
        <div className="text-center">
          <p className="text-sm font-semibold text-primary">SAFETAG SUPPORT</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight md:text-4xl">무엇을 도와드릴까요?</h1>
          <p className="mt-2 text-sm text-muted-foreground">궁금한 내용을 검색하거나 필요한 도움을 바로 찾아보세요.</p>
          <div className="relative mx-auto mt-6 max-w-2xl">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground"/>
            <Input value={search} onChange={e=>{setSearch(e.target.value);setTab("faq")}} placeholder="궁금한 내용을 검색해 보세요" className="h-14 rounded-2xl pl-12 text-base"/>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-3">
          <button onClick={()=>nav("faq")} className="rounded-2xl border bg-card p-4 text-left hover:shadow-md"><HelpCircle className="h-5 w-5 text-primary"/><p className="mt-3 font-bold">자주 묻는 질문</p><p className="mt-1 text-xs text-muted-foreground">빠르게 해결하기</p></button>
          <button onClick={()=>nav("contact")} className="rounded-2xl border bg-card p-4 text-left hover:shadow-md"><MessageCircle className="h-5 w-5 text-primary"/><p className="mt-3 font-bold">1:1 문의</p><p className="mt-1 text-xs text-muted-foreground">고객센터와 대화하기</p></button>
          <button onClick={()=>nav("history")} className="rounded-2xl border bg-card p-4 text-left hover:shadow-md"><ShieldCheck className="h-5 w-5 text-primary"/><p className="mt-3 font-bold">내 문의</p><p className="mt-1 text-xs text-muted-foreground">{tickets.length}건의 문의</p></button>
        </div>

        {tab==="home"&&<div className="mt-8 grid gap-6 md:grid-cols-[1fr_280px]">
          <section className="rounded-3xl border bg-card p-5 md:p-6"><div className="flex items-center justify-between"><div><h2 className="text-lg font-bold">자주 찾는 도움말</h2><p className="mt-1 text-sm text-muted-foreground">많이 찾는 질문부터 확인해 보세요.</p></div><button onClick={()=>nav("faq")} className="text-sm font-semibold text-primary">전체보기</button></div>
            <div className="mt-4 divide-y">{filteredFaqs.slice(0,6).map(([q])=><button key={q} onClick={()=>{setSearch(q);nav("faq")}} className="flex w-full items-center justify-between gap-4 py-4 text-left"><span className="text-sm font-medium">{q}</span><ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground"/></button>)}</div>
          </section>
          <aside className="rounded-3xl border bg-card p-5"><p className="text-sm font-semibold text-primary">문의가 필요하신가요?</p><h2 className="mt-1 text-xl font-bold">찾지 못하셨다면<br/>직접 문의해 주세요.</h2><Button onClick={()=>nav("contact")} className="mt-5 w-full">1:1 문의하기</Button></aside>
        </div>}

        {tab==="faq"&&<section className="mt-8 rounded-3xl border bg-card p-5 md:p-7"><div className="flex flex-col gap-4"><div><h2 className="text-xl font-bold">도움말</h2><p className="mt-1 text-sm text-muted-foreground">{filteredFaqs.length}개의 결과</p></div><div className="flex gap-2 overflow-x-auto pb-1"><button onClick={()=>setFaqCategory("all")} className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold ${faqCategory==="all"?"bg-primary text-primary-foreground":"bg-muted"}`}>전체</button>{categories.map(([v,l])=><button key={v} onClick={()=>setFaqCategory(v)} className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold ${faqCategory===v?"bg-primary text-primary-foreground":"bg-muted"}`}>{l}</button>)}</div></div>
          <div className="mt-5 divide-y">{filteredFaqs.map(([q,a])=><details key={q} className="group py-1"><summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-sm font-semibold"><span>{q}</span><ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180"/></summary><p className="pb-4 pr-6 text-sm leading-7 text-muted-foreground">{a}</p></details>)}{!filteredFaqs.length&&<div className="py-12 text-center text-sm text-muted-foreground">찾으시는 내용이 없습니다. <button onClick={()=>nav("contact")} className="font-semibold text-primary">1:1 문의하기</button></div>}</div>
        </section>}

        {tab==="contact"&&<section className="mt-8 rounded-3xl border bg-card p-5 md:p-7">
          <p className="text-sm font-semibold text-primary">1:1 문의</p><h2 className="mt-1 text-2xl font-bold">고객센터와 직접 대화하세요.</h2><p className="mt-1 text-sm text-muted-foreground">일반 문의와 신고를 하나의 대화 흐름에서 처리합니다.</p>
          <form onSubmit={submit} className="mt-6 max-w-2xl space-y-5"><div><label className="text-sm font-semibold">문의 유형</label><Select value={category} onValueChange={setCategory}><SelectTrigger className="mt-2 h-12 rounded-xl"><SelectValue/></SelectTrigger><SelectContent>{categories.map(([v,l])=><SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent></Select></div><div><label className="text-sm font-semibold">제목</label><Input value={subject} onChange={e=>setSubject(e.target.value)} maxLength={120} placeholder="예: QR 스티커를 등록할 수 없어요" className="mt-2 h-12 rounded-xl"/></div><div><label className="text-sm font-semibold">문의 내용</label><Textarea value={message} onChange={e=>setMessage(e.target.value.slice(0,5000))} placeholder="문제가 발생한 상황을 자세히 적어주세요." className="mt-2 min-h-48 rounded-xl"/><div className="mt-1 text-right text-xs text-muted-foreground">{message.length}/5000</div></div>{error&&<p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}<Button disabled={busy} className="h-12 w-full md:w-auto md:px-8">{busy?"접수 중...":"문의 시작하기"} <ArrowRight className="ml-2 h-4 w-4"/></Button></form>
        </section>}

        {tab==="history"&&<section className="mt-8 rounded-3xl border bg-card p-5 md:p-7">
          {!selected?<div><div className="flex items-center justify-between"><div><h2 className="text-xl font-bold">내 문의</h2><p className="mt-1 text-sm text-muted-foreground">문의하신 대화와 답변을 확인할 수 있습니다.</p></div><Button onClick={()=>nav("contact")} variant="outline">새 문의</Button></div><div className="mt-6 space-y-2">{tickets.length===0?<div className="rounded-2xl bg-muted/40 py-14 text-center text-sm text-muted-foreground">아직 접수한 문의가 없습니다.</div>:tickets.map(t=><button key={t.id} onClick={()=>void loadReplies(t)} className="w-full rounded-2xl border p-4 text-left hover:bg-muted/30"><div className="flex items-start justify-between gap-4"><div><p className="font-semibold">{t.subject}</p><p className="mt-1 text-xs text-muted-foreground">{categoryLabel(t.category)} · {new Date(t.created_at).toLocaleDateString("ko-KR")}</p></div><span className="rounded-full bg-muted px-2.5 py-1 text-xs font-semibold">{statusLabel(t.status)}</span></div></button>)}</div></div>
          :<div className="flex min-h-[520px] flex-col"><div className="flex items-center justify-between border-b pb-4"><div><p className="text-xs text-muted-foreground">{categoryLabel(selected.category)} · {statusLabel(selected.status)}</p><h2 className="mt-1 font-bold">{selected.subject}</h2></div><button onClick={()=>setSelected(null)} className="text-xs text-muted-foreground">문의 목록</button></div>
            <div className="flex-1 space-y-3 overflow-y-auto py-5">{<div className="flex justify-end"><div className="max-w-[85%] rounded-2xl rounded-br-md bg-primary px-4 py-3 text-sm leading-6 text-primary-foreground"><p className="whitespace-pre-wrap">{selected.message}</p><p className="mt-1 text-[10px] opacity-70">{new Date(selected.created_at).toLocaleString("ko-KR")}</p></div></div>}{replies.map(r=><div key={r.id} className={`flex ${r.admin_user_id?"justify-start":"justify-end"}`}><div className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-6 ${r.admin_user_id?"rounded-bl-md bg-muted":"rounded-br-md bg-primary/10"}`}><p className="whitespace-pre-wrap">{r.message}</p><p className="mt-1 text-[10px] text-muted-foreground">{new Date(r.created_at).toLocaleString("ko-KR")}</p></div></div>)}</div>
            <form onSubmit={sendReply} className="flex items-end gap-2 border-t pt-4"><Textarea value={reply} onChange={e=>setReply(e.target.value.slice(0,5000))} placeholder="메시지를 입력하세요" className="min-h-12 max-h-32 resize-none rounded-2xl"/><Button type="submit" size="icon" className="h-12 w-12 shrink-0 rounded-2xl" disabled={replyBusy||!reply.trim()} aria-label="메시지 보내기"><Send className="h-4 w-4"/></Button></form>
          </div>}
        </section>}
      </div>
    </main>
  </div>
}
