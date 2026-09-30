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
   html:`<!doctype html><html lang="ko"><body style="margin:0;padding:0;background:#f4f7fb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Noto Sans KR',Arial,sans-serif;color:#172033;"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#f4f7fb;"><tr><td align="center" style="padding:32px 16px;"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;background:#fff;border:1px solid #e5eaf2;border-radius:16px;overflow:hidden;"><tr><td style="height:5px;background:#2563eb;font-size:0;line-height:0;">&nbsp;</td></tr><tr><td style="padding:28px 32px 20px;"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr><td><img src="https://safetag.kr/safetag-logo.png" width="40" height="40" alt="SafeTag" style="display:block;border-radius:12px;"></td><td align="right" style="font-size:16px;font-weight:700;color:#172033;">SafeTag</td></tr></table></td></tr><tr><td style="padding:8px 32px 36px;"><h1 style="margin:0;font-size:28px;line-height:36px;letter-spacing:-.03em;color:#111827;">QR 코드가 준비되었습니다</h1><p style="margin:12px 0 0;font-size:15px;line-height:24px;color:#667085;">구매하신 ${productType}의 QR 코드가 발급되었습니다.</p><div style="margin:28px 0;padding:24px;text-align:center;background:#f8fafc;border:1px solid #e5eaf2;border-radius:12px;"><img src="cid:safetag-qr" alt="SafeTag QR 코드" width="280" height="280" style="display:block;margin:0 auto;max-width:100%;height:auto;"></div><p style="margin:0 0 16px;font-size:14px;line-height:22px;color:#344054;"><strong>내 물건 등록하기</strong><br>아래 버튼을 눌러 로그인한 뒤 QR 코드를 물건에 연결해주세요.</p><p style="margin:0;"><a href="${registrationUrl}" style="display:inline-block;padding:13px 20px;background:#2563eb;color:#fff;text-decoration:none;border-radius:10px;font-size:14px;font-weight:700;">SafeTag에서 등록하기</a></p></td></tr><tr><td style="padding:20px 32px 28px;border-top:1px solid #eef2f6;"><p style="margin:0;font-size:12px;line-height:19px;color:#98a2b3;">SafeTag · 잃어버린 물건, 다시 찾을 수 있게.</p><p style="margin:6px 0 0;font-size:12px;line-height:19px;color:#98a2b3;">safetag.kr</p></td></tr></table></td></tr></table></body></html>`,
   attachments:[{filename:"safetag-qr.png",content:base64,contentId:"safetag-qr"}]
  });
  if(error) return Response.json({error:error.message??"EMAIL_SEND_FAILED"},{status:502,headers:corsHeaders()});
  const {error:markError}=await ctx.supabase.rpc("admin_mark_qr_asset_email_sent",{p_id:stickerId});
  if(markError) return Response.json({error:"EMAIL_SENT_BUT_STATUS_UPDATE_FAILED",emailId:data?.id??null},{status:502,headers:corsHeaders()});
  return Response.json({ok:true,emailId:data?.id??null},{headers:corsHeaders()});
 } catch(error){return Response.json({error:error instanceof Error?error.message:"EMAIL_SEND_FAILED"},{status:500,headers:corsHeaders()});}
})};