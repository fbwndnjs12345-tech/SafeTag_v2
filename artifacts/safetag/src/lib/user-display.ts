type UserLike = {
  email?: string | null
  user_metadata?: Record<string, unknown> | null
  identities?: Array<{ identity_data?: Record<string, unknown> | null }>
} | null

const NAME_KEYS = ["full_name", "name", "nickname", "preferred_username"] as const

export function getUserDisplayName(user: UserLike): string {
  const email = user?.email?.trim() ?? ""
  const metadataSources = [
    user?.user_metadata ?? {},
    ...(user?.identities ?? []).map((identity) => identity.identity_data ?? {}),
  ]

  for (const metadata of metadataSources) {
    for (const key of NAME_KEYS) {
      const value = metadata[key]
      if (typeof value !== "string") continue
      const candidate = value.trim()
      if (candidate && candidate !== email) return candidate
    }
  }

  return email || "사용자"
}
