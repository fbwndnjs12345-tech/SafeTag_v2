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

export async function updateOwnedScanDetails(
  scanId: string,
  note: string | null,
  createdAt: string,
): Promise<void> {
  const { error } = await supabase.rpc("update_owned_scan_details", {
    p_scan_id: scanId,
    p_note: note,
    p_created_at: createdAt,
  })
  if (error) throw new Error(error.message)
}

export async function deleteOwnedScan(scanId: string): Promise<void> {
  const { error } = await supabase.rpc("delete_owned_scan", { p_scan_id: scanId })
  if (error) throw new Error(error.message)
}
