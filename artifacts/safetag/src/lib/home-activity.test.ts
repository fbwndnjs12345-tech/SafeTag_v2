import { describe, expect, it } from "vitest"
import { getHomeActivity, type HomeNotification } from "./home-activity"

const now = Date.parse("2026-12-25T12:00:00.000Z")
const notification = (id: string, type: string, createdAt: string, itemId: string | null = "item-1"): HomeNotification => ({
  id, type, createdAt, itemId, conversationId: type === "message" ? "conversation-1" : null, title: id, body: null, actionUrl: null,
})

describe("getHomeActivity", () => {
  it("uses only the last seven days and excludes deleted items", () => {
    const entries = [
      notification("recent", "report", "2026-12-24T12:00:00.000Z"),
      notification("old", "report", "2026-12-17T11:59:59.000Z"),
      notification("deleted", "report", "2026-12-24T11:00:00.000Z", "deleted-item"),
    ]
    expect(getHomeActivity(entries, new Set(["item-1"]), now).map((entry) => entry.id)).toEqual(["recent"])
  })
  it("merges message notifications for the same item within ten minutes", () => {
    const entries = [
      notification("newest", "message", "2026-12-25T11:58:00.000Z"),
      notification("older", "message", "2026-12-25T11:51:00.000Z"),
      { ...notification("other", "message", "2026-12-25T11:40:00.000Z", "item-2"), conversationId: "conversation-2" },
    ]
    const result = getHomeActivity(entries, new Set(["item-1", "item-2"]), now)
    expect(result).toHaveLength(2)
    expect(result[0]).toMatchObject({ id: "newest", count: 2 })
  })
  it("returns at most five newest entries", () => {
    const entries = Array.from({ length: 8 }, (_, index) => notification(String(index), "report", new Date(now - index * 60000).toISOString()))
    expect(getHomeActivity(entries, new Set(["item-1"]), now)).toHaveLength(5)
  })
})
