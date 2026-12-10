import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const supabaseUrl = Deno.env.get("SUPABASE_URL");
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const webhookSecret = Deno.env.get("NODLE_WEBHOOK_SECRET");
if (!supabaseUrl || !serviceKey) throw new Error("Supabase server configuration is unavailable");

const admin = createClient(supabaseUrl, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });

function asObject(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}
function firstString(...values: unknown[]): string | null {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) return value.trim();
    if (typeof value === "number" && Number.isFinite(value)) return String(value);
  }
  return null;
}
function finiteNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() && Number.isFinite(Number(value))) return Number(value);
  return null;
}
function hexToBytes(hex: string): Uint8Array | null {
  if (!/^[0-9a-f]{64}$/i.test(hex)) return null;
  return new Uint8Array(hex.match(/.{2}/g)!.map((byte) => Number.parseInt(byte, 16)));
}
function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}
async function verifySignature(rawBody: string, header: string | null): Promise<boolean> {
  if (!webhookSecret || !header?.startsWith("sha256=")) return false;
  const supplied = hexToBytes(header.slice(7));
  if (!supplied) return false;
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(webhookSecret),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
  );
  const expected = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(rawBody)));
  return constantTimeEqual(expected, supplied);
}
async function sha256(value: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
  return [...digest].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
function extractCoordinates(record: Record<string, unknown>) {
  const gps = asObject(record.gps);
  const location = asObject(record.location);
  const coords = asObject(record.coordinates);
  const latitude = finiteNumber(record.latitude ?? record.lat ?? gps?.latitude ?? gps?.lat ?? location?.latitude ?? location?.lat ?? coords?.latitude ?? coords?.lat);
  const longitude = finiteNumber(record.longitude ?? record.lon ?? record.lng ?? gps?.longitude ?? gps?.lon ?? gps?.lng ?? location?.longitude ?? location?.lon ?? location?.lng ?? coords?.longitude ?? coords?.lon ?? coords?.lng);
  const accuracy = finiteNumber(record.accuracy ?? gps?.accuracy ?? location?.accuracy ?? coords?.accuracy);
  return { latitude, longitude, accuracy };
}
function normalizeRecords(payload: Record<string, unknown>): Record<string, unknown>[] {
  const list = Array.isArray(payload.events) ? payload.events
    : Array.isArray(payload.data) ? payload.data
    : Array.isArray(payload.records) ? payload.records
    : null;
  if (list) return list.map(asObject).filter((value): value is Record<string, unknown> => value !== null);
  const nested = asObject(payload.event) ?? asObject(payload.record);
  return [nested ?? payload];
}
async function normalizeRecord(record: Record<string, unknown>, raw: string, index: number) {
  const device = asObject(record.device);
  const fleet = asObject(record.fleet);
  const eventId = firstString(record.event_id, record.eventId, record.id, record.uuid)
    ?? `sha256:${await sha256(raw)}:${index}`;
  const deviceIdentifier = firstString(
    record.device_identifier, record.deviceIdentifier, record.device_id, record.deviceId,
    record.identifier, record.tracked_id, device?.identifier, device?.id, device?.device_identifier,
  );
  const fleetIdentifier = firstString(
    record.fleet_identifier, record.fleetIdentifier, record.fleet_id, record.fleetId,
    fleet?.identifier, fleet?.id, typeof record.fleet === "string" ? record.fleet : null,
  );
  const { latitude, longitude, accuracy } = extractCoordinates(record);
  const timestamp = firstString(record.observed_at, record.timestamp, record.time, record.created_at, record.detected_at);
  const parsedTime = timestamp ? new Date(timestamp) : null;
  const observedAt = parsedTime && Number.isFinite(parsedTime.getTime()) ? parsedTime.toISOString() : new Date().toISOString();
  return {
    provider_event_id: eventId,
    device_identifier: deviceIdentifier,
    fleet_identifier: fleetIdentifier,
    event_type: firstString(record.event_type, record.type) ?? "ping.detected",
    latitude, longitude, accuracy,
    rssi: finiteNumber(record.rssi),
    observed_at: observedAt,
  };
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  if (!webhookSecret) return json({ error: "webhook_not_configured" }, 503);

  const rawBody = await req.text();
  if (rawBody.length > 1_000_000) return json({ error: "payload_too_large" }, 413);
  if (!await verifySignature(rawBody, req.headers.get("x-nodle-signature"))) {
    return json({ error: "invalid_signature" }, 401);
  }

  let payload: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(rawBody);
    const object = asObject(parsed);
    if (!object) return json({ error: "invalid_payload" }, 400);
    payload = object;
  } catch {
    return json({ error: "invalid_json" }, 400);
  }

  const records = normalizeRecords(payload);
  if (!records.length || records.length > 500) return json({ error: "invalid_batch_size" }, 400);

  let inserted = 0;
  let unmapped = 0;
  let duplicates = 0;
  for (let index = 0; index < records.length; index++) {
    const normalized = await normalizeRecord(records[index], rawBody, index);
    if (!normalized.device_identifier) {
      unmapped++;
      continue;
    }

    let bindingQuery = admin.from("asset_beacon_bindings")
      .select("id,item_id")
      .eq("provider", "nodle")
      .eq("device_identifier", normalized.device_identifier)
      .eq("enabled", true);
    if (normalized.fleet_identifier) bindingQuery = bindingQuery.eq("fleet_identifier", normalized.fleet_identifier);
    const { data: binding, error: bindingError } = await bindingQuery.maybeSingle();
    if (bindingError) {
      console.error("Nodle binding lookup failed", bindingError.message);
      return json({ error: "binding_lookup_failed" }, 500);
    }
    if (!binding) {
      unmapped++;
      continue;
    }

    const row = {
      provider: "nodle",
      provider_event_id: normalized.provider_event_id,
      binding_id: binding.id,
      item_id: binding.item_id,
      fleet_identifier: normalized.fleet_identifier,
      device_identifier: normalized.device_identifier,
      event_type: normalized.event_type,
      latitude: normalized.latitude,
      longitude: normalized.longitude,
      accuracy: normalized.accuracy,
      rssi: normalized.rssi,
      observed_at: normalized.observed_at,
      raw_payload: records[index],
    };
    const { data, error } = await admin.from("asset_sightings")
      .upsert(row, { onConflict: "provider_event_id", ignoreDuplicates: true })
      .select("id");
    if (error) {
      console.error("Nodle sighting insert failed", error.message);
      return json({ error: "sighting_insert_failed" }, 500);
    }
    if (data?.length) inserted++;
    else duplicates++;
  }

  return json({ received: records.length, inserted, duplicates, unmapped });
});
