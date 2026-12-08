import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const VAPID_PUBLIC_KEY = "BFd32BjvkXbBXv7UwCnvpMCBNFd2wkS1PRzxRlMmOwRpAXzCAqxvTnjbeQC8L6M-6nkElwJQeL4M0evLqKFc1s4";
const supabaseUrl = Deno.env.get("SUPABASE_URL");
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
if (!supabaseUrl || !serviceKey) throw new Error("Supabase server configuration is unavailable");
const admin = createClient(supabaseUrl, serviceKey, { auth:{persistSession:false,autoRefreshToken:false} });
const json=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json"}});

// Subscription endpoints are untrusted database input. Restrict server-side
// delivery to the HTTPS origins used by major browser push providers.
function isAllowedPushEndpoint(value:string):boolean {
  try {
    const url=new URL(value);
    if(url.protocol!=="https:" || url.port!=="" || url.username || url.password) return false;
    const host=url.hostname.toLowerCase();
    if(host==="localhost" || host.endsWith(".localhost") || host.endsWith(".local")) return false;
    if(/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(":")) return false;
    const allowedDomains=["fcm.googleapis.com","push.services.mozilla.com","push.apple.com","notify.windows.com"];
    return allowedDomains.some(domain=>host===domain || host.endsWith("."+domain));
  } catch {
    return false;
  }
}

function safeActionPath(value:unknown):string|null {
  if(typeof value!=="string" || !value.startsWith("/") || value.startsWith("//") || value.includes("\\") || /[\r\n\u0000-\u001f]/.test(value)) return null;
  try {
    const url=new URL(value,"https://safetag.kr");
    if(url.origin!=="https://safetag.kr") return null;
    return url.pathname+url.search+url.hash;
  } catch {
    return null;
  }
}

async function removeSubscription(id:string):Promise<boolean> {
  const {error}=await admin.rpc("delete_web_push_subscription",{p_subscription_id:id});
  if(error) {
    console.error("SafeTag push subscription cleanup failed",JSON.stringify({code:error.code||"RPC_ERROR"}));
    return false;
  }
  return true;
}

async function getSecret(name:string){
  const {data,error}=await admin.rpc("get_safetag_web_push_secret",{p_name:name});
  if(error) throw new Error(error.message);
  return typeof data==="string"?data:null;
}

Deno.serve(async req=>{
  if(req.method!=="POST") return json({error:"method_not_allowed"},405);
  try{
    const webhookSecret=await getSecret("safetag_web_push_webhook_secret");
    if(!webhookSecret || req.headers.get("authorization")!==`Bearer ${webhookSecret}`) return json({error:"unauthorized"},401);
    let payload:{record?:{user_id?:string;type?:string;title?:string;body?:string;action_url?:string;item_id?:string;scan_id?:string;message_id?:string}};
    try{payload=await req.json()}catch{return json({error:"invalid_json"},400)}
    const record=payload.record, userId=record?.user_id;
    if(!userId)return json({delivered:0,reason:"missing_user"});
    const {data:context,error:contextError}=await admin.rpc("get_web_push_delivery_context",{p_user_id:userId});
    if(contextError)return json({error:contextError.message},500);
    if(!context)return json({delivered:0,reason:"user_not_found"});
    const prefs=context.prefs as {push_notifications_enabled:boolean;push_scan_notifications_enabled:boolean;push_message_notifications_enabled:boolean;push_support_notifications_enabled:boolean;push_share_notifications_enabled?:boolean;push_order_notifications_enabled?:boolean};
    if(!prefs.push_notifications_enabled)return json({delivered:0,reason:"disabled"});
    if(record.type==="scan"&&!prefs.push_scan_notifications_enabled)return json({delivered:0,reason:"scan_disabled"});
    if(record.type==="message"&&!prefs.push_message_notifications_enabled)return json({delivered:0,reason:"message_disabled"});
    if(record.type==="support_reply"&&!prefs.push_support_notifications_enabled)return json({delivered:0,reason:"support_disabled"});
    if(["share_request","share_accepted","share_rejected","item_transfer"].includes(record.type||"")&&prefs.push_share_notifications_enabled===false)return json({delivered:0,reason:"share_disabled"});
    if(["qr_order","order_update","order_shipped","order_cancelled"].includes(record.type||"")&&prefs.push_order_notifications_enabled===false)return json({delivered:0,reason:"order_disabled"});
    const oldSubscriptions=context.subscriptions as Array<{id:string;endpoint:string;p256dh:string;auth:string}>;
    if(!oldSubscriptions.length)return json({delivered:0,reason:"no_subscriptions"});
    const privateKey=await getSecret("safetag_web_push_vapid_private");
    if(!privateKey)return json({error:"vapid_not_configured"},500);
    webpush.setVapidDetails("mailto:noreply@safetag.kr",VAPID_PUBLIC_KEY,privateKey);
    const type=record.type||"notification";
    const body=JSON.stringify({
      title:record.title||"SafeTag",
      body:record.body||"새로운 알림이 있습니다.",
      url:typeof record.action_url==="string"&&record.action_url.startsWith("/")&&!record.action_url.startsWith("//")?record.action_url:type==="support_reply"?"/support":type==="message"?"/messages":["share_request","share_accepted","share_rejected","item_transfer"].includes(type)?"/dashboard/transfers":"/dashboard",
      tag:`safetag-${type}-${record.scan_id||record.message_id||Date.now()}`,
      renotify:true,
    });
    let delivered=0,removed=0;
    for(const sub of oldSubscriptions){
      try{
        await webpush.sendNotification({endpoint:sub.endpoint,keys:{p256dh:sub.p256dh,auth:sub.auth}},body,{TTL:86400,urgency:type==="scan"?"high":"normal"});
        delivered++;
      }catch(error){
        const statusCode=Number((error as {statusCode?:number})?.statusCode||0);
        if(statusCode===404||statusCode===410){if(await removeSubscription(sub.id)) removed++;}
        else console.error("SafeTag web push delivery failed",JSON.stringify({statusCode,errorName:error instanceof Error?error.name:"PushError"}));
      }
    }
    return json({delivered,removed});
  }catch(error){
    console.error("SafeTag web push function error",error instanceof Error?error.name:"UnknownError");
    return json({error:"internal_error"},500);
  }
});