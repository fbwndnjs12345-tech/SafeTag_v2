import { FormEvent, useEffect, useMemo, useState } from "react"
import { Link } from "wouter"
import { ChevronDown, HelpCircle, LifeBuoy, MessageCircle, Send, Clock3, CheckCircle2 } from "lucide-react"
import { useAuth } from "@/hooks/use-auth"
import { supabase } from "@/lib/supabase"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { SafeTagLogo } from "@/components/ui/safetag-logo"

const categories = [
  ["account","계정 · 로그인"],["qr","QR · 물품"],["purchase","QR 스티커 구매"],["lost_found","분실물 · 습득"],["technical","오류 · 기술 문제"],["privacy","개인정보 · 보안"],["other","기타"],
] as const
const faqs = [
  ["QR 코드는 어떻게 사용하나요?","물건을 등록하면 연결된 QR 코드가 생성됩니다. QR을 물건에 부착하면 습득자가 스캔해 소유자에게 연락할 수 있습니다."],
  ["QR을 스캔한 사람은 회원가입해야 하나요?","아니요. 습득자는 회원가입 없이 QR을 스캔하고 소유자에게 메시지를 보낼 수 있습니다."],
  ["QR 스티커는 어디서 구매하나요?","QR 스티커는 네이버 스마트스토어에서 구매할 수 있습니다. 상품 선택과 결제는 네이버에서 진행됩니다."],
  ["메시지에 개인정보를 보내도 되나요?","주소, 비밀번호, 인증번호, 금융정보 등 민감한 정보는 보내지 마세요. 반환에 필요한 최소한의 정보만 공유하는 것을 권장합니다."],
  ["비밀번호를 잊어버렸어요.","로그인 화면의 비밀번호 재설정 기능을 이용하세요. 메일이 보이지 않으면 스팸함도 확인해주세요."],
  ["회원탈퇴는 어떻게 하나요?","설정에서 계정 삭제를 진행할 수 있습니다. 탈퇴 전 필요한 데이터를 확인해주세요."],
] as const

type Ticket={id:string;category:string;subject:string;message:string;status:string;created_at:string;updated_at:string}
type Reply={id:string;admin_user_id:string|null;message:string;created_at:string}

export default function SupportPage(){
 const {user,loading}=useAuth()
 const [tickets,setTickets]=useState<Ticket[]>([])
 const [selected,setSelected]=useState<Ticket|null>(null)
 const [replies,setReplies]=useState<Reply[]>([])
 const [category,setCategory]=useState("account"),[subject,setSubject]=useState(""),[message,setMessage]=useState(""),[reply,setReply]=useState("")
 const [tab,setTab]=useState<"faq"|"contact"|"history">("faq"),[search,setSearch]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState("")
 const filteredFaqs=useMemo(()=>faqs.filter(([q,a])=>`${q} ${a}`.toLowerCase().includes(search.toLowerCase().trim())),[search])
 const loadTickets=async()=>{if(!user)return; const {data,error}=await supabase.from("support_tickets").select("*").order("created_at",{ascending:false}); if(error)setError(error.message); else setTickets(data??[])}
 const loadReplies=async(t:Ticket)=>{setSelected(t); const {data,error}=await supabase.from("support_replies").select("*").eq("ticket_id",t.id).order("created_at"); if(error)setError(error.message); else setReplies(data??[])}
 useEffect(()=>{if(user)void loadTickets()},[user?.id])
 if(loading)return <div className="min-h-screen grid place-items-center text-muted-foreground">SafeTag를 준비하는 중...</div>
 if(!user)return <div className="min-h-screen grid place-items-center px-6 text-center"><div><p className="font-semibold">로그인이 필요합니다.</p><Link href="/login" className="mt-4 inline-block text-primary">로그인하기</Link></div></div>
 const submit=async(e:FormEvent)=>{e.preventDefault();if(subject.trim().length<2||message.trim().length<10)return setError("제목은 2자 이상, 문의 내용은 10자 이상 입력해주세요.");setBusy(true);setError("");const {data,error}=await supabase.from("support_tickets").insert({user_id:user.id,email:user.email??"",category,subject:subject.trim(),message:message.trim()}).select().single();setBusy(false);if(error){setError("문의 접수에 실패했습니다. 잠시 후 다시 시도해주세요.");return}setSubject("");setMessage("");setSelected(data);setReplies([]);await loadTickets();setTab("history")}
 const sendReply=async(e:FormEvent)=>{e.preventDefault();if(!selected||!reply.trim())return;setBusy(true);const {error}=await supabase.from("support_replies").insert({ticket_id:selected.id,admin_user_id:null,message:reply.trim()});setBusy(false);if(error)setError("답변을 보내지 못했습니다.");else setReply("")}
 return <div className="min-h-screen bg-background"><header className="border-b border-border/60 bg-background/90 backdrop-blur-xl"><div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4"><Link href="/dashboard" className="flex items-center gap-2.5"><SafeTagLogo className="h-9 w-9 rounded-2xl p-1 shadow-sm"/><span className="text-xl font-bold">SafeTag</span></Link><Link href="/dashboard" className="text-sm text-muted-foreground hover:text-foreground">대시보드</Link></div></header>
 <main className="mx-auto max-w-5xl px-4 py-8 md:py-12"><div className="mb-8"><div className="flex items-center gap-3"><div className="grid h-12 w-12 place-items-center rounded-2xl bg-primary/10 text-primary"><LifeBuoy className="h-6 w-6"/></div><div><h1 className="text-3xl font-extrabold">고객센터</h1><p className="mt-1 text-sm text-muted-foreground">궁금한 점을 찾거나 SafeTag에 직접 문의하세요.</p></div></div></div>
 <div className="grid gap-6 lg:grid-cols-[1fr_360px]"><section className="rounded-3xl border bg-card p-5 shadow-sm md:p-6"><div className="flex gap-2 border-b pb-3"><button onClick={()=>setTab("faq")} className={`rounded-xl px-4 py-2 text-sm font-semibold ${tab==="faq"?"bg-primary text-primary-foreground":"hover:bg-muted"}`}>자주 묻는 질문</button><button onClick={()=>setTab("contact")} className={`rounded-xl px-4 py-2 text-sm font-semibold ${tab==="contact"?"bg-primary text-primary-foreground":"hover:bg-muted"}`}>1:1 문의</button><button onClick={()=>setTab("history")} className={`rounded-xl px-4 py-2 text-sm font-semibold ${tab==="history"?"bg-primary text-primary-foreground":"hover:bg-muted"}`}>내 문의</button></div>
 {tab==="faq"&&<div className="pt-5"><Input value={search} onChange={e=>setSearch(e.target.value)} placeholder="궁금한 내용을 검색해보세요" className="mb-4 h-11 rounded-xl"/><div className="space-y-2">{filteredFaqs.map(([q,a])=><details key={q} className="group rounded-2xl border px-4 py-3"><summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-semibold"><span>{q}</span><ChevronDown className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180"/></summary><p className="pt-3 text-sm leading-6 text-muted-foreground">{a}</p></details>)}</div></div>}
 {tab==="contact"&&<form onSubmit={submit} className="space-y-4 pt-5"><Select value={category} onValueChange={setCategory}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent>{categories.map(([v,l])=><SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent></Select><Input value={subject} onChange={e=>setSubject(e.target.value)} maxLength={120} placeholder="문의 제목"/><Textarea value={message} onChange={e=>setMessage(e.target.value.slice(0,5000))} placeholder="문의 내용을 자세히 작성해주세요." className="min-h-44 rounded-2xl"/><p className="text-xs text-muted-foreground">답변은 고객센터의 ‘내 문의’에서 확인할 수 있습니다.</p>{error&&<p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}<Button disabled={busy} className="w-full gap-2"><Send className="h-4 w-4"/>{busy?"접수 중...":"문의 접수하기"}</Button></form>}
 {tab==="history"&&<div className="space-y-2 pt-5">{tickets.length===0?<div className="py-12 text-center text-sm text-muted-foreground">아직 문의한 내용이 없습니다.</div>:tickets.map(t=><button key={t.id} onClick={()=>void loadReplies(t)} className="w-full rounded-2xl border p-4 text-left hover:bg-muted/40"><div className="flex items-center justify-between gap-3"><span className="font-semibold">{t.subject}</span><span className="text-xs text-muted-foreground">{t.status==="open"?"접수":t.status==="in_progress"?"답변 준비 중":t.status==="resolved"?"해결됨":"종료"}</span></div><p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{t.message}</p><p className="mt-2 text-xs text-muted-foreground">{new Date(t.created_at).toLocaleString("ko-KR")}</p></button>)}</div>}
 {selected&&<div className="mt-6 rounded-2xl border bg-muted/20 p-4"><div className="flex items-center justify-between"><h2 className="font-bold">{selected.subject}</h2><button onClick={()=>setSelected(null)} className="text-xs text-muted-foreground">닫기</button></div><div className="mt-3 whitespace-pre-wrap text-sm leading-6">{selected.message}</div><div className="mt-4 space-y-2">{replies.map(r=><div key={r.id} className="rounded-xl bg-background p-3"><p className="whitespace-pre-wrap text-sm">{r.message}</p><p className="mt-1 text-[11px] text-muted-foreground">{new Date(r.created_at).toLocaleString("ko-KR")}</p></div>)}</div></div>}</section>
 <aside className="space-y-4"><div className="rounded-3xl border bg-card p-5"><div className="flex items-center gap-3"><HelpCircle className="h-5 w-5 text-primary"/><h2 className="font-bold">빠른 도움</h2></div><div className="mt-4 space-y-2"><Link href="/help" className="flex items-center gap-3 rounded-xl bg-muted/50 p-3 text-sm hover:bg-muted"><HelpCircle className="h-4 w-4"/>전체 도움말 보기</Link><Link href="/contact" className="flex items-center gap-3 rounded-xl bg-muted/50 p-3 text-sm hover:bg-muted"><MessageCircle className="h-4 w-4"/>신고하기</Link></div></div><div className="rounded-3xl border bg-card p-5"><div className="flex items-center gap-3"><Clock3 className="h-5 w-5 text-primary"/><h2 className="font-bold">문의 안내</h2></div><p className="mt-3 text-sm leading-6 text-muted-foreground">문의가 접수되면 운영팀이 확인 후 답변합니다. 계정 문제는 가입한 이메일을 기준으로 확인합니다.</p></div></aside></div></main></div>
}
