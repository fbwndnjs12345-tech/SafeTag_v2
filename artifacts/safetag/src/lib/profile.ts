import { compressImage, validateImageFile } from "@/lib/image"
import { supabase } from "@/lib/supabase"

const AVATARS_BUCKET = "avatars"

export interface Profile {
  id: string
  email: string
  fullName: string
  avatarUrl: string | null
}

interface ProfileRow {
  id: string
  email: string
  full_name: string | null
  avatar_url: string | null
}

function rowToProfile(row: ProfileRow): Profile {
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name ?? "",
    avatarUrl: row.avatar_url,
  }
}

function getOwnedAvatarPath(avatarUrl: string | null | undefined, userId: string): string | null {
  if (!avatarUrl) return null
  try {
    const pathname = new URL(avatarUrl).pathname
    const prefix = "/storage/v1/object/public/" + AVATARS_BUCKET + "/" + userId + "/"
    if (!pathname.startsWith(prefix)) return null
    return decodeURIComponent(pathname.slice(prefix.length)) || null
  } catch {
    return null
  }
}

async function removeAvatar(path: string | null | undefined) {
  if (!path) return
  const { error } = await supabase.storage.from(AVATARS_BUCKET).remove([path])
  if (error) console.error("Failed to remove avatar", error)
}

export async function updateCurrentProfile(name: string, avatarFile: File | null): Promise<Profile> {
  const { data: authData, error: authError } = await supabase.auth.getUser()
  if (authError || !authData.user) {
    throw new Error(authError?.message ?? "로그인이 필요합니다.")
  }

  const userId = authData.user.id
  const trimmedName = name.trim()
  if (!trimmedName) throw new Error("이름을 입력해주세요.")
  if (trimmedName.length > 50) throw new Error("이름은 50자 이내로 입력해주세요.")

  const { error: profileEnsureError } = await supabase.rpc("ensure_current_user_profile")
  if (profileEnsureError) throw new Error(profileEnsureError.message)

  const { data: currentProfile, error: currentProfileError } = await supabase
    .from("users")
    .select("avatar_url")
    .eq("id", userId)
    .maybeSingle()
  if (currentProfileError) throw new Error(currentProfileError.message)

  // Auth metadata can lag behind the canonical profile row. Always use the
  // database value when deciding which previous storage object can be removed.
  const previousAvatarUrl = currentProfile?.avatar_url ?? null
  let avatarUrl = previousAvatarUrl
  let uploadedAvatarPath: string | null = null

  if (avatarFile) {
    const validationError = validateImageFile(avatarFile)
    if (validationError) throw new Error(validationError)

    const optimized = await compressImage(avatarFile)
    const optimizedValidationError = validateImageFile(optimized)
    if (optimizedValidationError) throw new Error(optimizedValidationError)

    const ext = optimized.type === "image/png" ? "png" : optimized.type === "image/webp" ? "webp" : "jpg"
    const path = `${userId}/${crypto.randomUUID()}.${ext}`
    uploadedAvatarPath = path
    const { error: uploadError } = await supabase.storage.from(AVATARS_BUCKET).upload(path, optimized, {
      contentType: optimized.type,
      upsert: false,
    })
    if (uploadError) throw new Error(`아바타 업로드에 실패했습니다: ${uploadError.message}`)

    avatarUrl = supabase.storage.from(AVATARS_BUCKET).getPublicUrl(path).data.publicUrl
  }

  const { data, error } = await supabase
    .from("users")
    .update({ full_name: trimmedName, avatar_url: avatarUrl, updated_at: new Date().toISOString() })
    .eq("id", userId)
    .select("id, email, full_name, avatar_url")
    .single()

  if (error) {
    await removeAvatar(uploadedAvatarPath)
    throw new Error(error.message)
  }

  const { error: authUpdateError } = await supabase.auth.updateUser({
    data: {
      ...authData.user.user_metadata,
      full_name: trimmedName,
      avatar_url: avatarUrl,
    },
  })
  if (authUpdateError) {
    const rollback = await supabase
      .from("users")
      .update({ full_name: authData.user.user_metadata?.full_name ?? null, avatar_url: previousAvatarUrl, updated_at: new Date().toISOString() })
      .eq("id", userId)
    if (rollback.error) console.error("Failed to roll back profile after auth update failure", rollback.error)
    await removeAvatar(uploadedAvatarPath)
    throw new Error(authUpdateError.message)
  }

  if (uploadedAvatarPath) {
    const previousPath = getOwnedAvatarPath(previousAvatarUrl, userId)
    if (previousPath && previousPath !== uploadedAvatarPath) {
      await removeAvatar(previousPath)
    }
  }

  return rowToProfile(data as ProfileRow)
}
