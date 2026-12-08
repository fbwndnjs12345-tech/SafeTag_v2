import { supabase } from "@/lib/supabase"

const ACCOUNT_DELETION_MESSAGES: Record<string, string> = {
  RECENT_REAUTHENTICATION_REQUIRED: "보안을 위해 최근에 다시 로그인한 후 회원탈퇴를 진행해주세요.",
  FINAL_ADMIN_CANNOT_DELETE_ACCOUNT: "최종 관리자 계정은 회원탈퇴할 수 없습니다.",
  ORGANIZATION_OWNERSHIP_TRANSFER_REQUIRED: "조직 소유권을 다른 활성 회원에게 이전하거나 운영자에게 이전 절차를 요청한 후 탈퇴할 수 있습니다.",
  STORAGE_CLEANUP_FAILED: "저장된 이미지 정리에 실패했습니다. 파일을 정리한 후 다시 시도해주세요.",
}

export async function deleteCurrentAccount(): Promise<void> {
  const { data: authData, error: authError } = await supabase.auth.getUser()
  if (authError || !authData.user) {
    throw new Error(authError?.message ?? "로그인이 필요합니다.")
  }

  const { data, error } = await supabase.functions.invoke("delete-account", { method: "POST" })
  if (error) {
    const context = (error as { context?: unknown }).context
    if (context instanceof Response) {
      const payload = await context.clone().json().catch(() => null) as { error?: string } | null
      if (payload?.error && ACCOUNT_DELETION_MESSAGES[payload.error]) {
        throw new Error(ACCOUNT_DELETION_MESSAGES[payload.error])
      }
    }
    throw new Error(error.message)
  }

  if (data?.ok !== true || data?.deleted !== true) {
    const code = typeof data?.error === "string" ? data.error : "ACCOUNT_DELETION_FAILED"
    throw new Error(ACCOUNT_DELETION_MESSAGES[code] ?? "회원탈퇴를 완료하지 못했습니다.")
  }

  await supabase.auth.signOut({ scope: "local" })
}
