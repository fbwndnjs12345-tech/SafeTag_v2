import { supabase } from "@/lib/supabase"

export async function deleteCurrentAccount(): Promise<void> {
  const { data: authData, error: authError } = await supabase.auth.getUser()
  if (authError || !authData.user) throw new Error(authError?.message ?? "로그인이 필요합니다.")

  // The server persists a cleanup job before deleting the Auth identity. Storage
  // cleanup is then retried by a scheduled worker, avoiding irreversible client-
  // side file deletion when the database deletion fails.
  const { data, error } = await supabase.functions.invoke("delete-account", { body: {} })
  if (error) throw new Error(error.message || "계정을 삭제하지 못했습니다.")
  if (!data?.deleted) throw new Error("계정 삭제 결과를 확인하지 못했습니다.")

  await supabase.auth.signOut()
}
