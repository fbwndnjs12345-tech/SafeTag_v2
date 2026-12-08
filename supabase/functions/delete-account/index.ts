import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";

type AdminClient = SupabaseClient<any, "public", "public", any, any>;

const allowedOrigins = new Set([
  "https://safetag.kr",
  "https://www.safetag.kr",
  "https://safe-tag-v2-safetag-i7nnqpjy2-safe-tag1.vercel.app",
  "https://safe-tag-v2-safetag-git-main-safe-tag1.vercel.app",
]);

function isAllowedOrigin(origin: string | null): boolean {
  if (!origin) return true;
  if (allowedOrigins.has(origin)) return true;
  try { return new URL(origin).hostname.endsWith(".safetag.kr"); }
  catch { return false; }
}

function corsHeaders(origin: string | null) {
  return {
    "Access-Control-Allow-Origin": isAllowedOrigin(origin) && origin ? origin : "https://safetag.kr",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
    "Content-Type": "application/json",
  };
}

function json(request: Request, body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders(request.headers.get("Origin")) });
}

function decodeJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const part = token.split(".")[1];
    if (!part) return null;
    const normalized = part.replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=")));
  } catch {
    return null;
  }
}

async function listOwnedFiles(
  admin: AdminClient,
  bucket: string,
  folder: string,
  depth = 0,
): Promise<string[]> {
  if (depth > 4) throw new Error("STORAGE_FOLDER_DEPTH_LIMIT");
  const paths: string[] = [];
  const pageSize = 500;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await admin.storage.from(bucket).list(folder, {
      limit: pageSize,
      offset,
      sortBy: { column: "name", order: "asc" },
    });
    if (error) throw new Error("STORAGE_LIST_FAILED");
    for (const entry of data ?? []) {
      const path = \`\${folder}/\${entry.name}\`;
      if (entry.id === null) paths.push(...await listOwnedFiles(admin, bucket, path, depth + 1));
      else paths.push(path);
    }
    if (!data || data.length < pageSize) break;
    if (paths.length > 10000) throw new Error("STORAGE_OBJECT_LIMIT");
  }
  return paths;
}

function deletionErrorCode(message: string): string {
  const known = [
    "RECENT_REAUTHENTICATION_REQUIRED",
    "FINAL_ADMIN_CANNOT_DELETE_ACCOUNT",
    "ORGANIZATION_OWNERSHIP_TRANSFER_REQUIRED",
    "ACCOUNT_NOT_FOUND",
  ];
  return known.find(code => message.includes(code)) ?? "ACCOUNT_DELETION_FAILED";
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    const origin = request.headers.get("Origin");
    if (!isAllowedOrigin(origin)) return json(request, { error: "ORIGIN_NOT_ALLOWED" }, 403);
    return new Response("ok", { headers: corsHeaders(origin) });
  }
  if (request.method !== "POST") return json(request, { error: "METHOD_NOT_ALLOWED" }, 405);

  const origin = request.headers.get("Origin");
  if (!isAllowedOrigin(origin)) return json(request, { error: "ORIGIN_NOT_ALLOWED" }, 403);

  const authorization = request.headers.get("Authorization");
  const token = authorization?.replace(/^Bearer\\s+/i, "").trim();
  if (!token) return json(request, { error: "AUTHENTICATION_REQUIRED" }, 401);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return json(request, { error: "SERVER_CONFIGURATION_ERROR" }, 500);
  }

  const claims = decodeJwtPayload(token);
  const authTime = Number(claims?.auth_time ?? 0);
  const now = Date.now() / 1000;
  if (!authTime || authTime > now + 60 || now - authTime > 10 * 60) {
    return json(request, { error: "RECENT_REAUTHENTICATION_REQUIRED" }, 401);
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: \`Bearer \${token}\` } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data: userData, error: userError } = await userClient.auth.getUser(token);
  if (userError || !userData.user) return json(request, { error: "INVALID_SESSION" }, 401);

  const { data: canDelete, error: preflightError } = await userClient.rpc("can_delete_current_user_account");
  if (preflightError || canDelete !== true) {
    const code = deletionErrorCode(preflightError?.message ?? "");
    return json(request, { error: code }, code === "RECENT_REAUTHENTICATION_REQUIRED" ? 401 : 409);
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const userId = userData.user.id;

  // Remove owned public files only after the authenticated database preflight succeeds.
  for (const bucket of ["item-images", "avatars"]) {
    let paths: string[];
    try {
      paths = await listOwnedFiles(admin, bucket, userId);
    } catch {
      return json(request, { error: "STORAGE_CLEANUP_FAILED", bucket }, 503);
    }
    for (let offset = 0; offset < paths.length; offset += 100) {
      const { error } = await admin.storage.from(bucket).remove(paths.slice(offset, offset + 100));
      if (error) return json(request, { error: "STORAGE_CLEANUP_FAILED", bucket }, 503);
    }
  }

  const { error: deleteError } = await userClient.rpc("delete_current_user_account");
  if (deleteError) {
    const code = deletionErrorCode(deleteError.message);
    return json(request, { error: code }, code === "RECENT_REAUTHENTICATION_REQUIRED" ? 401 : 409);
  }

  return json(request, { ok: true, deleted: true });
});
