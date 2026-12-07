import { type FormEvent, useEffect, useState } from "react";
import { Link, Redirect, useLocation } from "wouter";
import { AlertCircle, Building2, CheckCircle2, Loader2 } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/lib/supabase";

export default function OrganizationInvitePage(){
 const [path]=useLocation();const parts=path.split("/").filter(Boolean);const token=parts[0]==="organizations"&&parts[1]==="invite"?parts[2]||"": "";
 const {user,loading:authLoading}=useAuth();const [loading,setLoading]=useState(false),[error,setError]=useState(""),[orgId,setOrgId]=useState(""),[inviteCode,setInviteCode]=useState("");
 const accept=async(code:string)=>{if(!code.trim())return;setLoading(true);setError("");const {data,error}=await supabase.rpc("organization_accept_invite",{p_token:code.trim()});if(error){setError(error.message.includes("INVITE_EXPIRED")?"초대 코드가 만료되었습니다.":error.message.includes("INVITE_EMAIL_MISMATCH")?"초대받은 이메일 계정으로 로그인해 주세요.":error.message.includes("INVITE_ALREADY_USED")?"이미 사용된 초대 코드입니다.":error.message.includes("ALREADY_ORGANIZATION_MEMBER")?"이미 조직 구성원입니다.":"초대를 수락하지 못했습니다: "+error.message);}else setOrgId(String(data));setLoading(false);};
 useEffect(()=>{if(user&&token)void accept(token);},[user,token]);
 const submit=(e:FormEvent)=>{e.preventDefault();void accept(inviteCode);};
 if(authLoading||loading)return <div className="grid min-h-screen place-items-center"><Loader2 className="animate-spin"/></div>;
 if(!user)return <Redirect to={"/login?redirect="+encodeURIComponent(path)}/>;
 return <main className="grid min-h-screen place-items-center bg-[#F5F7FA] p-5"><section className="w-full max-w-md rounded-2xl border bg-white p-7 text-center"><div className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-[#1769E8] text-white"><Building2/></div>{orgId?<><CheckCircle2 className="mx-auto mt-5 h-9 w-9 text-emerald-600"/><h1 className="mt-3 text-xl font-bold">조직 초대를 수락했습니다.</h1><Link className="mt-5 inline-flex rounded-lg bg-[#1769E8] px-5 py-3 font-semibold text-white" href={"/organizations/"+orgId}>워크스페이스 열기</Link></>:<><h1 className="mt-4 text-xl font-bold">조직 초대 수락</h1><p className="mt-2 text-sm text-[#667085]">초대 링크를 열었거나 초대 코드를 받았다면 입력하세요.</p>{!token&&<form onSubmit={submit} className="mt-5 space-y-3"><input className="h-11 w-full rounded-lg border px-3 font-mono text-sm" placeholder="64자리 초대 코드" value={inviteCode} onChange={e=>setInviteCode(e.target.value.trim())}/><button disabled={loading||inviteCode.length!==64} className="h-11 w-full rounded-lg bg-[#1769E8] font-semibold text-white">초대 코드 확인</button></form>}{error&&<p className="mt-4 rounded-lg bg-red-50 p-3 text-left text-sm text-red-700"><AlertCircle className="mr-1 inline h-4 w-4"/>{error}</p>}</>}</section></main>;
}