import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useLocation } from "wouter";
import { ArrowLeft, Bot, Send, UserRound } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/lib/supabase";
import { SafeTagLogo } from "@/components/ui/safetag-logo";

const categories=[["account","계정 · 로그인"],["qr","QR · 물품"],["purchase","QR 스티커 구매"],["lost_found","분실물 · 습득"],["technical","오류 · 기술 문제"],["privacy","개인정보 · 보안"],["report","신고 · 부적절한 콘텐츠"],["other","기타"]] as const;
type Ticket={id:string;category:string;subject:string;message:string;status:string;created_at:string};
type Reply={id:string;admin_user_id:string|null;message:string;created_at:string};
const label=(v:string)=>categories.find(([k])=>k===v)?.[1]??"기타";

export default function SupportChatPage(){
  const {user,loading}=useAuth(); const [,setLocation]=useLocation();
  const [category,setCategory]=useState(""); const [ticket,setTicket]=useState<Ticket|null>(null);
  const [replies,setReplies]=useState<Reply[]>([]); const [message,setMessage]=useState(""); const [sending,setSending]=useState(false); const [error,setError]=useState("");
  const bottom=useRef<HTMLDivElement>(null);
  const params=new URLSearchParams(window.location.search); const ticketId=params.get("ticket");
  const loadTicket = async (id: string) => {
    setError("")
    const { data, error: ticketError } = await supabase
      .from("support_tickets")
      .select("*")
      .eq("id", id)
      .eq("user_id", user?.id ?? "")
      .maybeSingle()
    if (ticketError) {
      setError("문의 정보를 불러오지 못했습니다. 잠시 후 다시 시도해주세요.")
      return
    }
    if (!data) {
      setError("해당 문의를 찾을 수 없거나 접근 권한이 없습니다.")
      return
    }
    setTicket(data)
    setCategory(data.category)
    const { data: rs, error: replyError } = await supabase
      .from("support_replies")
      .select("id,admin_user_id,message,created_at")
      .eq("ticket_id", id)
      .order("created_at")
    if (replyError) {
      setError("대화를 불러오지 못했습니다. 잠시 후 다시 시도해주세요.")
      return
    }
    setReplies(rs ?? [])
  }
  useEffect(()=>{if(!user||!ticketId)return;void loadTicket(ticketId).catch(() => setError("문의 정보를 불러오지 못했습니다. 잠시 후 다시 시도해주세요."));const channel=supabase.channel(`support-ticket-${ticketId}`).on("postgres_changes",{event:"INSERT",schema:"public",table:"support_replies",filter:`ticket_id=eq.${ticketId}`},payload=>{setReplies(prev=>prev.some(x=>x.id===payload.new.id)?prev:[...prev,payload.new as Reply])}).subscribe();return()=>{void supabase.removeChannel(channel)}},[user?.id,ticketId]);
  useEffect(()=>{bottom.current?.scrollIntoView({behavior:"smooth"})},[replies.length,ticket]);
  if(loading)return <div className="min-h-screen grid place-items-center">SafeTag를 준비하는 중...</div>;
  if (!user) return (
    <main className="flex min-h-[100dvh] flex-col items-center justify-center gap-4 px-6 text-center">
      <div className="grid h-14 w-14 place-items-center rounded-2xl bg-primary/10 text-primary"><Bot className="h-6 w-6" /></div>
      <div className="space-y-2">
        <h1 className="text-xl font-bold">로그인이 필요합니다</h1>
        <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">문의 내역을 안전하게 확인하려면 SafeTag 계정으로 로그인해 주세요.</p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Link href={`/login?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`} className="inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground">로그인하기</Link>
        <Link href="/support" className="inline-flex min-h-11 items-center justify-center rounded-xl border px-5 text-sm font-semibold">고객센터로 돌아가기</Link>
      </div>
    </main>
  );

  const send = async (e: FormEvent) => {
    e.preventDefault()
    const text = message.trim()
    if (!text || sending || !category) return
    setSending(true)
    setError("")
    try {
      if (!ticket) {
        const subject = text.replace(/\s+/g, " ").slice(0, 60) || "1:1 문의"
        const { data, error: insertError } = await supabase
          .from("support_tickets")
          .insert({ user_id: user.id, email: user.email ?? "", category, subject, message: text })
          .select()
          .single()
        if (insertError || !data) {
          setError("문의방을 만들지 못했습니다. 잠시 후 다시 시도해주세요.")
          return
        }
        setTicket(data)
        setMessage("")
      } else {
        const { data: sent, error: sendError } = await supabase
          .from("support_replies")
          .insert({ ticket_id: ticket.id, admin_user_id: null, message: text })
          .select("id,admin_user_id,message,created_at")
          .single()
        if (sendError || !sent) {
          setError("메시지를 보내지 못했습니다. 잠시 후 다시 시도해주세요.")
          return
        }
        setReplies((previous) => previous.some((reply) => reply.id === sent.id) ? previous : [...previous, sent])
        setMessage("")
      }
    } catch {
      setError("연결 문제로 메시지를 처리하지 못했습니다. 연결을 확인한 뒤 다시 시도해주세요.")
    } finally {
      setSending(false)
    }
  };

  return <div className="flex min-h-screen flex-col bg-muted/20">
    <header className="sticky top-0 z-20 border-b bg-background/95 backdrop-blur"><div className="mx-auto flex h-16 w-full max-w-3xl items-center gap-2.5 px-4"><button type="button" onClick={()=>setLocation("/support")} aria-label="고객센터로 돌아가기" className="flex min-h-11 min-w-11 items-center justify-center rounded-full hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"><ArrowLeft className="h-5 w-5"/></button><SafeTagLogo className="h-9 w-9 rounded-xl p-1"/><div><p className="text-lg font-bold">SafeTag 고객센터</p><p className="text-xs text-muted-foreground">1:1 문의</p></div></div></header>
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-3 pb-[calc(8.5rem+env(safe-area-inset-bottom))] pt-4"><div className="flex-1 min-h-0 space-y-4 overflow-y-auto overscroll-contain">
      <div className="flex items-end gap-2"><div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary/10 text-primary"><Bot className="h-4 w-4"/></div><div className="max-w-[85%] rounded-2xl rounded-bl-md bg-card px-4 py-3 text-sm leading-6 shadow-sm">{ticket?"문의가 접수되었습니다. 이 채팅방에서 고객센터 답변을 확인하고 계속 메시지를 보낼 수 있습니다.":"안녕하세요. SafeTag 고객센터입니다. 문의 내용을 정확하게 안내해 드릴 수 있도록 먼저 문의 유형을 선택해 주세요."}</div></div>
      {!ticket&&!category&&<div className="ml-10 grid gap-2 sm:grid-cols-2">{categories.map(([v,l])=><button type="button" key={v} onClick={()=>setCategory(v)} className="min-h-11 rounded-2xl border bg-card px-4 py-3 text-left text-sm font-semibold hover:border-primary hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">{l}</button>)}</div>}
      {!ticket&&category&&<div className="ml-10 rounded-2xl border bg-card p-4 shadow-sm"><p className="text-sm font-semibold">문의 유형</p><div className="mt-2 flex items-center justify-between"><span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">{label(category)}</span><button type="button" onClick={()=>setCategory("")} className="min-h-11 rounded-lg px-3 text-xs text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">다시 선택</button></div><p className="mt-4 text-sm text-muted-foreground">채팅창에 문의 내용을 입력해 주세요.</p></div>}
      {ticket&&<><div className="flex justify-end"><div className="max-w-[85%] rounded-2xl rounded-br-md bg-primary px-4 py-3 text-sm leading-6 text-primary-foreground"><p className="whitespace-pre-wrap">{ticket.message}</p><p className="mt-1 text-[10px] opacity-70">{new Date(ticket.created_at).toLocaleString("ko-KR")}</p></div></div>{replies.map(r=><div key={r.id} className={"flex items-end gap-2 "+(r.admin_user_id?"":"justify-end")}>{r.admin_user_id&&<div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary/10 text-primary"><Bot className="h-4 w-4"/></div>}<div className={"max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-6 shadow-sm "+(r.admin_user_id?"rounded-bl-md bg-card":"rounded-br-md bg-primary text-primary-foreground")}><p className="whitespace-pre-wrap">{r.message}</p><p className={"mt-1 text-[10px] "+(r.admin_user_id?"text-muted-foreground":"opacity-70")}>{new Date(r.created_at).toLocaleString("ko-KR")}</p></div>{!r.admin_user_id&&<UserRound className="h-5 w-5 shrink-0 text-muted-foreground"/>}</div>)}</>}<div ref={bottom}/></div></main>
    <div className="fixed inset-x-0 bottom-0 z-20 border-t bg-background/95 px-3 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur"><div className="mx-auto max-w-3xl">{error&&<p className="mb-2 text-center text-xs text-destructive">{error}</p>}<form onSubmit={send} className="flex items-end gap-2 rounded-2xl border bg-card p-2 shadow-sm"><textarea aria-label="고객센터 문의 메시지" value={message} onChange={e=>setMessage(e.target.value.slice(0,5000))} disabled={!category||sending} placeholder={category?"문의 내용을 입력해 주세요":"먼저 문의 유형을 선택해 주세요"} rows={1} className="max-h-32 min-h-11 flex-1 resize-none bg-transparent px-3 py-2.5 text-sm outline-none disabled:opacity-50"/><button type="submit" aria-label="문의 메시지 보내기" disabled={!category||!message.trim()||sending} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-40"><Send className="h-4 w-4"/></button></form><p className="mt-1 px-2 text-center text-[10px] text-muted-foreground">문의 내용은 관리자 고객센터에서 확인하고 답변합니다.</p></div></div>
  </div>;
}