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
   html:`<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SafeTag QR 코드 발급</title></head><body style="margin:0;padding:0;background:#f6f7f9;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,Noto Sans KR,Arial,sans-serif;color:#111827;"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr><td align="center" style="padding:40px 16px;"><table role="presentation" width="100%" style="max-width:560px;background:#fff;border:1px solid #e5e7eb;border-radius:24px;"><tr><td style="padding:34px 30px 30px;"><table role="presentation"><tr><td><img src="https://safetag.kr/safetag-logo.png" width="44" height="44" alt="SafeTag" style="display:block;border-radius:12px;"></td><td style="padding-left:12px;font-size:22px;font-weight:700;">SafeTag</td></tr></table><div style="height:1px;background:#eef0f3;margin:28px 0;"></div><div style="font-size:26px;line-height:34px;font-weight:750;">QR 코드 발급 완료</div><p style="margin:12px 0 0;font-size:15px;line-height:24px;color:#6b7280;">구매하신 ${productType}의 QR 코드가 준비되었습니다.</p><div style="margin:28px 0;padding:20px;border:1px solid #e5e7eb;border-radius:18px;background:#f8fafc;text-align:center;"><img src="cid:safetag-qr" alt="SafeTag QR 코드" width="280" height="280" style="display:block;margin:0 auto;max-width:100%;height:auto;"></div><div style="text-align:center;"><a href="${registrationUrl}" style="display:inline-block;padding:14px 22px;border-radius:14px;background:#111827;color:#fff;text-decoration:none;font-size:15px;font-weight:700;">SafeTag에서 등록하기</a></div><p style="margin:18px 0 0;font-size:13px;line-height:21px;color:#6b7280;text-align:center;">로그인한 뒤 QR 코드를 연결할 물건을 등록해주세요.</p><div style="height:1px;background:#eef0f3;margin:28px 0 18px;"></div><p style="margin:0;font-size:12px;line-height:20px;color:#9ca3af;">SafeTag · 잃어버린 물건, 다시 찾을 수 있게.<br>safetag.kr</p></td></tr></table></td></tr></table></body></html>`,
   attachments:[{filename:"safetag-qr.png",content:base64,contentId:"safetag-qr"}]
  });
  if(error) return Response.json({error:error.message??"EMAIL_SEND_FAILED"},{status:502,headers:corsHeaders()});
  const {error:markError}=await ctx.supabase.rpc("admin_mark_qr_asset_email_sent",{p_id:stickerId});
  if(markError) return Response.json({error:"EMAIL_SENT_BUT_STATUS_UPDATE_FAILED",emailId:data?.id??null},{status:502,headers:corsHeaders()});
  return Response.json({ok:true,emailId:data?.id??null},{headers:corsHeaders()});
 } catch(error){return Response.json({error:error instanceof Error?error.message:"EMAIL_SEND_FAILED"},{status:500,headers:corsHeaders()});}
})};