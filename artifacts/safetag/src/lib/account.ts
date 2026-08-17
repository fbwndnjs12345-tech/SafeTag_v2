import { supabase } from "@/lib/supabase"

const STORAGE_BUCKETS = ["item-images", "avatars"] as const
const PAGE_SIZE = 1000

async function removeUserStorageFiles(userId: string) {
  for (const bucket of STORAGE_BUCKETS) {
    let offset = 0
    while (true) {
      const { data, error } = await supabase.storage.from(bucket).list(userId, {
        limit: PAGE_SIZE,
        offset,
        sortBy: { column: "name", order: "asc" },
      })
      if (error) throw new Error(`${bucket} 파일을 삭제하지 못했습니다: ${error.message}`)

      const paths = (data ?? [])
        .filter((entry) => entry.name)
        .map((entry) => `${userId}/${entry.name}`)

      if (paths.length > 0) {
        const { error: removeError } = await supabase.storage.from(bucket).remove(paths)
        if (removeError) throw new Error(`${bucket} 파일을 삭제하지 못했습니다: ${removeError.message}`)
      }

      if (!data || data.length < PAGE_SIZE) break
      offset += PAGE_SIZE
    }
  }
}

export async function deleteCurrentAccount(): Promise<void> {
  const { data: authData, error: authError } = await supabase.auth.getUser()
  if (authError || !authData.user) {
    throw new Error(authError?.message ?? "로그인이 필요합니다.")
  }

  const userId = authData.user.id
  await removeUserStorageFiles(userId)

  const { error } = await supabase.rpc("delete_current_user_account")
  if (error) throw new Error(error.message)

  await supabase.auth.signOut()
}
