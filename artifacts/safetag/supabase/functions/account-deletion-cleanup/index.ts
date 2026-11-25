import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const url = Deno.env.get("SUPABASE_URL");
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
if (!url || !serviceKey) throw new Error("Supabase server configuration is unavailable");
const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

async function listFiles(bucket: string, folder: string, depth = 0): Promise<string[]> {
  if (depth > 5) throw new Error("STORAGE_FOLDER_DEPTH_LIMIT");
  const paths: string[] = [];
  const pageSize = 500;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await admin.storage.from(bucket).list(folder, { limit: pageSize, offset, sortBy: { column: "name", order: "asc" } });
    if (error) throw new Error("STORAGE_LIST_FAILED");
    for (const entry of data ?? []) {
      const path = `${folder}/${entry.name}`;
      if (entry.id === null) paths.push(...await listFiles(bucket, path, depth + 1));
      else paths.push(path);
    }
    if (!data || data.length < pageSize) break;
    if (paths.length > 10000) throw new Error("STORAGE_OBJECT_LIMIT");
  }
  return paths;
}

async function removeUserFiles(userId: string) {
  for (const bucket of ["item-images", "avatars"]) {
    const paths = await listFiles(bucket, userId);
    for (let offset = 0; offset < paths.length; offset += 100) {
      const { error } = await admin.storage.from(bucket).remove(paths.slice(offset, offset + 100));
      if (error) throw new Error(`${bucket}:STORAGE_REMOVE_FAILED`);
    }
  }
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "METHOD_NOT_ALLOWED" }, 405);
  try {
    const { data: secret, error: secretError } = await admin.rpc("get_safetag_web_push_secret", { p_name: "safetag_web_push_webhook_secret" });
    if (secretError || typeof secret !== "string" || req.headers.get("authorization") !== `Bearer ${secret}`) {
      return json({ error: "UNAUTHORIZED" }, 401);
    }

    const { data: jobs, error: claimError } = await admin.rpc("claim_account_deletion_cleanup_jobs", { p_limit: 10 });
    if (claimError) throw new Error("CLEANUP_QUEUE_CLAIM_FAILED");
    let completed = 0, retried = 0, failed = 0;
    for (const job of (jobs ?? []) as Array<{ user_id: string; attempts: number }>) {
      let failure: string | null = null;
      try { await removeUserFiles(job.user_id); }
      catch (error) { failure = String(error).slice(0, 500); }
      const { error: finishError } = await admin.rpc("finish_account_deletion_cleanup_job", { p_user_id: job.user_id, p_error: failure });
      if (finishError) { console.error("cleanup job completion failed", finishError); failed++; }
      else if (!failure) completed++;
      else if (job.attempts >= 10) failed++;
      else retried++;
    }
    return json({ claimed: jobs?.length ?? 0, completed, retried, failed });
  } catch (error) {
    console.error("account deletion cleanup worker failed", String(error));
    return json({ error: "INTERNAL_ERROR" }, 500);
  }
});
