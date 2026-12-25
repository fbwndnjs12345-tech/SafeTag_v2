export interface HomeNotification {
  id: string
  itemId: string | null
  conversationId: string | null
  type: string
  title: string
  body: string | null
  createdAt: string
  actionUrl: string | null
}

export interface HomeActivityEntry extends HomeNotification {
  count: number
}

export function getHomeActivity(
  notifications: HomeNotification[],
  existingItemIds: ReadonlySet<string>,
  now = Date.now(),
): HomeActivityEntry[] {
  const cutoff = now - 7 * 24 * 60 * 60 * 1000
  const ordered = notifications
    .filter((entry) => {
      const timestamp = new Date(entry.createdAt).getTime()
      return Number.isFinite(timestamp) && timestamp >= cutoff && timestamp <= now
        && (!entry.itemId || existingItemIds.has(entry.itemId))
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  const merged: HomeActivityEntry[] = []
  for (const entry of ordered) {
    const timestamp = new Date(entry.createdAt).getTime()
    const previous = entry.type === "message" && entry.conversationId
      ? merged.find((candidate) => candidate.type === "message" && candidate.conversationId === entry.conversationId
        && Math.abs(new Date(candidate.createdAt).getTime() - timestamp) <= 10 * 60 * 1000)
      : undefined
    if (previous) previous.count += 1
    else merged.push({ ...entry, count: 1 })
  }
  return merged.slice(0, 5)
}
