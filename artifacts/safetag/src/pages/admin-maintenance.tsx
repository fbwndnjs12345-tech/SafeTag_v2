import { useEffect, useState } from "react"
import { Check, Power, Wrench } from "lucide-react"
import AdminLayout from "@/components/admin/admin-layout"
import { useAdminAuth } from "@/hooks/use-admin-auth"
import { supabase } from "@/lib/supabase"

const DEFAULT_MESSAGE="SafeTag 서비스 점검 중입니다. 안정적인 서비스 제공을 위해 시스템 점검을 진행하고 있습니다. 잠시 후 다시 이용해 주세요."
type MaintenanceState={enabled:boolean;message:string;expected_end_at?:string|null;allow_qr?:boolean;allow_admin_login?:boolean}
export default function AdminMaintenancePage(){
 const {isAdmin,isMaintenanceController}=useAdminAuth()
 const [enabled,setEnabled]=useState(false),[message,setMessage]=useState(DEFAULT_MESSAGE),[loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[error,setError]=useState(""),[saved,setSaved]=useState(false)
 useEffect(()=>{let active=true;void (async()=>{try{const {data,error}=await supabase.rpc("get_maintenance_state");if(!active)return;if(error||!data)throw error||new Error("점검 설정이 비어 있습니다.");const state=data as MaintenanceState;setEnabled(state.enabled===true);setMessage(state.message||DEFAULT_MESSAGE);}catch{if(active)setError("점검 설정을 불러오지 못했습니다.");}finally{if(active)setLoading(false);}})();return()=>{active=false}},[])
 const save=async()=>{
  if(!isMaintenanceController){setError("점검 모드 관리 권한이 없습니다.");return}
  if(saving)return;
  setSaving(true);setError("");setSaved(false);
  try {
   const {data,error}=await supabase.rpc("admin_update_maintenance_settings",{p_enabled:enabled,p_message:message,p_expected_end_at:null,p_allow_qr:true});
   if(error||!data)throw error||new Error("설정을 저장하지 못했습니다.");
   const persisted=data as MaintenanceState;
   setEnabled(persisted.enabled===true);setMessage(persisted.message||message);setSaved(true);
  } catch(saveError) {
   setError(saveError instanceof Error?saveError.message:"설정을 저장하지 못했습니다.");
  } finally {setSaving(false);}
 }
 return <AdminLayout><div style={{maxWidth:560,margin:"34px auto",color:"#191F28"}}>
  <div style={{textAlign:"center",marginBottom:24}}><div style={{width:52,height:52,borderRadius:16,background:"#EAF2FF",color:"#3182F6",display:"grid",placeItems:"center",margin:"0 auto 14px"}}><Wrench size={24}/></div><h1 style={{fontSize:24,fontWeight:800,letterSpacing:"-.04em"}}>서비스 점검</h1><p style={{fontSize:13,color:"#667085",marginTop:6}}>서비스 전체 점검 모드를 간편하게 제어합니다.</p></div>
  {!isAdmin?<div style={{background:"#FFFFFF",border:"1px solid #E5E8EB",borderRadius:18,padding:24,textAlign:"center"}}>관리자 권한을 확인할 수 없습니다.</div>:<section style={{background:"#FFFFFF",border:"1px solid #E5E8EB",borderRadius:20,padding:24,boxShadow:"0 4px 18px rgba(16,24,40,.04)"}}>
   <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:16,paddingBottom:20,borderBottom:"1px solid #EAECF0"}}>
    <div><div style={{fontSize:15,fontWeight:750}}>서비스 점검 모드</div><div style={{fontSize:12,color:enabled?"#D92D20":"#16834A",fontWeight:700,marginTop:6}}>{enabled?"서비스 점검 중":"정상 운영 중"}</div></div>
    <button type="button" role="switch" aria-checked={enabled} aria-label="서비스 점검 모드 전환" disabled={!isMaintenanceController||loading||saving} onClick={()=>setEnabled(v=>!v)} style={{width:58,height:32,padding:4,border:0,borderRadius:99,background:enabled?"#F04452":"#12B76A",cursor:"pointer",opacity:(loading || saving) ? 0.6 : 1,transition:"background 150ms ease"}}><span style={{display:"block",width:24,height:24,borderRadius:99,background:"#FFFFFF",boxShadow:"0 1px 3px rgba(0,0,0,.2)",transform:enabled?"translateX(26px)":"translateX(0)",transition:"transform 150ms ease"}}/></button>
   </div>
   <div style={{marginTop:20}}><label htmlFor="maintenance-message" style={{display:"block",fontSize:13,fontWeight:700,marginBottom:8}}>사용자 안내 문구</label><textarea id="maintenance-message" value={message} onChange={e=>setMessage(e.target.value)} maxLength={5000} disabled={!isMaintenanceController||loading||saving} rows={5} style={{width:"100%",boxSizing:"border-box",resize:"vertical",padding:13,border:"1px solid #D0D5DD",borderRadius:11,fontSize:13,lineHeight:1.65,color:"#344054",outlineColor:"#3182F6"}}/><div style={{fontSize:10,color:"#98A2B3",textAlign:"right",marginTop:5}}>{message.length}/5,000</div></div>
   {error&&<p role="alert" style={{fontSize:12,color:"#D92D20",background:"#FFF0F1",padding:10,borderRadius:9,marginTop:14}}>{error}</p>}
   {saved&&<p role="status" style={{fontSize:12,color:"#16834A",background:"#ECFDF3",padding:10,borderRadius:9,marginTop:14,display:"flex",alignItems:"center",gap:6}}><Check size={14}/> 설정이 저장되었습니다.</p>}
   <button type="button" onClick={()=>void save()} disabled={!isMaintenanceController||loading||saving} style={{width:"100%",height:46,marginTop:18,border:0,borderRadius:11,background:"#3182F6",color:"#FFFFFF",fontSize:13,fontWeight:750,cursor:"pointer",opacity:(loading || saving) ? 0.6 : 1}}><Power size={15} style={{display:"inline",verticalAlign:"middle",marginRight:7}}/>{loading?"불러오는 중...":saving?"저장 중...":"설정 저장"}</button>
   {!isMaintenanceController&&<p style={{fontSize:11,color:"#667085",marginTop:12,textAlign:"center"}}>최종 관리자 권한이 있어야 점검 설정을 변경할 수 있습니다.</p>}
  </section>}
 </div></AdminLayout>
}
