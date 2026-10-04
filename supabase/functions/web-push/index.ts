import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const VAPID_PUBLIC_KEY = "BFd32BjvkXbBXv7UwCnvpMCBNFd2wkS1PRzxRlMmOwRpAXzCAqxvTnjbeQC8L6M-6nkElwJQeL4M0evLqKFc1s4";
const supabaseUrl = Deno.env.get("SUPABASE_URL");
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
if (!supabaseUrl || !serviceKey) throw new Error("Supabase server configuration is unavailable");
const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });
}

async function getSecret(name: string) {
  const { data, error } = await admin.rpc("get_safetag_web_push_secret", { p_name: name });
  if (error) throw new Error(error.message);
  return typeof data === "string" ? data : null;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const webhookSecret = await getSecret("safetag_web_push_webhook_secret");
  if (!webhookSecret || req.headers.get("authorization") !== `Bearer ${webhookSecret}`) {
    return json({ error: "unauthorized" }, 401);
  }

  let payload: { record?: { user_id?: string; type?: string; title?: string; body?: string } };
  try { payload = await req.json(); } catch { return json({ error: "invalid_json" }, 400); }

  const record = payload.record;
  const userId = record?.user_id;
  if (!userId) return json({ delivered: 0, reason: "missing_user" });

  const { data: prefs, error: prefsError } = await admin
    .from("users")
    .select("push_notifications_enabled,push_scan_notifications_enabled")
    .eq("id", userId)
    .maybeSingle();
  if (prefsError) return json({ error: prefsError.message }, 500);
  if (!prefs?.push_notifications_enabled) return json({ delivered: 0, reason: "disabled" });
  if (record.type === "scan" && !prefs.push_scan_notifications_enabled) return json({ delivered: 0, reason: "scan_disabled" });

  const { data: subscriptions, error: subscriptionError } = await admin
    .from("push_subscriptions")
    .select("id,endpoint,p256dh,auth")
    .eq("user_id", userId);
  if (subscriptionError) return json({ error: subscriptionError.message }, 500);
  if (!subscriptions?.length) return json({ delivered: 0, reason: "no_subscriptions" });

  const privateKey = await getSecret("safetag_web_push_vapid_private");
  if (!privateKey) return json({ error: "vapid_not_configured" }, 500);

  webpush.setVapidDetails("mailto:noreply@safetag.kr", VAPID_PUBLIC_KEY, privateKey);
  const body = JSON.stringify({
    title: record.title || "SafeTag",
    body: record.body || "새로운 알림이 있습니다.",
    url: "/dashboard",
    tag: `safetag-${record.type || "notification"}`,
  });

  let delivered = 0;
  let removed = 0;
  for (const subscription of subscriptions) {
    try {
      await webpush.sendNotification(
        { endpoint: subscription.endpoint, keys: { p256dh: subscription.p256dh, auth: subscription.auth } },
        body,
        { TTL: 86400, urgency: record.type === "scan" ? "high" : "normal" },
      );
      delivered++;
    } catch (error) {
      const statusCode = Number((error as { statusCode?: number })?.statusCode || 0);
      if (statusCode === 404 || statusCode === 410) {
        await admin.from("push_subscriptions").delete().eq("id", subscription.id);
        removed++;
      } else {
        console.error("SafeTag web push delivery failed", error);
      }
    }
  }

  return json({ delivered, removed });
});
