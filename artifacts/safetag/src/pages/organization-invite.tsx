import { useEffect, useState } from "react";
import { Link, Redirect, useLocation } from "wouter";
import { AlertCircle, Building2, CheckCircle2, Loader2 } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/lib/supabase";

export default function OrganizationInvitePage(){
 const [path]=useLocation();const pathParts=path.split("/").filter(Boolean);const token=pathParts[pathParts.length-1]||"";
 const {user,loading:authLoading}=useAuth();const [loading,setLoading]=useState(false),[error,setError]=useState(""),[orgId,setOrgId]=useState("");
 useEffect(()=>{if(!user||!token)return;let live=true;void(async()=>{setLoading(true);const {data,error}=await supabase.rpc("organization_accept_invite",{p_token:token});if(!live)return;if(error)setError(error.message.includes("INVITE_EXPIRED")?"초대 링크가 만료되었습니다.":error.message.includes("INVITE_EMAIL_MISMATCH")?"초대받은 이메일 계정으로 로그인해 주세요.":error.message.includes("INVITE_ALREADY_USED")?"이미 사용된 초대 링크입니다.":error.message.includes("ALREADY_ORGANIZATION_MEMBER")?"이미 조직 구성원입니다.": "초대를 수락하지 못했습니다: "+error.message);else setOrgId(String(data));setLoading(false);})();return()=>{live=false}},[user,token]);
 if(authLoading||loading)return <div className="grid min-h-screen place-items-center"><Loader2 className="animate-spin"/></div>;
 if(!user)return <Redirect to={"/login?redirect="+encodeURIComponent("/organizations/invite/"+token)}/>;
 return <main className="grid min-h-screen place-items-center bg-[#F5F7FA] p-5"><section className="w-full max-w-md rounded-2xl border bg-white p-7 text-center"><div className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-[#1769E8] text-white"><Building2/></div>{orgId?<><CheckCircle2 className="mx-auto mt-5 h-9 w-9 text-emerald-600"/><h1 className="mt-3 text-xl font-bold">조직 초대를 수락했습니다.</h1><Link className="mt-5 inline-flex rounded-lg bg-[#1769E8] px-5 py-3 font-semibold text-white" href={"/organizations/"+orgId}>워크스페이스 열기</Link></>:<><h1 className="mt-4 text-xl font-bold">조직 초대 확인</h1><p className="mt-2 text-sm text-[#667085]">로그인한 계정으로 초대를 수락합니다.</p>{error&&<p className="mt-4 rounded-lg bg-red-50 p-3 text-left text-sm text-red-700"><AlertCircle className="mr-1 inline h-4 w-4"/>{error}</p>}<button onClick={()=>window.location.reload()} className="mt-5 rounded-lg border px-4 py-2 text-sm">다시 확인</button></>}</section></main>;
}