import { useCallback, useEffect, useRef, useState, type FormEvent } from "react"
import AdminLayout from "@/components/admin/admin-layout"
import { supabase } from "@/lib/supabase"

type Ticket = { id: string; user_id: string | null; email: string; category: string; subject: string; message: string; status: string; created_at: string }
type Reply = { id: string; admin_user_id: string | null; message: string; created_at: string }

const labels: Record<string, string> = {
  account: "계정 · 로그인",
  qr: "QR · 물품",
  purchase: "QR 스티커 구매",
  lost_found: "분실물 · 습득",
  technical: "오류 · 기술 문제",
  privacy: "개인정보 · 보안",
  report: "신고 · 부적절한 콘텐츠",
  other: "기타",
}

function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback
}

export default function AdminSupportPage() {
  const [tickets, setTickets] = useState<Ticket[]>([])
  const [selected, setSelected] = useState<Ticket | null>(null)
  const [replies, setReplies] = useState<Reply[]>([])
  const [reply, setReply] = useState("")
  const [status, setStatus] = useState("")
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const replyRequestId = useRef(0)

  const load = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const { data, error: queryError } = await supabase
        .from("support_tickets")
        .select("*")
        .order("created_at", { ascending: false })

      if (queryError) throw new Error(queryError.message)
      setTickets((data ?? []) as Ticket[])
    } catch (err) {
      setError(errorMessage(err, "문의 목록을 불러오지 못했습니다."))
    } finally {
      setLoading(false)
    }
  }, [])

  const open = useCallback(async (ticket: Ticket) => {
    const requestId = ++replyRequestId.current
    setSelected(ticket)
    setStatus(ticket.status)
    setReplies([])
    setError("")

    try {
      const { data, error: queryError } = await supabase
        .from("support_replies")
        .select("id,admin_user_id,message,created_at")
        .eq("ticket_id", ticket.id)
        .order("created_at", { ascending: true })

      if (queryError) throw new Error(queryError.message)
      if (requestId === replyRequestId.current) setReplies((data ?? []) as Reply[])
    } catch (err) {
      if (requestId === replyRequestId.current) {
        setError(errorMessage(err, "문의 답변을 불러오지 못했습니다."))
      }
    }
  }, [])

  useEffect(() => {
    void load()
    return () => {
      replyRequestId.current += 1
    }
  }, [load])

  const saveStatus = async (nextStatus: string) => {
    if (!selected || busy || nextStatus === status) return

    const previousStatus = status
    setStatus(nextStatus)
    setError("")
    try {
      const { error: updateError } = await supabase
        .from("support_tickets")
        .update({ status: nextStatus })
        .eq("id", selected.id)

      if (updateError) throw new Error(updateError.message)
      setSelected(current => current?.id === selected.id ? { ...current, status: nextStatus } : current)
      await load()
    } catch (err) {
      setStatus(previousStatus)
      setError(errorMessage(err, "문의 상태를 변경하지 못했습니다."))
    }
  }

  const send = async (event: FormEvent) => {
    event.preventDefault()
    const ticket = selected
    const message = reply.trim()
    if (!ticket || !message || busy) return

    setBusy(true)
    setError("")
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession()
      if (sessionError) throw new Error(sessionError.message)

      const adminId = sessionData.session?.user.id
      if (!adminId) throw new Error("관리자 세션을 확인할 수 없습니다.")

      const { error: insertError } = await supabase
        .from("support_replies")
        .insert({ ticket_id: ticket.id, admin_user_id: adminId, message })

      if (insertError) throw new Error(insertError.message)

      setReply("")
      setSelected(current => current?.id === ticket.id ? { ...current, status: "in_progress" } : current)
      setStatus("in_progress")

      const { error: statusError } = await supabase
        .from("support_tickets")
        .update({ status: "in_progress" })
        .eq("id", ticket.id)

      if (statusError) {
        setError("답변은 전송됐지만 문의 상태를 변경하지 못했습니다.")
      }

      await Promise.all([open({ ...ticket, status: "in_progress" }), load()])
    } catch (err) {
      setError(errorMessage(err, "답변을 전송하지 못했습니다."))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">고객센터</h1>
          <p className="mt-1 text-sm text-muted-foreground">사용자 문의를 확인하고 답변합니다.</p>
        </div>
        {error && <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
        <div className="grid gap-5 lg:grid-cols-[380px_1fr]">
          <section className="overflow-hidden rounded-2xl border bg-card">
            {loading ? (
              <div className="p-8 text-center text-sm text-muted-foreground">불러오는 중...</div>
            ) : tickets.length === 0 ? (
              <div className="p-8 text-center text-sm text-muted-foreground">접수된 문의가 없습니다.</div>
            ) : tickets.map(ticket => (
              <button
                key={ticket.id}
                type="button"
                onClick={() => void open(ticket)}
                className={`w-full border-b p-4 text-left hover:bg-muted/40 ${selected?.id === ticket.id ? "bg-muted/50" : ""}`}
              >
                <div className="flex justify-between gap-3">
                  <span className="font-semibold">{ticket.subject}</span>
                  <span className="text-xs text-muted-foreground">{ticket.status}</span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">{labels[ticket.category] ?? ticket.category} · {ticket.email}</p>
                <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{ticket.message}</p>
              </button>
            ))}
          </section>
          <section className="rounded-2xl border bg-card p-5">
            {!selected ? (
              <div className="grid min-h-80 place-items-center text-sm text-muted-foreground">왼쪽에서 문의를 선택하세요.</div>
            ) : (
              <div>
                <div className="flex flex-col gap-3 border-b pb-5 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <p className="text-xs text-muted-foreground">{labels[selected.category] ?? selected.category} · {selected.email}</p>
                    <h2 className="mt-1 text-xl font-bold">{selected.subject}</h2>
                  </div>
                  <select
                    value={status}
                    disabled={busy}
                    onChange={event => void saveStatus(event.target.value)}
                    aria-label="문의 상태"
                    className="h-10 rounded-xl border bg-background px-3 text-sm"
                  >
                    <option value="open">접수</option>
                    <option value="in_progress">답변 중</option>
                    <option value="resolved">해결</option>
                    <option value="closed">종료</option>
                  </select>
                </div>
                <div className="mt-5 whitespace-pre-wrap rounded-2xl bg-muted/30 p-4 text-sm leading-6">{selected.message}</div>
                <div className="mt-5 space-y-3">
                  {replies.map(item => (
                    <div key={item.id} className="rounded-2xl border p-4">
                      <p className="whitespace-pre-wrap text-sm leading-6">{item.message}</p>
                      <p className="mt-2 text-xs text-muted-foreground">{new Date(item.created_at).toLocaleString("ko-KR")}</p>
                    </div>
                  ))}
                </div>
                <form onSubmit={send} className="mt-5 space-y-3">
                  <textarea
                    value={reply}
                    onChange={event => setReply(event.target.value.slice(0, 5000))}
                    placeholder="답변을 입력하세요."
                    aria-label="답변 내용"
                    maxLength={5000}
                    className="min-h-32 w-full rounded-2xl border bg-background p-4 text-sm outline-none focus:ring-2 focus:ring-primary/20"
                  />
                  <button
                    type="submit"
                    disabled={busy || !reply.trim()}
                    className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
                  >
                    {busy ? "전송 중..." : "답변 보내기"}
                  </button>
                </form>
              </div>
            )}
          </section>
        </div>
      </div>
    </AdminLayout>
  )
}
