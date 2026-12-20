export type FinderAnalyticsEvent =
  | "finder_land"
  | "chip_tap"
  | "report_sent"
  | "location_prompted"
  | "location_granted"
  | "location_denied"
  | "reply_seen"
  | "exit_after_send"

export type FinderAnalyticsPayload = Record<string, string | number | boolean | null>
type FinderAnalyticsAdapter = (event: FinderAnalyticsEvent, payload?: FinderAnalyticsPayload) => void

let adapter: FinderAnalyticsAdapter | null = null

/** Optional adapter seam. Until an analytics provider is approved, calls are safe no-ops. */
export function setFinderAnalyticsAdapter(next: FinderAnalyticsAdapter | null): void {
  adapter = next
}

export function trackFinderEvent(event: FinderAnalyticsEvent, payload?: FinderAnalyticsPayload): void {
  try { adapter?.(event, payload) } catch { /* analytics must never block finder reports */ }
}
