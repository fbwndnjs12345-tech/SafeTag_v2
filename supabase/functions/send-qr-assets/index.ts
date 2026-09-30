import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "npm:@supabase/server@^1";
import { Resend } from "npm:resend@^6";
const resend = new Resend(Deno.env.get("RESEND_API_KEY") ?? "");
const from = Deno.env.get("RESEND_FROM_EMAIL") ?? "SafeTag <noreply@safetag.kr>";
const corsHeaders = () => ({ "Access-Control-Allow-Origin":"https://safetag.kr","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS" });
export default { fetch: withSupabase({ auth:"user" }, async (req, ctx) => {
 if(req.method==="OPTIONS") return new Response("ok",{headers:corsHeaders()});
 if(req.method!=="POST") return Response.json({error:"METHOD_NOT_ALLOWED"},{status:405,headers:corsHeaders()});
 try {
  const body=await req.json(); const stickerId=String(body.stickerId??""); const qrDataUrl=String(body.qrDataUrl??""); const registrationUrl=String(body.registrationUrl??"");
  if(!stickerId||!qrDataUrl.startsWith("data:image/png;base64,")||!registrationUrl) return Response.json({error:"INVALID_INPUT"},{status:400,headers:corsHeaders()});
  const {data:sticker,error:stickerError}=await ctx.supabase.rpc("admin_get_qr_sticker",{p_id:stickerId});
  if(stickerError||!sticker||!sticker.user_email) return Response.json({error:"QR_NOT_FOUND_OR_NOT_AUTHORIZED"},{status:403,headers:corsHeaders()});
  const base64=qrDataUrl.slice("data:image/png;base64,".length);
  const productType=sticker.product_type==="png"?"PNG QR 파일":"QR 스티커";
  const {data,error}=await resend.emails.send({
   from,to:[sticker.user_email],subject:"SafeTag QR 코드 발급 안내",
   html:`<div style="font-family:Arial,sans-serif;line-height:1.7;color:#111827;max-width:560px;margin:0 auto;padding:32px 20px"><h1 style="margin:0 0 8px;font-size:24px">SafeTag QR 코드 발급 완료</h1><p style="color:#6b7280">구매하신 ${productType}의 QR 코드가 준비되었습니다.</p><div style="margin:24px 0;padding:20px;border:1px solid #e5e7eb;border-radius:16px;text-align:center"><img src="cid:safetag-qr" alt="SafeTag QR 코드" width="280" height="280" style="display:block;margin:0 auto;max-width:100%;height:auto"/></div><p><strong>내 물건 등록하기</strong></p><p><a href="${registrationUrl}" style="display:inline-block;padding:12px 18px;border-radius:10px;background:#111827;color:#fff;text-decoration:none">SafeTag에서 등록하기</a></p><p style="font-size:13px;color:#6b7280">버튼을 눌러 로그인한 뒤 QR 코드를 연결할 물건을 등록해주세요.</p><p style="font-size:12px;color:#9ca3af">SafeTag · 잃어버린 물건, 다시 찾을 수 있게.</p></div>`,
   attachments:[{filename:"safetag-qr.png",content:base64,contentId:"safetag-qr"}]
  });
  if(error) return Response.json({error:error.message??"EMAIL_SEND_FAILED"},{status:502,headers:corsHeaders()});
  const {error:markError}=await ctx.supabase.rpc("admin_mark_qr_asset_email_sent",{p_id:stickerId});
  if(markError) return Response.json({error:"EMAIL_SENT_BUT_STATUS_UPDATE_FAILED",emailId:data?.id??null},{status:502,headers:corsHeaders()});
  return Response.json({ok:true,emailId:data?.id??null},{headers:corsHeaders()});
 } catch(error){return Response.json({error:error instanceof Error?error.message:"EMAIL_SEND_FAILED"},{status:500,headers:corsHeaders()});}
})};