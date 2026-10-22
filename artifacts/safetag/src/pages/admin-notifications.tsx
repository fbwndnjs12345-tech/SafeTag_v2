import { useEffect, useState, type FormEvent } from "react"
import { Bell, Megaphone, Send, ExternalLink, Users } from "lucide-react"
import AdminLayout from "@/components/admin/admin-layout"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/hooks/use-toast"
import { useAdminPermissions } from "@/hooks/use-admin-permissions"
import { supabase } from "@/lib/supabase"

type Announcement = { id:string; title:string; body:string; action_url:string|null; recipient_count:number; created_at:string }

export default function AdminNotificationsPage(){
 const {toast}=useToast(); const {hasPermission}=useAdminPermissions(); const canSend=hasPermission("settings.manage")
 const [title,setTitle]=useState(""),[body,setBody]=useState(""),[actionUrl,setActionUrl]=useState(""),[sending,setSending]=useState(false),[history,setHistory]=useState<Announcement[]>([]),[loading,setLoading]=useState(true)
 const loadHistory=async()=>{setLoading(true);const {data,error}=await supabase.from("admin_announcements").select("id,title,body,action_url,recipient_count,created_at").order("created_at",{ascending:false}).limit(30);if(error)toast({title:"공지 이력을 불러오지 못했습니다.",description:error.message,variant:"destructive"});else setHistory((data??[]) as Announcement[]);setLoading(false)}
 useEffect(()=>{void loadHistory()},[])
 const send=async(e:FormEvent)=>{e.preventDefault();if(!canSend||sending)return;const cleanTitle=title.trim(),cleanBody=body.trim(),cleanActionUrl=actionUrl.trim();if(!cleanTitle||!cleanBody){toast({title:"제목과 내용을 입력해 주세요.",variant:"destructive"});return}if(cleanActionUrl&&(!cleanActionUrl.startsWith("/")||cleanActionUrl.startsWith("//")||cleanActionUrl.includes("\\\\"))){toast({title:"이동 경로를 확인해 주세요.",description:"SafeTag 내부 경로를 /dashboard처럼 입력해 주세요.",variant:"destructive"});return}setSending(true);const {data,error}=await supabase.rpc("admin_send_broadcast",{p_title:cleanTitle,p_body:cleanBody,p_action_url:cleanActionUrl||null});if(error)toast({title:"전체 공지를 보내지 못했습니다.",description:error.message,variant:"destructive"});else{const result=data as {recipient_count?:number}|null;toast({title:"전체 공지를 보냈습니다.",description:(result?.recipient_count??0)+"명의 사용자에게 앱 알림을 생성했습니다. 푸시 전달 여부는 기기 설정에 따라 달라집니다."});setTitle("");setBody("");setActionUrl("");await loadHistory()}setSending(false)}
 return <AdminLayout><div className="space-y-6">
  <div><div className="flex items-center gap-2"><Bell className="h-5 w-5 text-primary"/><h1 className="text-2xl font-bold">알림 · 공지</h1></div><p className="mt-1 text-sm text-muted-foreground">운영 알림을 확인하고 전체 사용자에게 중요한 공지를 앱 알림으로 보냅니다.</p></div>
  <Card><CardHeader><CardTitle className="flex items-center gap-2 text-base"><Megaphone className="h-4 w-4"/>전체 웹앱 알림 공지</CardTitle><CardDescription>모든 활성 사용자에게 앱 알림을 생성합니다. 웹 푸시는 사용자의 기기 등록 및 알림 설정에 따라 별도로 전달됩니다.</CardDescription></CardHeader><CardContent>
   {!canSend&&<div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">전체 공지를 보내려면 관리자 설정 변경 권한이 필요합니다.</div>}
   <form onSubmit={send} className="space-y-4">
    <div><label htmlFor="announcement-title" className="mb-2 block text-sm font-medium">제목</label><Input id="announcement-title" value={title} onChange={e=>setTitle(e.target.value)} maxLength={120} placeholder="예: 서비스 점검 안내" disabled={!canSend||sending}/><p className="mt-1 text-xs text-muted-foreground">{title.length}/120</p></div>
    <div><label htmlFor="announcement-body" className="mb-2 block text-sm font-medium">내용</label><Textarea id="announcement-body" value={body} onChange={e=>setBody(e.target.value)} maxLength={2000} rows={6} placeholder="사용자에게 전달할 공지 내용을 입력하세요." disabled={!canSend||sending}/><p className="mt-1 text-xs text-muted-foreground">{body.length}/2000</p></div>
    <div><label htmlFor="announcement-action-url" className="mb-2 block text-sm font-medium">클릭 이동 경로 <span className="font-normal text-muted-foreground">(선택)</span></label><Input id="announcement-action-url" value={actionUrl} onChange={e=>setActionUrl(e.target.value)} maxLength={500} placeholder="/support 또는 /dashboard" disabled={!canSend||sending}/><p className="mt-1 text-xs text-muted-foreground">SafeTag 내부 경로를 입력하세요. 예: /support</p></div>
    <div className="flex justify-end"><Button type="submit" disabled={!canSend||sending||!title.trim()||!body.trim()} className="min-h-11 gap-2 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"><Send className="h-4 w-4"/>{sending?"전송 중...":"전체 사용자에게 보내기"}</Button></div>
   </form></CardContent></Card>
  <Card><CardHeader><CardTitle className="text-base">발송 이력</CardTitle><CardDescription>최근 전체 공지 30건입니다.</CardDescription></CardHeader><CardContent className="p-0">
   {loading?<div className="px-5 py-10 text-center text-sm text-muted-foreground">불러오는 중...</div>:history.length===0?<div className="px-5 py-10 text-center text-sm text-muted-foreground">아직 발송한 공지가 없습니다.</div>:<div className="divide-y">{history.map(item=><div key={item.id} className="p-5"><div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between"><div className="min-w-0"><p className="break-words font-semibold">{item.title}</p><p className="mt-2 whitespace-pre-wrap break-words text-sm text-muted-foreground">{item.body}</p></div><div className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground"><Users className="h-3.5 w-3.5"/>{item.recipient_count.toLocaleString()}명</div></div><div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-muted-foreground"><span>{new Date(item.created_at).toLocaleString("ko-KR")}</span>{item.action_url&&<span className="inline-flex items-center gap-1"><ExternalLink className="h-3.5 w-3.5"/>{item.action_url}</span>}</div></div>)}</div>}
  </CardContent></Card>
 </div></AdminLayout>
}