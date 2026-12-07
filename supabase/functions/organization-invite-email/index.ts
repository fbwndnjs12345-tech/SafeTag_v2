import { createClient } from "npm:@supabase/supabase-js@2";

const corsFor = (origin: string | null) => {
  const allowed = origin === "https://safetag.kr" || origin === "https://www.safetag.kr" || (!!origin && /^https:\/\/[a-z0-9-]+\.vercel\.app$/.test(origin));
  return { "Access-Control-Allow-Origin": allowed && origin ? origin : "https://safetag.kr", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin" };
};

Deno.serve(async (req: Request) => {
  const corsHeaders = corsFor(req.headers.get("Origin"));
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return new Response(JSON.stringify({ error: "METHOD_NOT_ALLOWED" }), { status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  try {
    const url = Deno.env.get("SUPABASE_URL");
    const anon = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? (() => { try { return JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") ?? "{}").default; } catch { return undefined; } })();
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !anon || !service) throw new Error("SUPABASE_ENV_MISSING");
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return new Response(JSON.stringify({ error: "AUTHENTICATION_REQUIRED" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    const userClient = createClient(url, anon, { global: { headers: { Authorization: authHeader } }, auth: { persistSession: false, autoRefreshToken: false } });
    const token = authHeader.replace(/^Bearer\s+/i, "");
    const { data: authData, error: authError } = await userClient.auth.getUser(token);
    if (authError || !authData.user) return new Response(JSON.stringify({ error: "INVALID_SESSION" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const body = await req.json();
    const organizationId = String(body.organization_id ?? "");
    const email = String(body.email ?? "").trim().toLowerCase();
    const role = String(body.role ?? "member");
    const scopeLocationId = body.scope_location_id ? String(body.scope_location_id) : null;
    if (!organizationId || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return new Response(JSON.stringify({ error: "VALID_ORGANIZATION_AND_EMAIL_REQUIRED" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    const { data: inviteToken, error: inviteError } = await userClient.rpc("organization_create_invite", {
      p_organization_id: organizationId, p_email: email, p_role: role, p_expires_in_days: 7, p_scope_location_id: scopeLocationId
    });
    if (inviteError || !inviteToken) throw new Error(inviteError?.message ?? "INVITE_CREATE_FAILED");
    const requestedAppUrl = String(body.app_url ?? "https://safetag.kr");
    const allowedAppUrl = requestedAppUrl === "https://safetag.kr" || requestedAppUrl === "https://www.safetag.kr" || /^https:\/\/[a-z0-9-]+\.vercel\.app$/.test(requestedAppUrl);
    const appUrl = (allowedAppUrl ? requestedAppUrl : "https://safetag.kr").replace(/\/$/, "");
    const inviteUrl = appUrl + "/organizations/invite/" + inviteToken;

    const resendKey = Deno.env.get("RESEND_API_KEY");
    const from = Deno.env.get("INVITE_EMAIL_FROM");
    if (resendKey && from) {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: "Bearer " + resendKey, "Content-Type": "application/json" },
        body: JSON.stringify({
          from, to: [email], subject: "SafeTag 조직 워크스페이스 초대",
          text: "SafeTag 조직 워크스페이스에 초대되었습니다.\n\n초대를 수락하려면 아래 링크를 여세요. (7일간 유효)\n" + inviteUrl,
          html: '<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#172033"><h2>SafeTag 조직 초대</h2><p>조직 워크스페이스에 초대되었습니다.</p><p><a href="' + inviteUrl + '" style="display:inline-block;background:#1769E8;color:white;padding:12px 18px;border-radius:8px;text-decoration:none">초대 수락하기</a></p><p>이 링크는 7일간 유효합니다.</p></div>'
        })
      });
      if (!response.ok) return new Response(JSON.stringify({ ok: true, delivery: "share_link", invite_url: inviteUrl, notice: "EMAIL_DELIVERY_FAILED_" + response.status }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      return new Response(JSON.stringify({ ok: true, delivery: "email", invite_url: inviteUrl }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const adminClient = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
    const { error: authInviteError } = await adminClient.auth.admin.inviteUserByEmail(email, {
      redirectTo: inviteUrl,
      data: { organization_invite_token: inviteToken, organization_id: organizationId }
    });
    if (authInviteError) {
      const emailClient = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
      const { error: magicLinkError } = await emailClient.auth.signInWithOtp({
        email,
        options: { emailRedirectTo: inviteUrl, shouldCreateUser: false }
      });
      if (!magicLinkError) {
        return new Response(JSON.stringify({ ok: true, delivery: "email", invite_url: inviteUrl }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      return new Response(JSON.stringify({ ok: true, delivery: "share_link", invite_url: inviteUrl, notice: magicLinkError.message }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    return new Response(JSON.stringify({ ok: true, delivery: "email", invite_url: inviteUrl }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "INVITE_FAILED";
    return new Response(JSON.stringify({ error: message }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});