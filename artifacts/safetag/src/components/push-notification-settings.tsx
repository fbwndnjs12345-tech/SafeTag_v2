import { useEffect, useState } from "react";
import { Bell, MessageCircle, Smartphone, Headphones, Share2, ShoppingBag } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/lib/supabase";
import { disableWebPush, enableWebPush, getWebPushPermission, getWebPushSupport, isWebPushSupported, setPushPreference, syncWebPushSubscription } from "@/lib/web-push";

type PreferenceKey = "push_scan_notifications_enabled" | "push_message_notifications_enabled" | "push_support_notifications_enabled" | "push_share_notifications_enabled" | "push_order_notifications_enabled";
type Props = { userId: string; variant?: "default" | "settings" };
const colors = { ink: "#191F28", muted: "#6B7684", subtle: "#8B95A1", blue: "#3182F6", line: "#F2F4F6", white: "#FFFFFF", amber: "#FFF8E6" };

export function PushNotificationSettings({ userId, variant = "default" }: Props) {
  const { toast } = useToast();
  const [enabled,setEnabled]=useState(true),[scanEnabled,setScanEnabled]=useState(true),[messageEnabled,setMessageEnabled]=useState(true),[supportEnabled,setSupportEnabled]=useState(true),[shareEnabled,setShareEnabled]=useState(true),[orderEnabled,setOrderEnabled]=useState(true);
  const [permission,setPermission]=useState(getWebPushPermission()),[busy,setBusy]=useState(false);
  useEffect(()=>{let mounted=true;supabase.from("users").select("push_notifications_enabled,push_scan_notifications_enabled,push_message_notifications_enabled,push_support_notifications_enabled,push_share_notifications_enabled,push_order_notifications_enabled").eq("id",userId).maybeSingle().then(({data})=>{if(!mounted||!data)return;setEnabled(data.push_notifications_enabled!==false);setScanEnabled(data.push_scan_notifications_enabled!==false);setMessageEnabled(data.push_message_notifications_enabled!==false);setSupportEnabled(data.push_support_notifications_enabled!==false);setShareEnabled(data.push_share_notifications_enabled!==false);setOrderEnabled(data.push_order_notifications_enabled!==false);setPermission(getWebPushPermission());if(data.push_notifications_enabled!==false&&getWebPushPermission()==="granted")void syncWebPushSubscription(userId).catch(()=>undefined)});return()=>{mounted=false}},[userId]);
  const handleEnabled=async(next:boolean)=>{if(busy)return;setBusy(true);const previous=enabled;setEnabled(next);try{if(next){await enableWebPush(userId);setPermission(getWebPushPermission());toast({title:"푸시 알림이 켜졌습니다."})}else{await disableWebPush(userId);setPermission(getWebPushPermission());toast({title:"푸시 알림이 꺼졌습니다."})}}catch(error){setEnabled(previous);setPermission(getWebPushPermission());toast({title:"푸시 알림 설정을 변경하지 못했습니다.",description:error instanceof Error?error.message:"잠시 후 다시 시도해주세요.",variant:"destructive"})}finally{setBusy(false)}};
  const setPreference=async(key:PreferenceKey,next:boolean,setter:(v:boolean)=>void,previous:boolean,title:string)=>{setter(next);try{await setPushPreference(userId,key,next);toast({title:next?title+" 알림이 켜졌습니다.":title+" 알림이 꺼졌습니다."})}catch(error){setter(previous);toast({title:"알림 설정을 저장하지 못했습니다.",description:error instanceof Error?error.message:"잠시 후 다시 시도해주세요.",variant:"destructive"})}};
  const support=getWebPushSupport();
  const blocked=permission==="denied";
  const permissionText=permission==="granted"?"기기 알림 활성화됨":permission==="denied"?"브라우저에서 차단됨":permission==="prompt"?"알림 권한을 허용해주세요":support.reason;
  const compact=variant==="settings";
  const rows=[
    {key:"push_scan_notifications_enabled" as const,label:"QR 스캔 알림",description:"내 QR이 스캔되면 알림",icon:Smartphone,checked:scanEnabled,setter:setScanEnabled,title:"QR 스캔"},
    {key:"push_message_notifications_enabled" as const,label:"새 메시지 알림",description:"습득자 메시지 도착 알림",icon:MessageCircle,checked:messageEnabled,setter:setMessageEnabled,title:"새 메시지"},
    {key:"push_support_notifications_enabled" as const,label:"고객센터 답변 알림",description:"1:1 문의에 답변이 등록되면 알림",icon:Headphones,checked:supportEnabled,setter:setSupportEnabled,title:"고객센터 답변"},
    {key:"push_share_notifications_enabled" as const,label:"공유·공동 사용 알림",description:"물품 공유 요청과 처리 결과 알림",icon:Share2,checked:shareEnabled,setter:setShareEnabled,title:"공유·공동 사용"},
    {key:"push_order_notifications_enabled" as const,label:"QR 스티커 주문 알림",description:"결제·배송·취소 등 주문 상태 알림",icon:ShoppingBag,checked:orderEnabled,setter:setOrderEnabled,title:"QR 스티커 주문"},
  ];
  const switchStyle=(checked:boolean,disabled:boolean)=>({width:46,height:26,borderRadius:9999,border:"none",padding:3,backgroundColor:checked?colors.blue:"#E5E8EB",display:"flex",alignItems:"center",justifyContent:checked?"flex-end":"flex-start",cursor:disabled?"not-allowed":"pointer",opacity:disabled ? .5 : 1,flexShrink:0,transition:"background-color .18s ease"});
  const knobStyle={width:20,height:20,borderRadius:9999,backgroundColor:colors.white,boxShadow:"0 1px 3px rgba(0,0,0,.18)"};
  const toggle=(checked:boolean,disabled:boolean,onChange:()=>void,label:string)=><button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={onChange} style={switchStyle(checked,disabled)}><span style={knobStyle}/></button>;
  if (!compact) return <div style={{display:"flex",flexDirection:"column",gap:12}}>
    <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:16,padding:16,borderRadius:16,border:"1px solid #E5E8EB",backgroundColor:colors.white}}>
      <div style={{minWidth:0}}><p style={{margin:0,fontSize:14,fontWeight:700,color:colors.ink}}>휴대폰 푸시 알림</p><p style={{margin:"5px 0 0",fontSize:12,color:colors.muted}}>{permissionText}</p></div>{toggle(enabled,!isWebPushSupported()||busy,()=>void handleEnabled(!enabled),"휴대폰 푸시 알림")}
    </div>
    {rows.map(row=><div key={row.key} style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:16,padding:16,borderRadius:16,border:"1px solid #E5E8EB",backgroundColor:colors.white}}><div style={{minWidth:0}}><p style={{margin:0,fontSize:14,fontWeight:600,color:colors.ink}}>{row.label}</p><p style={{margin:"4px 0 0",fontSize:12,color:colors.muted}}>{row.description}</p></div>{toggle(row.checked&&enabled,permission!=="granted"||!enabled||busy,()=>void setPreference(row.key,!row.checked,row.setter,row.checked,row.title),row.label)}</div>)}
    {!support.supported&&<p style={{margin:0,fontSize:12,color:"#B7791F"}}>{support.reason}</p>}
  </div>;
  return <div style={{overflow:"hidden",borderRadius:22,backgroundColor:colors.white}}>
    <div style={{padding:"16px 18px",display:"flex",flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:12,backgroundColor:blocked?colors.amber:colors.white,borderBottom:"1px solid #F2F4F6",boxSizing:"border-box"}}>
      <div style={{minWidth:0}}><p style={{margin:0,fontSize:15,fontWeight:700,color:colors.ink}}>휴대폰 푸시 알림</p><p style={{margin:"4px 0 0",fontSize:12,color:colors.muted}}>{permissionText}</p>{!support.supported&&<p style={{margin:"4px 0 0",fontSize:11,color:"#B7791F"}}>{support.reason}</p>}</div>
      {blocked?<button type="button" onClick={()=>void handleEnabled(true)} disabled={!isWebPushSupported()||busy} style={{border:0,borderRadius:10,padding:"8px 11px",backgroundColor:colors.blue,color:colors.white,fontSize:12,fontWeight:700,whiteSpace:"nowrap",cursor:"pointer",opacity:busy ? .5 : 1}}>알림 허용</button>:toggle(enabled,!isWebPushSupported()||busy,()=>void handleEnabled(!enabled),"휴대폰 푸시 알림")}
    </div>
    {rows.map((row,index)=><div key={row.key} style={{padding:"15px 18px",display:"flex",flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:12,borderBottom:index===rows.length-1?"none":"1px solid #F2F4F6",boxSizing:"border-box",opacity:permission==="granted"&&enabled?1:0.45,transition:"opacity .18s ease"}}>
      <div style={{minWidth:0}}><p style={{margin:0,fontSize:14,fontWeight:600,color:colors.ink}}>{row.label}</p><p style={{margin:"4px 0 0",fontSize:12,color:colors.subtle}}>{row.description}</p></div>
      {toggle(row.checked&&enabled,!enabled||busy,()=>void setPreference(row.key,!row.checked,row.setter,row.checked,row.title),row.label)}
    </div>)}
  </div>;
}
