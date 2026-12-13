import { useCallback, useEffect, useMemo, useState } from "react";
import { Building2, GraduationCap, RefreshCw, Search, ShieldCheck, Users, Package, ClipboardList, ExternalLink, PauseCircle, PlayCircle } from "lucide-react";
import AdminLayout from "@/components/admin/admin-layout";
import { supabase } from "@/lib/supabase";

type Workspace = {
  id:string; name:string; slug:string; organization_type:"business"|"school";
  status:"active"|"suspended"|"archived"; created_at:string; updated_at:string;
  member_count:number; item_count:number; open_task_count:number;
};
const number=(value:number)=>new Intl.NumberFormat("ko-KR").format(value||0);
const date=(value:string)=>new Date(value).toLocaleDateString("ko-KR",{year:"numeric",month:"short",day:"numeric"});
const pill=(status:Workspace["status"])=>status==="active"?"bg-emerald-50 text-emerald-700":status==="suspended"?"bg-amber-50 text-amber-700":"bg-slate-100 text-slate-600";

export default function AdminOrganizationsPage(){
 const [rows,setRows]=useState<Workspace[]>([]);
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState("");
 const [error,setError]=useState("");
 const [query,setQuery]=useState("");
 const [filter,setFilter]=useState<"all"|"business"|"school"|"suspended">("all");
 const load=useCallback(async()=>{
  setLoading(true);setError("");
  try {
   const {data,error}=await supabase.rpc("admin_list_organizations");
   if(error)throw error;
   setRows((Array.isArray(data)?data:[]) as Workspace[]);
  } catch(loadError) {
   setError(loadError instanceof Error?loadError.message:"워크스페이스 목록을 불러오지 못했습니다.");
  } finally {setLoading(false);}
 },[]);
 useEffect(()=>{void load()},[load]);
 const filtered=useMemo(()=>rows.filter(x=>{
  const matches=(x.name+" "+x.slug).toLowerCase().includes(query.toLowerCase());
  const type=filter==="all"||filter==="suspended"?(filter!=="suspended"||x.status==="suspended"):x.organization_type===filter;
  return matches&&type;
 }),[rows,query,filter]);
 const totals=useMemo(()=>({all:rows.length,business:rows.filter(x=>x.organization_type==="business").length,school:rows.filter(x=>x.organization_type==="school").length,members:rows.reduce((n,x)=>n+x.member_count,0),items:rows.reduce((n,x)=>n+x.item_count,0)}),[rows]);
 const changeStatus=async(row:Workspace)=>{
  const next=row.status==="active"?"suspended":"active";
  if(busy||!window.confirm(row.name+" 워크스페이스를 "+(next==="suspended"?"일시 정지":"다시 활성화")+"하시겠습니까?"))return;
  setBusy(row.id);setError("");
  try {const {error}=await supabase.rpc("admin_set_organization_status",{p_organization_id:row.id,p_status:next});if(error)throw error;await load();}
  catch(changeError){setError(changeError instanceof Error?changeError.message:"워크스페이스 상태를 변경하지 못했습니다.");}
  finally {setBusy("");}
 };
 return <AdminLayout><main className="mx-auto w-full max-w-[1440px] space-y-6 p-5 md:p-8">
  <header className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
   <div><div className="text-xs font-bold tracking-[.14em] text-blue-600">PLATFORM CONTROL</div><h1 className="mt-2 text-2xl font-bold tracking-tight text-[#191F28] md:text-[30px]">워크스페이스 관리</h1><p className="mt-2 text-sm text-[#687385]">SafeTag에 등록된 기업·학교 조직을 통합 관리합니다.</p></div>
   <button onClick={()=>void load()} disabled={loading} className="inline-flex h-10 items-center justify-center gap-2 self-start rounded-xl border border-[#DDE3EA] bg-white px-4 text-sm font-semibold text-[#344054] hover:bg-slate-50"><RefreshCw size={15} className={loading?"animate-spin":""}/>새로고침</button>
  </header>
  {error&&<div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
  <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
   {[{label:"전체 워크스페이스",value:totals.all,icon:Building2},{label:"기업 조직",value:totals.business,icon:Building2},{label:"학교 조직",value:totals.school,icon:GraduationCap},{label:"전체 구성원",value:totals.members,icon:Users}].map(x=><div key={x.label} className="rounded-2xl border border-[#E7EBF0] bg-white p-5"><div className="flex items-center justify-between text-sm text-[#687385]"><span>{x.label}</span><x.icon size={17} className="text-[#8B95A5]"/></div><div className="mt-3 text-3xl font-bold tracking-tight text-[#172033]">{number(x.value)}</div></div>)}
  </section>
  <section className="overflow-hidden rounded-2xl border border-[#E5EAF0] bg-white">
   <div className="flex flex-col gap-3 border-b border-[#EDF0F3] p-4 md:flex-row md:items-center md:justify-between md:px-5">
    <div><h2 className="font-bold text-[#202939]">등록된 워크스페이스</h2><p className="mt-1 text-xs text-[#7B8492]">조직 상세 진입, 상태 관리, 운영 현황 확인</p></div>
    <div className="flex flex-col gap-2 sm:flex-row">
     <div className="relative"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#98A2B3]"/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="조직명 또는 주소 검색" className="h-10 w-full rounded-xl border border-[#DDE3EA] bg-white pl-9 pr-3 text-sm outline-none focus:border-blue-500 sm:w-64"/></div>
     <select value={filter} onChange={e=>setFilter(e.target.value as typeof filter)} className="h-10 rounded-xl border border-[#DDE3EA] bg-white px-3 text-sm text-[#344054]"><option value="all">모든 조직</option><option value="business">기업</option><option value="school">학교</option><option value="suspended">정지된 조직</option></select>
    </div>
   </div>
   <div className="overflow-x-auto">
    <table className="w-full min-w-[850px] text-left text-sm">
     <thead className="bg-[#F8FAFC] text-xs font-semibold text-[#697586]"><tr><th className="px-5 py-3">워크스페이스</th><th className="px-4 py-3">유형</th><th className="px-4 py-3">구성원</th><th className="px-4 py-3">분실물</th><th className="px-4 py-3">진행 업무</th><th className="px-4 py-3">상태</th><th className="px-5 py-3 text-right">관리</th></tr></thead>
     <tbody className="divide-y divide-[#EEF1F4]">
      {loading?<tr><td colSpan={7} className="px-5 py-16 text-center text-[#8490A0]">워크스페이스를 불러오는 중입니다.</td></tr>:filtered.length===0?<tr><td colSpan={7} className="px-5 py-16 text-center text-[#8490A0]">조건에 맞는 워크스페이스가 없습니다.</td></tr>:filtered.map(row=><tr key={row.id} className="hover:bg-[#FAFBFC]">
       <td className="px-5 py-4"><div className="font-semibold text-[#202939]">{row.name}</div><div className="mt-1 text-xs text-[#8A94A3]">{row.slug} · 생성 {date(row.created_at)}</div></td>
       <td className="px-4 py-4"><span className="inline-flex items-center gap-1.5 text-[#475467]">{row.organization_type==="school"?<GraduationCap size={15}/>:<Building2 size={15}/>} {row.organization_type==="school"?"학교":"기업"}</span></td>
       <td className="px-4 py-4 tabular-nums">{number(row.member_count)}명</td><td className="px-4 py-4 tabular-nums">{number(row.item_count)}건</td><td className="px-4 py-4 tabular-nums">{number(row.open_task_count)}건</td>
       <td className="px-4 py-4"><span className={"rounded-full px-2.5 py-1 text-xs font-semibold "+pill(row.status)}>{row.status==="active"?"운영 중":row.status==="suspended"?"일시 정지":"보관"}</span></td>
       <td className="px-5 py-4"><div className="flex justify-end gap-2"><a href={"/organizations/"+row.id} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#DDE3EA] px-3 text-xs font-semibold text-[#344054] hover:bg-slate-50">워크스페이스 열기 <ExternalLink size={13}/></a>{row.status!=="archived"&&<button disabled={busy===row.id} onClick={()=>void changeStatus(row)} title={row.status==="active"?"워크스페이스 정지":"워크스페이스 재활성화"} className={"grid h-9 w-9 place-items-center rounded-lg border "+(row.status==="active"?"border-amber-200 text-amber-700 hover:bg-amber-50":"border-emerald-200 text-emerald-700 hover:bg-emerald-50")}>{row.status==="active"?<PauseCircle size={16}/>:<PlayCircle size={16}/>}</button>}</div></td>
      </tr>)}
     </tbody>
    </table>
   </div>
   <footer className="flex flex-col gap-1 border-t border-[#EDF0F3] px-5 py-3 text-xs text-[#8791A0] sm:flex-row sm:justify-between"><span>{filtered.length}개 워크스페이스 표시</span><span>워크스페이스 삭제는 데이터 보존 및 감사 정책을 확인한 별도 절차로 제한합니다.</span></footer>
  </section>
 </main></AdminLayout>;
}
