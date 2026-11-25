import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const VAPID_PUBLIC_KEY = "BFd32BjvkXbBXv7UwCnvpMCBNFd2wkS1PRzxRlMmOwRpAXzCAqxvTnjbeQC8L6M-6nkElwJQeL4M0evLqKFc1s4";
const supabaseUrl = Deno.env.get("SUPABASE_URL");
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
if (!supabaseUrl || !serviceKey) throw new Error("Supabase server configuration is unavailable");
const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

function isAllowedPushEndpoint(value: string): boolean {
  try {
    const endpoint = new URL(value);
    if (endpoint.protocol !== "https:" || endpoint.port !== "" || endpoint.username || endpoint.password) return false;
    const host = endpoint.hostname.toLowerCase();
    if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) return false;
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(":")) return false;
    const allowed = ["fcm.googleapis.com", "push.services.mozilla.com", "push.apple.com", "notify.windows.com"];
    return allowed.some(domain => host === domain || host.endsWith("." + domain));
  } catch { return false; }
}

async function getSecret(name: string) {
  const { data, error } = await admin.rpc("get_safetag_web_push_secret", { p_name: name });
  if (error) throw new Error(error.message);
  return typeof data === "string" ? data : null;
}

Deno.serve(async req => {
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  try {
    const webhookSecret = await getSecret("safetag_web_push_webhook_secret");
    if (!webhookSecret || req.headers.get("authorization") !== `Bearer ${webhookSecret}`) return json({ error: "unauthorized" }, 401);

    let payload: { record?: { id?: string; user_id?: string; type?: string; title?: string; body?: string; action_url?: string; item_id?: string; scan_id?: string; message_id?: string } };
    try { payload = await req.json(); } catch { return json({ error: "invalid_json" }, 400); }
    const record = payload.record, userId = record?.user_id;
    if (!userId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId)) return json({ delivered: 0, reason: "missing_or_invalid_user" });

    const { data: context, error: contextError } = await admin.rpc("get_web_push_delivery_context", { p_user_id: userId });
    if (contextError) return json({ error: "delivery_context_unavailable" }, 500);
    if (!context) return json({ delivered: 0, reason: "user_not_found" });
    const prefs = context.prefs as { push_notifications_enabled: boolean; push_scan_notifications_enabled: boolean; push_message_notifications_enabled: boolean; push_support_notifications_enabled: boolean; push_share_notifications_enabled?: boolean; push_order_notifications_enabled?: boolean };
    const type = record.type || "notification";
    if (!prefs.push_notifications_enabled) return json({ delivered: 0, reason: "disabled" });
    if (type === "scan" && !prefs.push_scan_notifications_enabled) return json({ delivered: 0, reason: "scan_disabled" });
    if (type === "message" && !prefs.push_message_notifications_enabled) return json({ delivered: 0, reason: "message_disabled" });
    if (type === "support_reply" && !prefs.push_support_notifications_enabled) return json({ delivered: 0, reason: "support_disabled" });
    if (["share_request", "share_accepted", "share_rejected", "item_transfer"].includes(type) && prefs.push_share_notifications_enabled === false) return json({ delivered: 0, reason: "share_disabled" });
    if (["qr_order", "order_update", "order_shipped", "order_cancelled"].includes(type) && prefs.push_order_notifications_enabled === false) return json({ delivered: 0, reason: "order_disabled" });

    const subscriptions = context.subscriptions as Array<{ id: string; endpoint: string; p256dh: string; auth: string }>;
    if (!subscriptions.length) return json({ delivered: 0, reason: "no_subscriptions" });
    const privateKey = await getSecret("safetag_web_push_vapid_private");
    if (!privateKey) return json({ error: "vapid_not_configured" }, 500);
    webpush.setVapidDetails("mailto:noreply@safetag.kr", VAPID_PUBLIC_KEY, privateKey);

    const destination = typeof record.action_url === "string" && record.action_url.startsWith("/") && !record.action_url.startsWith("//")
      ? record.action_url
      : type === "support_reply" ? "/support"
      : type === "message" ? "/dashboard/messages"
      : ["share_request", "share_accepted", "share_rejected", "item_transfer"].includes(type) ? "/dashboard/transfers" : "/dashboard";
    const notificationBody = JSON.stringify({
      title: record.title || "SafeTag",
      body: record.body || "새로운 알림이 있습니다.",
      url: destination,
      // Stable notification ID allows browsers to replace a duplicate notification
      // if a worker retries after a partial provider failure.
      tag: `safetag-${type}-${record.id || record.scan_id || record.message_id || "notification"}`,
      renotify: false,
    });

    let delivered = 0, removed = 0, failed = 0;
    for (const subscription of subscriptions) {
      if (!isAllowedPushEndpoint(subscription.endpoint)) {
        const { error } = await admin.from("push_subscriptions").delete().eq("id", subscription.id);
        if (error) failed++; else removed++;
        continue;
      }
      try {
        await webpush.sendNotification(
          { endpoint: subscription.endpoint, keys: { p256dh: subscription.p256dh, auth: subscription.auth } },
          notificationBody,
          { TTL: 86400, urgency: type === "scan" ? "high" : "normal" },
        );
        delivered++;
      } catch (error) {
        const statusCode = Number((error as { statusCode?: number })?.statusCode || 0);
        if (statusCode === 404 || statusCode === 410) {
          const { error: removeError } = await admin.from("push_subscriptions").delete().eq("id", subscription.id);
          if (removeError) failed++; else removed++;
        } else {
          failed++;
          console.error("SafeTag web push delivery failed", JSON.stringify({ statusCode, error: String(error) }));
        }
      }
    }
    return json({ delivered, removed, failed }, failed > 0 ? 503 : 200);
  } catch (error) {
    console.error("SafeTag web push function error", String(error));
    return json({ error: "internal_error" }, 500);
  }
});
