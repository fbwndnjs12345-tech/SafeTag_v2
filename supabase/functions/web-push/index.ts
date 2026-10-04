import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { Client } from "jsr:@db/postgres@0.19";
import webpush from "npm:web-push@3.6.7";

const VAPID_PUBLIC_KEY = "BFd32BjvkXbBXv7UwCnvpMCBNFd2wkS1PRzxRlMmOwRpAXzCAqxvTnjbeQC8L6M-6nkElwJQeL4M0evLqKFc1s4";
const dbUrl = Deno.env.get("SUPABASE_DB_URL");
if (!dbUrl) throw new Error("SUPABASE_DB_URL is unavailable");

async function getSecret(name: string) {
  const client = new Client(dbUrl);
  await client.connect();
  try {
    const result = await client.queryObject<{ decrypted_secret: string }>(
      "select decrypted_secret from vault.decrypted_secrets where name = $1 limit 1",
      [name],
    );
    return result.rows[0]?.decrypted_secret ?? null;
  } finally {
    await client.end();
  }
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });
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

  const client = new Client(dbUrl);
  await client.connect();
  try {
    const users = await client.queryObject<{
      push_notifications_enabled: boolean;
      push_scan_notifications_enabled: boolean;
    }>(
      "select push_notifications_enabled,push_scan_notifications_enabled from public.users where id=$1 limit 1",
      [userId],
    );
    const prefs = users.rows[0];
    if (!prefs?.push_notifications_enabled) return json({ delivered: 0, reason: "disabled" });
    if (record.type === "scan" && !prefs.push_scan_notifications_enabled) return json({ delivered: 0, reason: "scan_disabled" });

    const subscriptions = await client.queryObject<{ id: string; endpoint: string; p256dh: string; auth: string }>(
      "select id,endpoint,p256dh,auth from public.push_subscriptions where user_id=$1",
      [userId],
    );
    if (!subscriptions.rows.length) return json({ delivered: 0, reason: "no_subscriptions" });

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
    for (const sub of subscriptions.rows) {
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          body,
          { TTL: 86400, urgency: record.type === "scan" ? "high" : "normal" },
        );
        delivered++;
      } catch (error) {
        const statusCode = Number((error as { statusCode?: number })?.statusCode || 0);
        if (statusCode === 404 || statusCode === 410) {
          await client.queryArray("delete from public.push_subscriptions where id=$1", [sub.id]);
          removed++;
        } else {
          console.error("SafeTag web push delivery failed", error);
        }
      }
    }
    return json({ delivered, removed });
  } finally {
    await client.end();
  }
});
