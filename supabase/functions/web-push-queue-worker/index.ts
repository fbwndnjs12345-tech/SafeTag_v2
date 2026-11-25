import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const url = Deno.env.get("SUPABASE_URL");
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
if (!url || !serviceKey) throw new Error("Supabase server configuration is unavailable");
const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "METHOD_NOT_ALLOWED" }, 405);
  try {
    const { data: secret, error: secretError } = await admin.rpc("get_safetag_web_push_secret", { p_name: "safetag_web_push_webhook_secret" });
    if (secretError || typeof secret !== "string" || req.headers.get("authorization") !== `Bearer ${secret}`) return json({ error: "UNAUTHORIZED" }, 401);

    const { data: jobs, error: claimError } = await admin.rpc("claim_web_push_delivery_jobs", { p_limit: 25 });
    if (claimError) throw new Error("PUSH_QUEUE_CLAIM_FAILED");
    let delivered = 0, retried = 0, deadLetter = 0;
    for (const job of (jobs ?? []) as Array<{ id: number; payload: Record<string, unknown>; attempts: number }>) {
      let failure: string | null = null;
      try {
        const response = await fetch(`${url}/functions/v1/web-push`, {
          method: "POST",
          headers: { authorization: `Bearer ${secret}`, "content-type": "application/json" },
          body: JSON.stringify({ type: "INSERT", table: "notifications", schema: "public", record: job.payload, old_record: null }),
          signal: AbortSignal.timeout(12_000),
        });
        if (!response.ok) failure = `WEB_PUSH_HTTP_${response.status}`;
      } catch (error) { failure = String(error).slice(0, 500); }

      const { error: finishError } = await admin.rpc("finish_web_push_delivery_job", { p_id: job.id, p_error: failure });
      if (finishError) { console.error("push job completion failed", finishError); retried++; }
      else if (!failure) delivered++;
      else if (job.attempts >= 10) deadLetter++;
      else retried++;
    }
    return json({ claimed: jobs?.length ?? 0, delivered, retried, deadLetter });
  } catch (error) {
    console.error("web push queue worker failed", String(error));
    return json({ error: "INTERNAL_ERROR" }, 500);
  }
});
