import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "npm:@supabase/server@^1";
import { Resend } from "npm:resend@^6";

const resend = new Resend(Deno.env.get("RESEND_API_KEY") ?? "");
const from = Deno.env.get("RESEND_FROM_EMAIL") ?? "SafeTag <noreply@safetag.kr>";
const MAX_QR_BYTES = 1_000_000
const corsHeaders = () => ({
  "Access-Control-Allow-Origin": "https://safetag.kr",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
});

export default {
  fetch: withSupabase({ auth: "user" }, async (req, ctx) => {
    if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders() });
    if (req.method !== "POST") return Response.json({ error: "METHOD_NOT_ALLOWED" }, { status: 405, headers: corsHeaders() });

    try {
      const raw = await req.text();
      if (new TextEncoder().encode(raw).byteLength > 1_500_000) {
        return Response.json({ error: "PAYLOAD_TOO_LARGE" }, { status: 413, headers: corsHeaders() });
      }
      const body = JSON.parse(raw) as Record<string, unknown>;
      const stickerId = typeof body.stickerId === "string" ? body.stickerId : "";
      const qrDataUrl = typeof body.qrDataUrl === "string" ? body.qrDataUrl : "";
      const stickerIdIsUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(stickerId);
      const pngMatch = /^data:image\/png;base64,([A-Za-z0-9+/]+={0,2})$/.exec(qrDataUrl);
      if (!stickerIdIsUuid || !pngMatch || pngMatch[1].length > Math.ceil(MAX_QR_BYTES * 4 / 3)) {
        return Response.json({ error: "INVALID_INPUT" }, { status: 400, headers: corsHeaders() });
      }

      let pngBytes: Uint8Array;
      try {
        const binary = atob(pngMatch[1]);
        pngBytes = Uint8Array.from(binary, char => char.charCodeAt(0));
      } catch {
        return Response.json({ error: "INVALID_PNG" }, { status: 400, headers: corsHeaders() });
      }
      const pngSignature = [137, 80, 78, 71, 13, 10, 26, 10];
      if (pngBytes.length < 24 || pngBytes.length > MAX_QR_BYTES ||
          !pngSignature.every((byte, index) => pngBytes[index] === byte)) {
        return Response.json({ error: "INVALID_PNG" }, { status: 400, headers: corsHeaders() });
      }
      const pngView = new DataView(pngBytes.buffer, pngBytes.byteOffset, pngBytes.byteLength);
      const width = pngView.getUint32(16);
      const height = pngView.getUint32(20);
      if (width < 1 || height < 1 || width > 1024 || height > 1024) {
        return Response.json({ error: "INVALID_PNG_DIMENSIONS" }, { status: 400, headers: corsHeaders() });
      }

      // This RPC checks qr.manage before exposing the recipient email or QR token.
      const { data: sticker, error: stickerError } = await ctx.supabase.rpc("admin_get_qr_sticker_for_email", { p_id: stickerId });
      if (stickerError || !sticker || !sticker.user_email || !sticker.qr_token) {
        return Response.json({ error: "QR_NOT_FOUND_OR_NOT_AUTHORIZED" }, { status: 403, headers: corsHeaders() });
      }

      const base64 = pngMatch[1];
      const registrationTarget = "/register?qr=" + encodeURIComponent(sticker.qr_token);
      const registrationUrl = "https://safetag.kr/login?redirect=" + encodeURIComponent(registrationTarget);
      const productType = sticker.product_type === "png" ? "PNG QR 파일" : "QR 스티커";

      const { data, error } = await resend.emails.send({
        from,
        to: [sticker.user_email],
        subject: "SafeTag QR 코드 발급 안내",
        html: `<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>SafeTag QR 코드 발급</title>
</head>
<body style="margin:0;padding:0;background:#ffffff;font-family:-apple-system,BlinkMacSystemFont,'Apple SD Gothic Neo','Segoe UI',Roboto,'Noto Sans KR','Malgun Gothic',Arial,sans-serif;color:#191919;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#ffffff;">
  <tr><td height="28" style="font-size:0;line-height:0;">&nbsp;</td></tr>
  <tr><td align="center">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:732px;margin:0 auto;background:#ffffff;">
      <tr><td style="padding:0 16px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
          <tr><td style="background:#2563eb;padding:0 24px;">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
              <tr><td height="26" style="font-size:0;line-height:0;">&nbsp;</td></tr>
              <tr><td><table role="presentation" cellspacing="0" cellpadding="0" border="0"><tr><td style="padding-right:10px;"><img src="https://safetag.kr/safetag-logo.png" width="28" height="28" alt="" style="display:block;border-radius:7px;background:#ffffff;"></td><td style="font-size:18px;line-height:22px;font-weight:700;color:#ffffff;">SafeTag</td></tr></table></td></tr>
              <tr><td height="26" style="font-size:0;line-height:0;">&nbsp;</td></tr>
            </table>
          </td></tr>
          <tr><td style="padding:0 8px;">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
              <tr><td height="48" style="font-size:0;line-height:0;">&nbsp;</td></tr>
              <tr><td style="font-size:28px;line-height:36px;font-weight:700;letter-spacing:-0.7px;color:#191919;">QR 코드가 발급되었습니다.</td></tr>
              <tr><td height="18" style="font-size:0;line-height:0;">&nbsp;</td></tr>
              <tr><td style="font-size:15px;line-height:24px;color:#595959;">구매하신 ${productType}의 QR 코드가 준비되었습니다.</td></tr>
              <tr><td height="30" style="font-size:0;line-height:0;">&nbsp;</td></tr>
              <tr><td>
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#f7f9fc;">
                  <tr><td height="24" style="font-size:0;line-height:0;">&nbsp;</td></tr>
                  <tr><td align="center"><img src="cid:safetag-qr" alt="SafeTag QR 코드" width="280" height="280" style="display:block;width:280px;height:280px;max-width:100%;"></td></tr>
                  <tr><td height="24" style="font-size:0;line-height:0;">&nbsp;</td></tr>
                </table>
              </td></tr>
              <tr><td height="28" style="font-size:0;line-height:0;">&nbsp;</td></tr>
              <tr><td>
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                  <tr><td width="10" valign="top" style="font-size:15px;line-height:22px;">·</td><td style="font-size:15px;line-height:22px;color:#595959;">QR 코드를 물건에 부착한 뒤 SafeTag에서 물건을 등록해주세요.</td></tr>
                  <tr><td colspan="2" height="8" style="font-size:0;line-height:0;">&nbsp;</td></tr>
                  <tr><td width="10" valign="top" style="font-size:15px;line-height:22px;">·</td><td style="font-size:15px;line-height:22px;color:#595959;">아래 버튼을 누르면 QR 등록 페이지로 이동합니다.</td></tr>
                </table>
              </td></tr>
              <tr><td height="24" style="font-size:0;line-height:0;">&nbsp;</td></tr>
              <tr><td><a href="${registrationUrl}" target="_blank" style="display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;font-size:15px;line-height:22px;font-weight:700;padding:14px 22px;">SafeTag에서 등록하기</a></td></tr>
              <tr><td height="58" style="font-size:0;line-height:0;">&nbsp;</td></tr>
              <tr><td style="border-top:2px solid #191919;font-size:0;line-height:0;">&nbsp;</td></tr>
              <tr><td height="18" style="font-size:0;line-height:0;">&nbsp;</td></tr>
              <tr><td style="font-size:18px;line-height:22px;font-weight:700;color:#191919;">SafeTag</td></tr>
              <tr><td height="18" style="font-size:0;line-height:0;">&nbsp;</td></tr>
              <tr><td style="font-size:14px;line-height:21px;color:#767676;letter-spacing:-0.1px;">본 메일은 SafeTag QR 코드 발급을 위해 자동으로 발송되었습니다.<br>QR 코드 등록 및 서비스 이용에 문제가 있다면 SafeTag 고객지원으로 문의해주세요.</td></tr>
              <tr><td height="16" style="font-size:0;line-height:0;">&nbsp;</td></tr>
              <tr><td style="font-size:14px;line-height:21px;color:#767676;">Copyright © SafeTag. All rights reserved.</td></tr>
              <tr><td height="60" style="font-size:0;line-height:0;">&nbsp;</td></tr>
            </table>
          </td></tr>
        </table>
      </td></tr>
    </table>
  </td></tr>
  <tr><td height="28" style="font-size:0;line-height:0;">&nbsp;</td></tr>
</table>
</body>
</html>`,
        attachments: [{ filename: "safetag-qr.png", content: base64, contentId: "safetag-qr" }],
      });

      if (error) return Response.json({ error: "EMAIL_SEND_FAILED" }, { status: 502, headers: corsHeaders() });

      const { error: markError } = await ctx.supabase.rpc("admin_mark_qr_asset_email_sent", { p_id: stickerId });
      if (markError) return Response.json({ ok: true, warning: "EMAIL_SENT_BUT_STATUS_UPDATE_FAILED", emailId: data?.id ?? null }, { headers: corsHeaders() });

      return Response.json({ ok: true, emailId: data?.id ?? null }, { headers: corsHeaders() });
    } catch (error) {
      console.error("SafeTag QR asset email failed", error instanceof Error ? error.name : "UnknownError");
      return Response.json({ error: "EMAIL_SEND_FAILED" }, { status: 500, headers: corsHeaders() });
    }
  }),
};