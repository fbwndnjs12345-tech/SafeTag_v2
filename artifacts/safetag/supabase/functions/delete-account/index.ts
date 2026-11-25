import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
function decodePayload(token: string): Record<string, unknown> | null {
  try {
    const segment = token.split(".")[1];
    if (!segment) return null;
    const normalized = segment.replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=")));
  } catch { return null; }
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "METHOD_NOT_ALLOWED" }, 405);
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim();
  if (!token) return json({ error: "AUTHENTICATION_REQUIRED" }, 401);
  const url = Deno.env.get("SUPABASE_URL"), anon = Deno.env.get("SUPABASE_ANON_KEY"), service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anon || !service) return json({ error: "SERVER_CONFIGURATION_ERROR" }, 500);

  const claims = decodePayload(token);
  const authTime = Number(claims?.auth_time ?? claims?.iat ?? 0);
  if (!authTime || Date.now() / 1000 - authTime > 600) return json({ error: "RECENT_REAUTHENTICATION_REQUIRED" }, 401);

  const userClient = createClient(url, anon, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false, autoRefreshToken: false } });
  const { data: userData, error: userError } = await userClient.auth.getUser(token);
  if (userError || !userData.user) return json({ error: "INVALID_SESSION" }, 401);
  const userId = userData.user.id;
  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });

  const { data: adminRole, error: adminRoleError } = await admin.from("admins").select("is_final_admin").eq("user_id", userId).maybeSingle();
  if (adminRoleError) return json({ error: "ACCOUNT_STATUS_CHECK_FAILED" }, 503);
  if (adminRole?.is_final_admin) return json({ error: "FINAL_ADMIN_CANNOT_DELETE_ACCOUNT" }, 409);

  const { data: deletionAllowed, error: deletionLimitError } = await admin.rpc("consume_edge_rate_limit", { p_rate_key: `account-delete:${userId}`, p_limit: 3, p_window_seconds: 3600 });
  if (deletionLimitError || deletionAllowed !== true) return json({ error: "RATE_LIMITED" }, 429);

  const { error: jobError } = await admin.rpc("begin_account_deletion_cleanup", { p_user_id: userId });
  if (jobError) return json({ error: "ACCOUNT_DELETION_PREPARATION_FAILED" }, 409);

  const { error: deleteError } = await userClient.rpc("delete_current_user_account");
  if (deleteError) {
    await admin.rpc("cancel_account_deletion_cleanup_job", { p_user_id: userId, p_error: "ACCOUNT_DELETION_FAILED" });
    return json({ error: "ACCOUNT_DELETION_FAILED" }, 409);
  }

  // Cleanup is durable and retried by the scheduled worker. A best-effort immediate
  // invocation reduces the time public image URLs remain available after deletion.
  const { data: webhookSecret } = await admin.rpc("get_safetag_web_push_secret", { p_name: "safetag_web_push_webhook_secret" });
  if (typeof webhookSecret === "string") {
    try {
      await fetch(`${url}/functions/v1/account-deletion-cleanup`, {
        method: "POST",
        headers: { authorization: `Bearer ${webhookSecret}`, "content-type": "application/json" },
        body: "{}",
        signal: AbortSignal.timeout(10_000),
      });
    } catch (error) { console.error("Immediate account cleanup dispatch failed", String(error)); }
  }
  return json({ ok: true, deleted: true, storageCleanup: "queued" });
});
