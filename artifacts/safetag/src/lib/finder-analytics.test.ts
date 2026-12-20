import { afterEach, describe, expect, it, vi } from "vitest"
import { setFinderAnalyticsAdapter, trackFinderEvent } from "./finder-analytics"

afterEach(() => setFinderAnalyticsAdapter(null))

describe("finder analytics adapter", () => {
  it("is a no-op when no provider is configured", () => {
    expect(() => trackFinderEvent("finder_land")).not.toThrow()
  })
  it("forwards events when an adapter is configured", () => {
    const adapter = vi.fn()
    setFinderAnalyticsAdapter(adapter)
    trackFinderEvent("report_sent", { source: "landing_chip" })
    expect(adapter).toHaveBeenCalledWith("report_sent", { source: "landing_chip" })
  })
  it("does not allow analytics failures to interrupt the report flow", () => {
    setFinderAnalyticsAdapter(() => { throw new Error("offline") })
    expect(() => trackFinderEvent("chip_tap")).not.toThrow()
  })
})
