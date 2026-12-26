import { afterEach, describe, expect, it, vi } from "vitest"
import { activateFinderSendCooldown, FINDER_SEND_COOLDOWN_MS } from "./finder-send-cooldown"

describe("finder send cooldown", () => {
  afterEach(() => vi.useRealTimers())

  it("blocks another send for two seconds after a successful send", () => {
    vi.useFakeTimers()
    let active = false
    const timer = activateFinderSendCooldown(
      value => { active = value },
      (callback, delay) => setTimeout(callback, delay),
    )

    expect(active).toBe(true)
    expect(FINDER_SEND_COOLDOWN_MS).toBe(2000)
    expect(timer).toBeDefined()
    vi.advanceTimersByTime(1999)
    expect(active).toBe(true)
    vi.advanceTimersByTime(1)
    expect(active).toBe(false)
  })
})
