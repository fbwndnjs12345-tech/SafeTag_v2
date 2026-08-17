import { supabase } from "@/lib/supabase"

export interface ScanRecord {
  id: string
  item_id: string
  scanned_by: string | null
  location: string | null
  latitude: number | null
  longitude: number | null
  accuracy: number | null
  note: string | null
  created_at: string
  updated_at: string
}

export async function fetchItemScans(itemId: string): Promise<ScanRecord[]> {
  const { data, error } = await supabase
    .from("scans")
    .select("id, item_id, scanned_by, location, latitude, longitude, accuracy, note, created_at, updated_at")
    .eq("item_id", itemId)
    .order("created_at", { ascending: true })
  if (error) throw new Error(error.message)
  return (data ?? []) as ScanRecord[]
}

export async function updateOwnedScanLocation(
  scanId: string,
  latitude: number,
  longitude: number,
  accuracy: number | null,
  location: string | null,
): Promise<void> {
  const { error } = await supabase.rpc("update_owned_scan_location", {
    p_scan_id: scanId,
    p_latitude: latitude,
    p_longitude: longitude,
    p_accuracy: accuracy,
    p_location: location,
  })
  if (error) throw new Error(error.message)
}

export async function deleteOwnedScan(scanId: string): Promise<void> {
  const { error } = await supabase.rpc("delete_owned_scan", { p_scan_id: scanId })
  if (error) throw new Error(error.message)
}
