type UserLike = {
  email?: string | null
  user_metadata?: Record<string, unknown> | null
} | null

const NAME_KEYS = ["full_name", "name", "nickname", "preferred_username"] as const

export function getUserDisplayName(user: UserLike): string {
  const metadata = user?.user_metadata ?? {}
  for (const key of NAME_KEYS) {
    const value = metadata[key]
    if (typeof value === "string" && value.trim()) return value.trim()
  }
  return user?.email ?? "사용자"
}
